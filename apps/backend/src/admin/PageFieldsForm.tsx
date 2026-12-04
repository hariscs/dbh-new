'use client'

import {
  Button,
  Collapsible,
  JSONField,
  SelectInput,
  TextareaInput,
  TextInput,
  useDocumentInfo,
  useField,
  useFormFields,
} from '@payloadcms/ui'
import type { JSONFieldClientComponent } from 'payload'
import { type ChangeEvent, useEffect, useState } from 'react'

import type { FieldDefinition } from './labels'
import { useDialog } from './Dialog'
import { ImagePicker, type PickerImage } from './ImagePicker'
import { RichTextInput } from './RichTextInput'

type GroupField = FieldDefinition
type PageDoc = { title: string; path: string; isFrontPage: boolean }
type Rule = { param: string; operator: string; value: string }
type Group = { id: number; title: string; fields: GroupField[]; location?: Rule[][] }
type Author = { wpId: number; title: string }
type MediaDoc = { filename: string; alt: string }
type WpImage = { title: string; url: string; alt: string; sizes?: { thumbnail?: string } }
type Fields = Record<string, string>

const OTHER_GROUP = 'Other'
const EMPTY_IMAGE = 'false'
const TEXT_TYPES = ['text', 'url', 'email', 'number', 'select', 'color_picker', 'date_picker']
const TRUE_VALUE = '1'
const MULTI_SEPARATOR = ','
const AUTHOR_FIELDS = ['authored_by', 'edited_by', 'medically_reviewed_by']
const MEDIA_PATH = '/wp-content/uploads/cms/'

const sameOrigin = (url: string) => url.replace(/^https?:\/\/[^/]+/, '')
const mediaUrl = (filename: string) => `${window.location.origin}${MEDIA_PATH}${encodeURIComponent(filename)}`

const appliesTo = (group: Group, postType: string) =>
  (group.location ?? []).some((rules) =>
    rules.some((rule) => rule.param === 'post_type' && (rule.operator === '==') === (rule.value === postType)),
  )

const isEmpty = (value: string | undefined) => !value || value === EMPTY_IMAGE
const hrefOf = (page: PageDoc) => (page.isFrontPage ? '/' : `${page.path}/`)

