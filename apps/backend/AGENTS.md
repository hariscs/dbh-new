# DBH Backend: instructions for coding agents

Payload CMS on Postgres that replaces WordPress behind `apps/frontend`. It serves the same `wp-json` endpoints as
WordPress. The rules in the root `AGENTS.md` apply here too: plan first, no state-changing git, and no remote
systems without an explicit go.

Read `README.md` first: setup, import, API, admin features, schema changes.

## Where things run

| | Website | Content from |
| --- | --- | --- |
| Live | `districtbehavioralhealth.com` | WordPress, `cms.districtbehavioralhealth.com` |
| Test | `next.districtbehavioralhealth.com` | this backend, `cms-next.districtbehavioralhealth.com` |

The cutover has not happened. Backend work goes on branches off `feat/backend`, with PRs into `feat/backend`. A
push to `main` deploys the live website.

## Map

| Path | What |
| --- | --- |
| `src/collections/`, `src/payload.config.ts` | Admin schema |
| `src/access.ts` | Roles and permissions |
| `src/admin/` | Custom admin screens and fields |
| `src/builder-api/` | What the `wp-json` endpoints return |
| `src/app/(builder)/wp-json/` | The HTTP routes |
| `src/content/derive.ts` | Values rebuilt on every page save |
| `src/content/revalidate.ts` | Asks the website to refresh after a save |
| `src/import/` | WordPress importer, text formatting, parity checks |
| `src/migrations/` | Database schema |

## Rules

1. **Don't change what the endpoints return by accident.** The website depends on the exact shape. For changes in
   `src/builder-api/`, `src/content/` or `src/import/`, run `pnpm parity:all` before and after when you have the
   baselines. Say so when you don't.
2. **Admin fields must store the same values as before**, unless the task is to change the stored data.
3. **Every schema change ships its migration** in the same commit. Read the generated SQL; if it drops a table or
   column with data, copy the data first. `migrate:create` can ask "created or renamed?": answer deliberately.
4. **After adding an admin component**, run `pnpm --dir apps/backend generate:importmap` and commit
   `src/app/(payload)/admin/importMap.js`.
5. **Live WordPress is read only**, and never crawl it: parallel requests got our IP blocked. Use captured
   baselines.
6. **WordPress dumps, database copies, uploads and `.env` hold private data.** Keep them out of the repository.
   Never run PHP from a dump or from `uploads`: that site was compromised in November 2026.
7. **Don't touch the servers, AWS or DNS** without an explicit go.

## Importing a Google Sheet

Use this when the user gives you a content sheet. Only import sheets made for this site: rows match pages by
WordPress ID, so another site's sheet can overwrite the wrong pages.

1. Get a CSV: in Google Sheets open the `import` tab (or the main tab) and use File → Download → CSV. Keep it
   outside the repository.
2. Dry run, writes nothing: `pnpm --dir apps/backend sheet:import <file.csv>`
3. Show the user what changes: pages, cleared values, skipped rows, new terms, staging addresses, and anything
   odd (old stats, `Not found`). Then **stop and wait for a go**.
4. Apply on the local database: `pnpm --dir apps/backend sheet:import <file.csv> apply`. Back it up first.
5. On a server, back up the database, then add `allow-remote`, only after the user approved that exact import there.

Options are plain words, not `--flags`. `clear-blank` empties fields whose cells are blank: never use it unless the
user asks for exactly that. Don't write pages to the database any other way.

## Checks

- `pnpm --dir apps/backend exec tsc --noEmit` must be clean: the production build type-checks.
- Try admin changes in the browser at `http://localhost:3003/admin`, also as a user with a limited role.
- Expected parity differences are listed at the end of `README.md`. Anything else is a regression.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
