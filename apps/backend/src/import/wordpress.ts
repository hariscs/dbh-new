import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

import mysql, { type RowDataPacket } from 'mysql2/promise'
import { getPayload } from 'payload'
import { unserialize } from 'php-serialize'

import config from '../payload.config'
import { decodeEntities, formatDate, formatWysiwyg, wpautop, wptexturize } from './wp-text'

const PRESENT_CACHE = path.resolve(process.cwd(), '.cache/present.json')
const IMPORT_EDITOR = 'WordPress import'
const OPTIONS = ['keep-edits']
const USAGE = 'Usage: pnpm import:wp [keep-edits]'
const PRESENT_CONCURRENCY = 2
const MENU_CACHE = path.resolve(process.cwd(), '.cache/menu.json')
const MENU_LOCATION = 'primary'
const PRESENT_TIMEOUT_MS = 60_000
const SKIPPED_META_PREFIXES = ['_elementor', '_wp_old', '_edit_', '_wp_page_template']

// DBH Code Snippets #7 (acf/load_value) fills these when empty, so ACF returns a gallery array.
const FALLBACK_VALUES: Record<string, number[]> = {
  facility_image_slider___gallery: [106278, 104695, 107843, 105780, 107677, 105772, 105782, 105800],
}

type PostType = { slug: string; rewrite: string | null; hierarchical: boolean }
type AcfField = {
  name: string
  type: string
  returnFormat?: string
  newLines?: string
  displayFormat?: string
  subFields: AcfField[]
}
type GalleryImage = {
  id: number
  url: string
  alt: string
  title: string
  caption: string
  width: number | null
  height: number | null
  sizes: { thumbnail: string; medium: string; large: string; full: string }
}
type Post = {
  ID: number
  post_type: string
  post_name: string
  post_title: string
  post_parent: number
  post_date: string
  post_modified_gmt: string
  post_status: string
}
type Term = { taxonomy: string; term_id: number; name: string; slug: string }

const cliOptions = process.argv.slice(2).map(String)
if (cliOptions.some((option) => !OPTIONS.includes(option))) {
  console.error(USAGE)
  process.exit(1)
}
const keepEdits = cliOptions.includes('keep-edits')
if (keepEdits) console.info('keep-edits: pages edited in the admin, existing terms, field groups, globals, rules and menu stay as they are')

const databaseUrl = process.env.WP_DATABASE_URL
if (!databaseUrl) throw new Error('WP_DATABASE_URL is not set')

const db = await mysql.createConnection({ uri: databaseUrl, dateStrings: true })
const query = async <T>(sql: string, params: unknown[] = []) => {
  const [rows] = await db.query<RowDataPacket[]>(sql, params)
  return rows as T[]
}

const isSerialized = (value: string) =>
  /^(a:\d+:\{.*\}|s:\d+:".*";|i:-?\d+;|b:[01];|d:[-\d.Ee+]+;|N;)$/s.test(value.trim())

const maybeUnserialize = (value: string | null): unknown => {
  if (value === null || !isSerialized(value)) return value
  try {
    return unserialize(value, {}, { strict: false })
  } catch {
    return value
  }
}

const normalizeValue = (value: unknown): string | null => {
  if (typeof value === 'string') return decodeEntities(value)
  if (typeof value === 'number') return String(value)
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  if (value && typeof value === 'object' && 'url' in value) return String(value.url)
  return null
}

const options = Object.fromEntries(
  (
    await query<{ option_name: string; option_value: string }>(
      `select option_name, option_value from wp_options
       where option_name in ('home', 'blogname', 'page_on_front', 'cptui_post_types', 'cptui_taxonomies')`,
    )
  ).map((row) => [row.option_name, row.option_value]),
)
const home = options.home.replace(/\/+$/, '')
const siteName = options.blogname ?? ''

const globalVariables = new Map(
  (
    await query<{ variable_name: string; simple_value: string | null; default_value: string | null }>(
      'select variable_name, simple_value, default_value from wp_nav_global_variables',
    )
  ).map((row) => [row.variable_name, row.simple_value || row.default_value || '']),
)
const frontPageId = Number(options.page_on_front)

