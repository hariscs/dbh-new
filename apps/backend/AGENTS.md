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
push to `feat/backend` deploys the test column above (see "Deploys" in `README.md`). A push to `main` deploys the
live website.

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

## Recipes

**Add a field to a page type.** No code: admin → Field groups → open the group for that page type → add the field
(name, type, label, rules) → save. Editors see it on every page of that type, and `builder/v1/page-data` returns it
in `fields.<name>` once a page has a value.

**Show a new field on the website.** Find the template the page renders with (`apps/frontend/src/app/<path>/page.tsx`
and the component it imports from `apps/frontend/src/components/templates/`), read `fields.<name>` there, and keep
the current output when the field is empty so other pages don't change.

**Add a new kind of content** (e.g. a list the website reads):
1. New file in `src/collections/`, added to `collections` in `src/payload.config.ts`. Use `allow('<slug>')` from
   `src/access.ts` and add it to `PERMISSION_COLLECTIONS` in `src/admin/labels.ts` so roles can grant it.
2. `pnpm --dir apps/backend migrate:create <name>`, read the SQL, `pnpm --dir apps/backend migrate`,
   `pnpm --dir apps/backend generate:types`.
3. If the website needs it, add a public route under `src/app/(builder)/wp-json/` that returns only the fields it
   needs, and read it in `apps/frontend/src/lib/wordpress.ts`.

**Change what an endpoint returns.** Edit the function in `src/builder-api/`. Run `pnpm parity` before and after;
every difference must be one you meant.

**Change what happens when a page is saved.** `src/content/derive.ts` (values rebuilt on save), `cascade.ts`
(child pages and terms), `revalidate.ts` (website refresh).

**Deploy.** Commit and push to `feat/backend` when the user asks. The workflows deploy to cms-next and next.; check
the run in GitHub → Actions. Before pushing, `pnpm --dir apps/backend exec tsc --noEmit` must be clean.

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