export const PageFieldsForm: JSONFieldClientComponent = (props) => {
  const { path, readOnly } = props
  const { value, setValue, errorMessage, showError } = useField<Fields>({ path })
  const { id } = useDocumentInfo()
  const [pages, setPages] = useState<PageDoc[]>([])
  const { dialog, alert } = useDialog()
  const postType = useFormFields(([fields]) => fields.postType?.value as string | undefined)
  const fieldTaxonomies = useFormFields(([fields]) => fields.fieldTaxonomies?.value as string[] | undefined)
  const [groups, setGroups] = useState<Group[]>([])
  const [authors, setAuthors] = useState<Author[]>([])
  const [search, setSearch] = useState('')
  const [showEmpty, setShowEmpty] = useState(true)
  const [rawJson, setRawJson] = useState(false)
  const [media, setMedia] = useState<MediaDoc[]>([])
  const [wpImages, setWpImages] = useState<WpImage[]>([])
  const [picking, setPicking] = useState('')
  const [uploading, setUploading] = useState('')

  useEffect(() => {
    fetch(
      '/api/field-groups?depth=0&pagination=false&sort=position&select[title]=true&select[fields]=true&select[location]=true',
      { credentials: 'include' },
    )
      .then((response) => response.json())
      .then(({ docs }: { docs: Group[] }) => setGroups(docs))
    fetch(
      '/api/pages?depth=0&pagination=false&sort=title&where[postType][equals]=authors&select[wpId]=true&select[title]=true',
      { credentials: 'include' },
    )
      .then((response) => response.json())
      .then(({ docs }: { docs: Author[] }) => setAuthors(docs))
    fetch('/api/media?depth=0&pagination=false&sort=-createdAt&select[filename]=true&select[alt]=true', {
      credentials: 'include',
    })
      .then((response) => response.json())
      .then(({ docs }: { docs: MediaDoc[] }) => setMedia(docs))
    fetch('/api/wp-images?depth=0&pagination=false&sort=title&select[title]=true&select[url]=true&select[alt]=true&select[sizes]=true', {
      credentials: 'include',
    })
      .then((response) => response.json())
      .then(({ docs }: { docs: WpImage[] }) => setWpImages(docs))
    fetch(
      '/api/pages?depth=0&pagination=false&sort=path&where[status][equals]=publish&select[title]=true&select[path]=true&select[isFrontPage]=true',
      { credentials: 'include' },
    )
      .then((response) => response.json())
      .then(({ docs }: { docs: PageDoc[] }) => setPages(docs))
  }, [])

  useEffect(() => {
    if (id || !groups.length) return
    const current = value ?? {}
    const defaults = groups
      .filter((group) => appliesTo(group, postType ?? ''))
      .flatMap((group) => group.fields)
      .filter((field) => field.defaultValue && current[field.name] === undefined)
    if (defaults.length) setValue({ ...current, ...Object.fromEntries(defaults.map((field) => [field.name, field.defaultValue ?? ''])) })
  }, [groups, postType])

  const jsonToggle = (
    <Button buttonStyle="secondary" onClick={() => setRawJson(!rawJson)} size="small">
      {rawJson ? 'Use form' : 'Edit JSON'}
    </Button>
  )
  if (rawJson) return <div>{jsonToggle}<JSONField {...props} /></div>

  const fields = value ?? {}
  const derivedKeys = new Set((fieldTaxonomies ?? []).flatMap((taxonomy) => [taxonomy, `${taxonomy}___slugs`]))
  const pageGroups = groups.filter((group) => appliesTo(group, postType ?? ''))
  const groupedNames = new Set(pageGroups.flatMap((group) => group.fields.flatMap((field) => [field.name, `${field.name}___alt`])))
  const otherFields = Object.keys(fields)
    .filter((name) => !groupedNames.has(name))
    .sort()
    .map((name) => ({ key: name, name, label: name, type: derivedKeys.has(name) ? 'derived' : 'text' }))
  const sections = [
    ...pageGroups.map((group) => ({ title: group.title, fields: group.fields })),
    { title: OTHER_GROUP, fields: otherFields },
  ]

  const term = search.trim().toLowerCase()
  const matches = (field: GroupField) =>
    (showEmpty || !isEmpty(fields[field.name])) &&
    (!term || field.name.toLowerCase().includes(term) || field.label.toLowerCase().includes(term))
  const visibleSections = sections
    .map((section) => ({ title: section.title, fields: section.fields.filter(matches).map((field) => ({ ...field, group: section.title })) }))
    .filter((section) => section.fields.length)

  const change = (name: string, next: string) => setValue({ ...fields, [name]: next })

  const libraryImages: PickerImage[] = [
    ...media.map((item) => ({
      label: item.filename,
      url: mediaUrl(item.filename),
      alt: item.alt,
      thumbnail: mediaUrl(item.filename),
      source: 'Media' as const,
    })),
    ...wpImages.map((item) => ({
      label: item.title,
      url: item.url,
      alt: item.alt,
      thumbnail: sameOrigin(item.sizes?.thumbnail || item.url),
      source: 'WordPress' as const,
    })),
  ]

  const chooseImage = (name: string, image: PickerImage) => {
    setValue({
      ...fields,
      [name]: image.url,
      ...(image.alt && !fields[`${name}___alt`] ? { [`${name}___alt`]: image.alt } : {}),
    })
    setPicking('')
  }

  const upload = async (name: string, file: File) => {
    setUploading(name)
    const form = new FormData()
    form.append('file', file)
    form.append('_payload', JSON.stringify({ alt: fields[`${name}___alt`] || file.name }))
    const response = await fetch('/api/media', { method: 'POST', body: form, credentials: 'include' })
    setUploading('')
    if (!response.ok) return alert('Upload failed. Use a JPG, PNG, WebP, GIF or AVIF image')
    const { doc } = (await response.json()) as { doc: MediaDoc }
    setMedia([doc, ...media])
    change(name, mediaUrl(doc.filename))
  }

  const renderField = (field: GroupField & { group: string }) => {
    const fieldPath = `${path}.${field.name}`
    const label = `${term ? `${field.label} · ${field.group}` : field.label}${field.required ? ' *' : ''}`
    const description = field.instructions || undefined
    const current = fields[field.name]

    if (derivedKeys.has(field.name)) {
      return <TextInput description="Set from Terms" key={fieldPath} label={label} path={fieldPath} readOnly value={current ?? ''} />
    }
    if (AUTHOR_FIELDS.includes(field.name)) {
      return (
        <SelectInput
          isClearable
          key={fieldPath}
          label={label}
          name={fieldPath}
          onChange={(option) => !Array.isArray(option) && change(field.name, option ? String(option.value) : EMPTY_IMAGE)}
          options={authors.map((author) => ({ label: author.title, value: String(author.wpId) }))}
          path={fieldPath}
          readOnly={readOnly}
          value={isEmpty(current) ? '' : current}
        />
      )
    }
    if (field.type === 'image') {
      return (
        <div key={fieldPath}>
          <TextInput
            label={label}
            onChange={(event: ChangeEvent<HTMLInputElement>) => change(field.name, event.target.value || EMPTY_IMAGE)}
            path={fieldPath}
            placeholder="Image URL"
            readOnly={readOnly}
            value={isEmpty(current) ? '' : current}
          />
          {!isEmpty(current) && <img alt={fields[`${field.name}___alt`] || field.label} src={current} style={{ maxHeight: 120, marginBottom: 8 }} />}
          {!readOnly && (
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
              <label className="btn btn--style-secondary btn--size-small" style={{ margin: 0, cursor: 'pointer' }}>
                {uploading === field.name ? 'Uploading…' : 'Upload image'}
                <input
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  hidden
                  onChange={(event: ChangeEvent<HTMLInputElement>) => {
                    const file = event.target.files?.[0]
                    if (file) upload(field.name, file)
                  }}
                  type="file"
                />
              </label>
              <Button buttonStyle="secondary" margin={false} onClick={() => setPicking(field.name)} size="small">
                Choose image
              </Button>
            </div>
          )}
          <TextInput
            label={`${field.label} alt text`}
            onChange={(event: ChangeEvent<HTMLInputElement>) => change(`${field.name}___alt`, event.target.value)}
            path={`${fieldPath}___alt`}
            readOnly={readOnly}
            value={fields[`${field.name}___alt`] ?? ''}
          />
        </div>
      )
    }
    if (field.type === 'select' && field.choices?.length) {
      const options = field.choices.map((choice) => ({ label: choice.label, value: choice.value }))
      return (
        <SelectInput
          description={description}
          hasMany={field.multiple}
          isClearable
          key={fieldPath}
          label={label}
          name={fieldPath}
          onChange={(option) =>
            change(
              field.name,
              Array.isArray(option) ? option.map((item) => item.value).join(MULTI_SEPARATOR) : option ? String(option.value) : '',
            )
          }
          options={options}
          path={fieldPath}
          readOnly={readOnly}
          value={field.multiple ? (current ? current.split(MULTI_SEPARATOR) : []) : (current ?? '')}
        />
      )
    }
    if (field.type === 'page_link') {
      return (
        <SelectInput
          description={description}
          isClearable
          key={fieldPath}
          label={label}
          name={fieldPath}
          onChange={(option) => !Array.isArray(option) && change(field.name, option ? String(option.value) : '')}
          options={pages.map((page) => ({ label: `${page.title} — ${hrefOf(page)}`, value: hrefOf(page) }))}
          path={fieldPath}
          readOnly={readOnly}
          value={current ?? ''}
        />
      )
    }
    if (field.type === 'true_false') {
      return (
        <div className="field-type" key={fieldPath}>
          <label>
            <input
              checked={current === TRUE_VALUE}
              disabled={readOnly}
              onChange={(event) => change(field.name, event.target.checked ? TRUE_VALUE : '')}
              type="checkbox"
            />{' '}
            {label}
          </label>
          {description && <div style={{ opacity: 0.6 }}>{description}</div>}
        </div>
      )
    }
    if (field.type === 'wysiwyg') {
      return (
        <RichTextInput
          description={description}
          key={fieldPath}
          label={label}
          onChange={(html) => change(field.name, html)}
          readOnly={readOnly}
          value={current ?? ''}
        />
      )
    }
    if (field.type === 'textarea') {
      return (
        <TextareaInput
          description={description}
          key={fieldPath}
          label={label}
          onChange={(event) => change(field.name, event.target.value)}
          path={fieldPath}
          readOnly={readOnly}
          rows={Math.min(12, Math.max(3, (current ?? '').split('\n').length))}
          value={current ?? ''}
        />
      )
    }
    if (TEXT_TYPES.includes(field.type ?? '')) {
      return (
        <TextInput
          description={description}
          key={fieldPath}
          label={label}
          onChange={(event: ChangeEvent<HTMLInputElement>) => change(field.name, event.target.value)}
          path={fieldPath}
          readOnly={readOnly}
          value={current ?? ''}
        />
      )
    }
    return (
      <TextInput
        description={`${field.type} field: edit with Edit JSON`}
        key={fieldPath}
        label={label}
        path={fieldPath}
        readOnly
        value={current ?? ''}
      />
    )
  }

  return (
    <div className="field-type">
      {dialog}
      {picking && (
        <ImagePicker images={libraryImages} onClose={() => setPicking('')} onPick={(image) => chooseImage(picking, image)} />
      )}
      <h4>Page fields</h4>
      {showError && errorMessage && <p style={{ color: 'var(--theme-error-500)' }}>{errorMessage}</p>}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
        <input
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search all fields"
          style={{ flex: 1, padding: 8 }}
          type="search"
          value={search}
        />
        <label>
          <input checked={showEmpty} onChange={(event) => setShowEmpty(event.target.checked)} type="checkbox" /> Show empty
          fields
        </label>
      </div>
      {visibleSections.length === 0 && <p>No fields to show. Tick "Show empty fields" to see all.</p>}
      {term
        ? visibleSections.flatMap((section) => section.fields).map(renderField)
        : visibleSections.map((section, index) => (
            <Collapsible header={section.title} initCollapsed={index > 0} key={section.title}>
              {section.fields.map(renderField)}
            </Collapsible>
          ))}
      {jsonToggle}
    </div>
  )
}