const postTypes = new Map<string, PostType>([
  ['page', { slug: 'page', rewrite: null, hierarchical: true }],
  ['post', { slug: 'post', rewrite: '', hierarchical: false }],
])
const objectTaxonomies = new Map<string, Set<string>>([
  ['post', new Set(['category', 'post_tag', 'post_format'])],
])
const attachTaxonomy = (postType: string, taxonomy: string) => {
  const set = objectTaxonomies.get(postType) ?? new Set<string>()
  set.add(taxonomy)
  objectTaxonomies.set(postType, set)
}

type CptUiType = { public: string; rewrite_slug: string; hierarchical: string; taxonomies?: Record<string, string> }
const cptUiTypes = (maybeUnserialize(options.cptui_post_types) ?? {}) as Record<string, CptUiType>
for (const [slug, type] of Object.entries(cptUiTypes)) {
  if (type.public !== 'true') continue
  postTypes.set(slug, { slug, rewrite: type.rewrite_slug || slug, hierarchical: type.hierarchical === 'true' })
  for (const taxonomy of Object.values(type.taxonomies ?? {})) attachTaxonomy(slug, taxonomy)
}

type CptUiTaxonomy = { object_types?: Record<string, string> }
const cptUiTaxonomies = (maybeUnserialize(options.cptui_taxonomies) ?? {}) as Record<string, CptUiTaxonomy>
for (const [taxonomy, definition] of Object.entries(cptUiTaxonomies)) {
  for (const postType of Object.values(definition.object_types ?? {})) attachTaxonomy(postType, taxonomy)
}

type AcfPostType = {
  post_type: string
  public: boolean | string
  hierarchical: boolean | string
  rewrite?: { permalink_rewrite?: string; slug?: string }
  taxonomies?: Record<string, string> | string
}
type AcfTaxonomy = { taxonomy: string; object_type?: Record<string, string> }
for (const row of await query<{ post_type: string; post_content: string }>(
  `select post_type, post_content from wp_posts
   where post_type in ('acf-post-type', 'acf-taxonomy') and post_status = 'publish'`,
)) {
  const definition = maybeUnserialize(row.post_content)
  if (row.post_type === 'acf-taxonomy') {
    const taxonomy = definition as AcfTaxonomy
    for (const postType of Object.values(taxonomy.object_type ?? {})) attachTaxonomy(postType, taxonomy.taxonomy)
    continue
  }
  const type = definition as AcfPostType
  if (!type.public || type.public === '0') continue
  const rewrite =
    type.rewrite?.permalink_rewrite === 'custom_permalink' ? (type.rewrite.slug ?? type.post_type) : type.post_type
  postTypes.set(type.post_type, {
    slug: type.post_type,
    rewrite,
    hierarchical: type.hierarchical === true || type.hierarchical === '1',
  })
  const taxonomies = typeof type.taxonomies === 'object' ? Object.values(type.taxonomies) : []
  for (const taxonomy of taxonomies) attachTaxonomy(type.post_type, taxonomy)
}

const acfFields = new Map<string, AcfField>()
const acfFieldsById = new Map<number, AcfField>()
const acfFieldRows = await query<{ ID: number; post_parent: number; post_name: string; post_excerpt: string; post_content: string }>(
  `select ID, post_parent, post_name, post_excerpt, post_content from wp_posts
   where post_type = 'acf-field' order by menu_order, ID`,
)
for (const row of acfFieldRows) {
  const settings = maybeUnserialize(row.post_content) as Record<string, string>
  const field = {
    name: row.post_excerpt,
    type: settings.type,
    returnFormat: settings.return_format,
    newLines: settings.new_lines,
    displayFormat: settings.return_format ?? settings.display_format,
    subFields: [],
  }
  acfFields.set(row.post_name, field)
  acfFieldsById.set(row.ID, field)
}
for (const row of acfFieldRows) {
  acfFieldsById.get(row.post_parent)?.subFields.push(acfFieldsById.get(row.ID) as AcfField)
}

const fieldGroups = await query<{ ID: number; post_name: string; post_title: string; post_content: string }>(
  `select ID, post_name, post_title, post_content from wp_posts
   where post_type = 'acf-field-group' and post_status in ('publish', 'acf-disabled')
   order by menu_order, post_title`,
)
const groupFields = await query<{ post_parent: number; post_name: string; post_title: string; post_excerpt: string }>(
  `select post_parent, post_name, post_title, post_excerpt from wp_posts
   where post_type = 'acf-field' and post_parent in (?)
   order by menu_order, ID`,
  [fieldGroups.map((group) => group.ID)],
)

