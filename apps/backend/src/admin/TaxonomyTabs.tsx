import type { Payload } from 'payload'

import { TaxonomyTabsList } from './TaxonomyTabsList'
import { POST_TYPES, TAXONOMIES } from './labels'

const labelOf = (options: { value: string; label: string }[], value: string) =>
  options.find((option) => option.value === value)?.label ?? value

export const postTypesByTaxonomy = async (payload: Payload) => {
  const { docs } = await payload.find({
    collection: 'pages',
    select: { postType: true, fieldTaxonomies: true },
    depth: 0,
    pagination: false,
  })
  const byTaxonomy = new Map<string, Set<string>>()
  for (const page of docs) {
    for (const taxonomy of (page.fieldTaxonomies as string[] | null) ?? []) {
      byTaxonomy.set(taxonomy, (byTaxonomy.get(taxonomy) ?? new Set()).add(page.postType))
    }
  }
  return (taxonomy: string) =>
    [...(byTaxonomy.get(taxonomy) ?? [])].map((postType) => POST_TYPES.find((type) => type.value === postType)?.plural ?? postType)
}

export const TaxonomyTabs = async ({ payload }: { payload: Payload }) => {
  const { docs } = await payload.find({ collection: 'terms', select: { taxonomy: true }, depth: 0, pagination: false })
  const counts = new Map<string, number>()
  for (const term of docs) counts.set(term.taxonomy, (counts.get(term.taxonomy) ?? 0) + 1)
  const attachedTo = await postTypesByTaxonomy(payload)
  const tabs = [...counts]
    .map(([value, count]) => ({ value, label: labelOf(TAXONOMIES, value), count, postTypes: attachedTo(value) }))
    .sort((a, b) => a.label.localeCompare(b.label))
  return <TaxonomyTabsList tabs={tabs} total={docs.length} />
}
