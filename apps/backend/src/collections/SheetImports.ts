import type { CollectionAfterChangeHook, CollectionBeforeChangeHook, CollectionConfig } from 'payload'

import { allow } from '../access'
import { logChange, logDelete } from '../content/activity'
import { revalidateSite } from '../content/revalidate'
import { importSheet, type SheetReport } from '../import/sheet'

export const summaryOf = (report: SheetReport, dryRun: boolean) =>
  `${dryRun ? 'Dry run: ' : ''}${report.created.length} created, ${report.updated.length} updated, ` +
  `${report.skipped.length} skipped, ${report.fieldsChanged} values changed, ${report.fieldsCleared} cleared, ` +
  `${report.termsCreated.length} terms created` +
  (report.ignoredRows ? `, ${report.ignoredRows} rows not marked Select ignored` : '') +
  (report.stagingAddresses.length ? `, STAGING ADDRESSES in ${report.stagingAddresses.length} columns` : '')

const runImport: CollectionBeforeChangeHook = async ({ data, operation, req }) => {
  if (operation !== 'create') return data
  if (!req.file) throw new Error('Upload a CSV file')
  const dryRun = data.dryRun !== false
  const clearBlank = data.clearBlank === true
  const report = await importSheet({ req, csv: req.file.data.toString('utf8'), dryRun, clearBlank })
  return { ...data, dryRun, clearBlank, summary: summaryOf(report, dryRun), report }
}

const refreshSite: CollectionAfterChangeHook = async ({ doc, operation, req }) => {
  if (operation === 'create' && !doc.dryRun) await revalidateSite(req)
  return doc
}

export const SheetImports: CollectionConfig = {
  slug: 'sheet-imports',
  labels: { singular: 'Sheet import', plural: 'Import from Sheet' },
  admin: {
    group: 'Settings',
    description: 'Upload a Google Sheet CSV (the import tab, or the main tab: only rows with Status "Select" are used). Rows match pages by WordPress ID',
    useAsTitle: 'filename',
    defaultColumns: ['filename', 'summary', 'createdAt'],
  },
  access: allow('sheet-imports'),
  hooks: {
    beforeChange: [runImport],
    afterChange: [refreshSite, logChange],
    afterDelete: [logDelete],
  },
  upload: {
    mimeTypes: ['text/csv', 'application/vnd.ms-excel', 'text/plain'],
  },
  fields: [
    {
      name: 'dryRun',
      type: 'checkbox',
      defaultValue: true,
      admin: { description: 'Ticked: only shows what would change. Untick to apply the changes' },
    },
    {
      name: 'clearBlank',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description:
          'Unticked: a blank cell keeps the page\'s current value. Ticked: blank cells empty those fields, like WP All Import',
      },
    },
    { name: 'summary', type: 'text', admin: { readOnly: true } },
    { name: 'report', type: 'json', admin: { readOnly: true } },
  ],
}