const typeList = [...postTypes.keys()]
const allPosts = await query<Post>(
  `select ID, post_type, post_name, post_title, post_parent, post_date, post_modified_gmt, post_status
   from wp_posts where post_type in (?)`,
  [typeList],
)
const postsById = new Map(allPosts.map((post) => [post.ID, post]))
const published = (
  await query<{ ID: number }>(`select ID from wp_posts where post_status = 'publish' and post_type in (?)`, [typeList])
).map((row) => postsById.get(row.ID) as Post)
const publishedIds = published.map((post) => post.ID)
const draftPages = allPosts.filter((post) => post.post_type === 'page' && post.post_status === 'draft' && post.post_name)
const importedIds = [...publishedIds, ...draftPages.map((post) => post.ID)]

const hierarchicalName = (post: Post) => {
  const names = [post.post_name]
  let parent = postsById.get(post.post_parent)
  while (parent) {
    if (parent.post_name) names.unshift(parent.post_name)
    parent = postsById.get(parent.post_parent)
  }
  return names.join('/')
}

const hasEmptySlugAncestor = (post: Post) => {
  let parent = postsById.get(post.post_parent)
  while (parent) {
    if (!parent.post_name) return true
    parent = postsById.get(parent.post_parent)
  }
  return false
}
const pathOf = (post: Post) => {
  const type = postTypes.get(post.post_type) as PostType
  const name = type.hierarchical ? hierarchicalName(post) : post.post_name
  return type.rewrite ? `/${type.rewrite}/${name}` : `/${name}`
}

const metaByPost = new Map<number, Map<string, string>>()
for (const row of await query<{ post_id: number; meta_key: string; meta_value: string }>(
  `select post_id, meta_key, meta_value from wp_postmeta where post_id in (?) order by meta_id`,
  [importedIds],
)) {
  if (SKIPPED_META_PREFIXES.some((prefix) => row.meta_key.startsWith(prefix))) continue
  const meta = metaByPost.get(row.post_id) ?? new Map<string, string>()
  if (!meta.has(row.meta_key)) meta.set(row.meta_key, row.meta_value)
  metaByPost.set(row.post_id, meta)
}

const imageIds = new Set<number>()
for (const meta of metaByPost.values()) {
  for (const [key, reference] of meta) {
    if (!key.startsWith('_')) continue
    const field = acfFields.get(reference)
    if (field?.type !== 'image') continue
    const id = Number(meta.get(key.slice(1)))
    if (id > 0) imageIds.add(id)
  }
}
const attachments = new Map<number, { url: string; alt: string }>()
if (imageIds.size) {
  for (const row of await query<{ post_id: number; meta_key: string; meta_value: string }>(
    `select post_id, meta_key, meta_value from wp_postmeta
     where post_id in (?) and meta_key in ('_wp_attached_file', '_wp_attachment_image_alt')`,
    [[...imageIds]],
  )) {
    const attachment = attachments.get(row.post_id) ?? { url: '', alt: '' }
    if (row.meta_key === '_wp_attached_file') attachment.url = `${home}/wp-content/uploads/${row.meta_value}`
    else attachment.alt = row.meta_value
    attachments.set(row.post_id, attachment)
  }
}

