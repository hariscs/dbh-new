import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { createLocalReq, getPayload } from 'payload'

import { summaryOf } from '../collections/SheetImports'
import config from '../payload.config'
import { importSheet, type SheetReport } from './sheet'

const USAGE = 'Usage: pnpm sheet:import <file.csv> [apply] [clear-blank] [allow-remote]'
const OPTIONS = ['apply', 'clear-blank', 'allow-remote']
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]']

const [file, ...options] = process.argv.slice(2).map(String)
const unknown = options.filter((option) => !OPTIONS.includes(option))
if (!file || unknown.length) {
  console.error(unknown.length ? `Unknown option: ${unknown.join(', ')}\n${USAGE}` : USAGE)
  process.exit(1)
}
const apply = options.includes('apply')
const clearBlank = options.includes('clear-blank')
const host = new URL(process.env.DATABASE_URL ?? '').hostname
console.info(`database: ${host}`)
if (apply && !LOCAL_HOSTS.includes(host) && !options.includes('allow-remote')) {
  console.error('This is not a local database. Add "allow-remote" only after the user approved this import on this server')
  process.exit(1)
}

const data = await readFile(path.resolve(process.env.INIT_CWD ?? process.cwd(), file))
const payload = await getPayload({ config })

const print = (report: SheetReport) => {
  for (const { id, path: pagePath, changes } of report.updated) {
    console.info(`\n${id} ${pagePath}: ${changes.length} changes`)
    for (const { field, from, to } of changes) console.info(`  ${field}\n    - ${from}\n    + ${to}`)
  }
  for (const { row, path: pagePath } of report.created) console.info(`\nrow ${row}: new page ${pagePath}`)
  for (const { row, reason } of report.skipped) console.info(`\nrow ${row} skipped: ${reason}`)
  for (const { host: address, column, cells } of report.stagingAddresses) console.info(`\nstaging address ${address} in ${column} (${cells} cells)`)
  console.info(`\nheader row ${report.headerRow}`)
  console.info(`not imported, no such field: ${report.unknownColumns.join(', ') || 'none'}`)
  console.info(`not imported, unsupported type: ${report.unsupportedColumns.join(', ') || 'none'}`)
  console.info(`\n${summaryOf(report, !apply)}`)
}

if (apply) {
  const doc = await payload.create({
    collection: 'sheet-imports',
    data: { dryRun: false, clearBlank },
    file: { data, mimetype: 'text/csv', name: path.basename(file), size: data.length },
  })
  print(doc.report as unknown as SheetReport)
} else {
  const req = await createLocalReq({}, payload)
  print(await importSheet({ req, csv: data.toString('utf8'), dryRun: true, clearBlank }))
}
process.exit(0)