const wpImages = new Map<number, GalleryImage>()
for (const row of await query<{ ID: number; post_title: string; post_excerpt: string }>(
  `select ID, post_title, post_excerpt from wp_posts where post_type = 'attachment' and post_mime_type like 'image/%'`,
)) {
  wpImages.set(row.ID, {
    id: row.ID,
    url: '',
    alt: '',
    title: row.post_title,
    caption: row.post_excerpt,
    width: null,
    height: null,
    sizes: { thumbnail: '', medium: '', large: '', full: '' },
  })
}
for (const row of await query<{ post_id: number; meta_key: string; meta_value: string }>(
  `select post_id, meta_key, meta_value from wp_postmeta
   where post_id in (?) and meta_key in ('_wp_attached_file', '_wp_attachment_image_alt', '_wp_attachment_metadata')`,
  [[...wpImages.keys()]],
)) {
  const image = wpImages.get(row.post_id) as GalleryImage
  if (row.meta_key === '_wp_attached_file') image.url = `${home}/wp-content/uploads/${row.meta_value}`
  if (row.meta_key === '_wp_attachment_image_alt') image.alt = row.meta_value
  if (row.meta_key !== '_wp_attachment_metadata') continue
  const metadata = (maybeUnserialize(row.meta_value) ?? {}) as {
    width?: number
    height?: number
    sizes?: Record<string, { file?: string }>
  }
  image.width = metadata.width ?? null
  image.height = metadata.height ?? null
  image.sizes = {
    ...image.sizes,
    ...Object.fromEntries((['thumbnail', 'medium', 'large'] as const).map((size) => [size, metadata.sizes?.[size]?.file ?? ''])),
  }
}
for (const image of wpImages.values()) {
  const folder = image.url.replace(/[^/]*$/, '')
  image.sizes = {
    thumbnail: image.sizes.thumbnail ? `${folder}${image.sizes.thumbnail}` : image.url,
    medium: image.sizes.medium ? `${folder}${image.sizes.medium}` : image.url,
    large: image.sizes.large ? `${folder}${image.sizes.large}` : image.url,
    full: image.url,
  }
}

const INTERNAL_TAXONOMIES = [
  'elementor_library_type',
  'elementor_font_type',
  'wpcode_tags',
  'wpcode_type',
  'wpcode_location',
  'pgscl_user_journey',
  'rank_math_redirection_category',
  'wp_theme',
  'nav_menu',
]

const termsByPost = new Map<number, Term[]>()
for (const row of await query<Term & { object_id: number }>(
  `select tr.object_id, tt.taxonomy, t.term_id, t.name, t.slug
   from wp_term_relationships tr
   join wp_term_taxonomy tt on tt.term_taxonomy_id = tr.term_taxonomy_id
   join wp_terms t on t.term_id = tt.term_id
   where tr.object_id in (?) and tt.taxonomy not in (?)
   order by t.name`,
  [importedIds, INTERNAL_TAXONOMIES],
)) {
  const terms = termsByPost.get(row.object_id) ?? []
  terms.push(row)
  termsByPost.set(row.object_id, terms)
}

const isEmpty = (value: unknown) =>
  value === null || value === undefined || value === '' || value === false ||
  (typeof value === 'object' && Object.keys(value).length === 0)

const formatAcfValue = (field: AcfField, raw: string): unknown => {
  const value = maybeUnserialize(raw)
  switch (field.type) {
    case 'true_false':
      return Boolean(Number(value))
    case 'image': {
      if (isEmpty(value)) return false
      const attachment = attachments.get(Number(value))
      if (!attachment?.url) return false
      if (field.returnFormat === 'id') return Number(value)
      if (field.returnFormat === 'url') return attachment.url
      return attachment
    }
    case 'wysiwyg':
      return typeof value === 'string' && value ? formatWysiwyg(value, globalVariables) : value
    case 'textarea':
      if (typeof value !== 'string' || !value) return value
      if (field.newLines === 'wpautop') return wpautop(value)
      return field.newLines === 'br' ? value.replace(/\r?\n/g, '<br />\n') : value
    case 'gallery': {
      if (isEmpty(value)) return false
      const ids = value && typeof value === 'object' ? Object.values(value) : [value]
      const images = ids.map((id) => wpImages.get(Number(id))).filter((image) => !!image?.url)
      return images.length ? images : false
    }
    case 'relationship':
    case 'post_object':
      if (isEmpty(value)) return false
      return field.type === 'post_object' && typeof value === 'string' ? Number(value) : value
    case 'link':
      return value
    case 'date_picker':
      return typeof value === 'string' && value ? formatDate(value, field.displayFormat ?? 'd/m/Y') : value
    default:
      return value
  }
}

const addValue = (fields: Record<string, unknown>, key: string, value: unknown) => {
  if (Array.isArray(value)) {
    fields[key] = value
    return
  }
  if (value && typeof value === 'object' && 'url' in value) {
    fields[key] = String(value.url)
    if ('alt' in value && value.alt) fields[`${key}___alt`] = String(value.alt)
    if ('title' in value && value.title && !('alt' in value)) fields[`${key}___title`] = decodeEntities(String(value.title))
    if ('target' in value && value.target) fields[`${key}___target`] = String(value.target)
    return
  }
  const normalized = normalizeValue(value)
  if (normalized !== null) fields[key] = normalized
}

const addRepeaterRows = (
  fields: Record<string, unknown>,
  meta: Map<string, string>,
  field: AcfField,
  metaKey: string,
  fieldKey: string,
) => {
  const rows = Number(meta.get(metaKey)) || 0
  if (!rows) return addValue(fields, fieldKey, false)
  for (let row = 0; row < rows; row++) {
    for (const subField of field.subFields) {
      const subMetaKey = `${metaKey}_${row}_${subField.name}`
      const subFieldKey = `${fieldKey}[${row}].${subField.name}`
      if (subField.type === 'repeater') {
        addRepeaterRows(fields, meta, subField, subMetaKey, subFieldKey)
        continue
      }
      const raw = meta.get(subMetaKey)
      if (raw !== undefined) addValue(fields, subFieldKey, formatAcfValue(subField, raw))
    }
  }
}

const buildFields = (post: Post) => {
  const fields: Record<string, unknown> = {}
  const meta = metaByPost.get(post.ID) ?? new Map<string, string>()

  for (const [key, raw] of meta) {
    if (key.startsWith('_')) continue
    const reference = meta.get(`_${key}`)
    if (!reference) continue
    const field = acfFields.get(reference)
    if (!field || field.name !== key) continue
    if (field.type === 'repeater') {
      addRepeaterRows(fields, meta, field, key, key)
      continue
    }

    const fallback = FALLBACK_VALUES[key]
    const value = fallback && isEmpty(maybeUnserialize(raw))
      ? fallback.map((id) => wpImages.get(id)).filter((image) => !!image?.url)
      : formatAcfValue(field, raw)
    addValue(fields, key, value)
  }
  return fields
}

const termIdsOf = (post: Post) => {
  const termIds: Record<string, number[]> = {}
  for (const term of termsByPost.get(post.ID) ?? []) termIds[term.taxonomy] = [...(termIds[term.taxonomy] ?? []), term.term_id]
  return termIds
}

const permalinkOf = (post: Post) => (post.ID === frontPageId ? `${home}/` : `${home}${pathOf(post)}/`)

const STALE_STATS = /^10\+ years 14000\+ Patients Treated \/ 50\+ Licenses & Accreditations \/ 4\.85 ⭐ Rating \(750\+\)/
const currentStats = () =>
  `${globalVariables.get('years_in_business')} Years / ${globalVariables.get('patients_helped')} Patients Treated / ` +
  `${globalVariables.get('licenses_certifications')} Licenses & Accreditations / ` +
  `${globalVariables.get('review_rating')} ⭐ Rating (${globalVariables.get('review_count')})`

const buildSeo = (post: Post) => {
  const meta = metaByPost.get(post.ID) ?? new Map<string, string>()
  const rawTitle = meta.get('rank_math_title') || wptexturize(post.post_title)
  const robots = maybeUnserialize(meta.get('rank_math_robots') ?? null)
  const seo = {
    title: rawTitle
      .replace(/%sitename%/gi, siteName)
      .replace(/%customfield\(([^)]*)\)%/gi, (_match, name: string) => meta.get(name) ?? '')
      .replace(/%[a-z_]+(\([^)]*\))?%/gi, '')
      .replace(/<[^>]*>/g, '')
      .replace(/ {2,}/g, ' '),
    description: (meta.get('rank_math_description') ?? '').replace(STALE_STATS, currentStats),
    canonical: meta.get('rank_math_canonical_url') || permalinkOf(post),
    robots: robots && typeof robots === 'object' ? Object.values(robots).join(', ') : 'index, follow',
  }
  return Object.fromEntries(Object.entries(seo).map(([key, value]) => [key, normalizeValue(value)]))
}

const buildMeta = (post: Post) => ({
  slug: post.post_name,
  parent: postsById.get(post.post_parent)?.post_name ?? '',
  updatedAt: `${post.post_modified_gmt.replace(' ', 'T')}+00:00`,
  createdAt: post.post_date.slice(0, 10),
})

const readPresentCache = async () => {
  try {
    return JSON.parse(await readFile(PRESENT_CACHE, 'utf8')) as Record<string, string[]>
  } catch {
    return {}
  }
}

const present = await readPresentCache()
const missing = publishedIds.filter((id) => !present[id])
console.info(`present: ${missing.length} of ${publishedIds.length} posts to snapshot from ${home}`)
for (let index = 0; index < missing.length; index += PRESENT_CONCURRENCY) {
  await Promise.all(
    missing.slice(index, index + PRESENT_CONCURRENCY).map(async (id) => {
      try {
        const response = await fetch(`${home}/wp-json/builder/v1/page-data?id=${id}&present=1`, {
          signal: AbortSignal.timeout(PRESENT_TIMEOUT_MS),
        })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        present[id] = ((await response.json()) as { present: string[] }).present
      } catch (error) {
        console.warn(`present: skipped ${id} (${error instanceof Error ? error.message : error}), rerun to retry`)
      }
    }),
  )
  if (index % 50 === 0) {
    await mkdir(path.dirname(PRESENT_CACHE), { recursive: true })
    await writeFile(PRESENT_CACHE, JSON.stringify(present))
  }
}
await mkdir(path.dirname(PRESENT_CACHE), { recursive: true })
await writeFile(PRESENT_CACHE, JSON.stringify(present))

const payload = await getPayload({ config })

const allTerms = await query<{ term_id: number; taxonomy: string; slug: string; name: string; parent: number }>(
  `select t.term_id, tt.taxonomy, t.slug, t.name, tt.parent
   from wp_term_taxonomy tt
   join wp_terms t on t.term_id = tt.term_id
   where tt.taxonomy not in (?)`,
  [INTERNAL_TAXONOMIES],
)
for (const term of allTerms) {
  const data = { wpId: term.term_id, taxonomy: term.taxonomy, slug: term.slug, name: term.name, parent: term.parent }
  const { docs } = await payload.find({ collection: 'terms', where: { wpId: { equals: term.term_id } }, limit: 1 })
  if (docs[0] && keepEdits) continue
  if (docs[0]) await payload.update({ collection: 'terms', id: docs[0].id, data })
  else await payload.create({ collection: 'terms', data })
}
console.info(`imported ${allTerms.length} terms`)

let created = 0
let updated = 0
const keptEdits: string[] = []

for (const post of [...published, ...draftPages]) {
  const data = {
    wpId: post.ID,
    postType: post.post_type,
    status: post.post_status,
    path: pathOf(post),
    reachableByPath: !hasEmptySlugAncestor(post),
    isFrontPage: post.ID === frontPageId,
    slug: post.post_name,
    parentWpId: post.post_parent,
    parentSlug: postsById.get(post.post_parent)?.post_name ?? '',
    postDate: post.post_date,
    title: post.post_title || post.post_name,
    fields: buildFields(post),
    termIds: termIdsOf(post),
    fieldTaxonomies: [...(objectTaxonomies.get(post.post_type) ?? [])],
    seo: buildSeo(post),
    meta: buildMeta(post),
    present: present[post.ID] ?? [],
  }

  const { docs } = await payload.find({ collection: 'pages', where: { wpId: { equals: post.ID } }, limit: 1 })
  if (docs[0] && keepEdits && docs[0].lastEditedBy !== IMPORT_EDITOR) {
    keptEdits.push(`${post.ID} ${docs[0].path} (${docs[0].lastEditedBy})`)
    continue
  }
  if (docs[0]) {
    await payload.update({ collection: 'pages', id: docs[0].id, data, context: { import: true } })
    updated++
  } else {
    await payload.create({ collection: 'pages', data, context: { import: true } })
    created++
  }
}

const { docs: existingImages } = await payload.find({ collection: 'wp-images', depth: 0, pagination: false })
const existingImageByWpId = new Map(existingImages.map((doc) => [doc.wpId, doc]))
let imagesChanged = 0
for (const image of wpImages.values()) {
  if (!image.url) continue
  const data = {
    wpId: image.id,
    title: decodeEntities(image.title),
    url: image.url,
    alt: image.alt,
    caption: image.caption,
    width: image.width,
    height: image.height,
    sizes: image.sizes,
  }
  const existing = existingImageByWpId.get(image.id)
  existingImageByWpId.delete(image.id)
  if (!existing) {
    await payload.create({ collection: 'wp-images', data })
    imagesChanged++
    continue
  }
  const { sizes, ...scalars } = data
  const existingSizes = (existing.sizes ?? {}) as Record<string, string>
  const same =
    (Object.keys(scalars) as (keyof typeof scalars)[]).every((key) => (existing[key] ?? null) === (scalars[key] ?? null)) &&
    (Object.keys(sizes) as (keyof typeof sizes)[]).every((key) => existingSizes[key] === sizes[key])
  if (same) continue
  await payload.update({ collection: 'wp-images', id: existing.id, data })
  imagesChanged++
}
for (const gone of existingImageByWpId.values()) await payload.delete({ collection: 'wp-images', id: gone.id })
console.info(`wordpress images: ${wpImages.size} in WordPress, ${imagesChanged} added or changed, ${existingImageByWpId.size} removed`)

console.info(
  `imported ${published.length} posts + ${draftPages.length} draft pages: ${created} created, ${updated} updated`,
)
if (keepEdits) {
  console.info(`kept ${keptEdits.length} pages edited in the admin:\n${keptEdits.join('\n')}`)
  await db.end()
  process.exit(0)
}

for (const [position, group] of fieldGroups.entries()) {
  const data = {
    key: group.post_name,
    title: group.post_title,
    position,
    location: (maybeUnserialize(group.post_content) as { location?: unknown[] } | null)?.location ?? [],
    fields: groupFields
      .filter((field) => field.post_parent === group.ID)
      .map((field) => ({
        key: field.post_name,
        name: field.post_excerpt,
        type: acfFields.get(field.post_name)?.type,
        label: field.post_title,
        returnFormat: acfFields.get(field.post_name)?.returnFormat,
        newLines: acfFields.get(field.post_name)?.newLines,
        displayFormat: acfFields.get(field.post_name)?.displayFormat,
      })),
  }

  const { docs } = await payload.find({ collection: 'field-groups', where: { key: { equals: data.key } }, limit: 1 })
  if (docs[0]) await payload.update({ collection: 'field-groups', id: docs[0].id, data })
  else await payload.create({ collection: 'field-groups', data })
}
console.info(`imported ${fieldGroups.length} field groups`)

for (const [name, value] of globalVariables) {
  const { docs } = await payload.find({ collection: 'global-variables', where: { name: { equals: name } }, limit: 1 })
  if (docs[0]) await payload.update({ collection: 'global-variables', id: docs[0].id, data: { value } })
  else await payload.create({ collection: 'global-variables', data: { name, value } })
}
console.info(`imported ${globalVariables.size} global variables`)

const interlinkingRules = await query<{
  id: number
  page_type: string
  name: string
  priority: number
  status: string
  conditions: string | null
}>('select id, page_type, name, priority, status, conditions from wp_rril_rules')
for (const rule of interlinkingRules) {
  const data = {
    wpId: rule.id,
    pageType: rule.page_type,
    name: rule.name,
    priority: rule.priority,
    status: rule.status,
    conditions: JSON.parse(rule.conditions ?? '{}'),
  }
  const { docs } = await payload.find({ collection: 'interlinking-rules', where: { wpId: { equals: rule.id } }, limit: 1 })
  if (docs[0]) await payload.update({ collection: 'interlinking-rules', id: docs[0].id, data })
  else await payload.create({ collection: 'interlinking-rules', data })
}
console.info(`imported ${interlinkingRules.length} interlinking rules`)

const loadMenuTree = async () => {
  try {
    return JSON.parse(await readFile(MENU_CACHE, 'utf8')) as unknown[]
  } catch {
    const response = await fetch(`${home}/wp-json/builder/v1/menu?location=${MENU_LOCATION}`, {
      signal: AbortSignal.timeout(PRESENT_TIMEOUT_MS),
    })
    if (!response.ok) throw new Error(`menu snapshot failed: ${response.status}`)
    const tree = (await response.json()) as unknown[]
    await mkdir(path.dirname(MENU_CACHE), { recursive: true })
    await writeFile(MENU_CACHE, JSON.stringify(tree))
    return tree
  }
}
const menuData = { location: MENU_LOCATION, tree: await loadMenuTree() }
const { docs: menuDocs } = await payload.find({ collection: 'menus', where: { location: { equals: MENU_LOCATION } }, limit: 1 })
if (menuDocs[0]) {
  await payload.update({ collection: 'menus', id: menuDocs[0].id, data: menuData, context: { import: true } })
} else {
  await payload.create({ collection: 'menus', data: menuData, context: { import: true } })
}
console.info(`imported menu ${MENU_LOCATION}`)
await db.end()
process.exit(0)
