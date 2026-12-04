# DBH Backend

Payload CMS on Postgres. Replaces the WordPress backend behind the DBH frontend in `apps/frontend`.

## Local setup

Run from the repo root:

```bash
cp apps/backend/.env.example apps/backend/.env   # set PAYLOAD_SECRET
pnpm db:up                             # Postgres 16 in Docker on 127.0.0.1:5435
pnpm install
pnpm --dir apps/backend migrate        # creates the tables; rerun after pulling new migrations
pnpm dev:backend                       # http://localhost:3003/admin
```

A new database is empty: the admin asks you to create the first user, and there is no content until you load a
content copy (next section) or import WordPress (further below).

`pnpm db:down` stops it. `docker compose down -v` also wipes the data.

## Loading a content copy

The fastest way to real content. Ask the team for the latest `cms-next-content-<date>.dump`: a copy of the
cms-next database without users, logins or the activity log. Keep it outside the repository.

```bash
pnpm db:up
docker compose exec -T db pg_restore --clean --if-exists --no-owner -U dbh -d dbh < cms-next-content-<date>.dump
pnpm --dir apps/backend migrate        # applies migrations newer than the copy
pnpm dev:backend                       # http://localhost:3003/admin asks you to create your own admin user
```

Images load from their live URLs, so no uploads folder is needed to work locally.

## Importing from WordPress

```bash
pnpm wp:up                                   # MySQL 8 in Docker on 127.0.0.1:3307 (profile "import")
pnpm wp:load <path-to-dump.sql.gz>           # ~20 min for the DBH dump
pnpm import:wp                               # terms, pages, field groups, RRIL rules, menu; re-runnable
pnpm parity                                  # quick check: saved samples of every endpoint
pnpm capture:baselines                       # once: ~1,250 prod responses into baseline-all/ (~25 min)
pnpm parity:all                              # every page-data and RRIL path against baseline-all/
```

- `import:wp` reads `WP_DATABASE_URL`. The first run fetches each post's `present[]` from the prod
  `page-data` endpoint (two at a time) and caches it in `.cache/present.json`; later runs only fetch
  posts missing from the cache.
- `parity` reads `PARITY_BASELINE_DIR` (prod responses, with `paths.txt` one level up) and calls the
  same lookups as the endpoints, so no server needs to run. `capture:baselines` and `parity:all` use
  `baseline-all/` next to it; capture resumes, stops after 10 consecutive failures, and only reads prod.
- The menu is a snapshot of prod's `builder/v1/menu`, cached in `.cache/menu.json`.
- If the import hangs at 0% CPU after a collection was renamed or removed, Payload's dev schema push is
  waiting for an interactive answer. Drop the old table locally and rerun.
- The output reproduces the WordPress Builder API plugin exactly, including ACF's wysiwyg formatting
  (`src/import/wp-text.ts`) and DBH-specific behaviour (`FALLBACK_VALUES`, `[nav_glbl_var]`).

## API

Same paths and responses as WordPress, so the frontend switches by changing `WORDPRESS_URL`. Every
endpoint the frontend calls is served, and all are public:

| Endpoint | Code |
| --- | --- |
| `builder/v1/page-data`, `pages`, `field-groups` | `src/builder-api/page-data.ts`, `pages.ts`, `field-groups.ts` |
| `builder/v1/menu` | `src/builder-api/menu.ts` |
| `builder/v1/drug-index` | `src/builder-api/drug-index.ts` |
| `rril/v1/interlinking/<path>` | `src/builder-api/interlinking.ts` (rules in `interlinking-rules`) |
| `wp/v2/<type>` | `src/builder-api/wp-v2.ts` (only the query shapes the frontend sends) |
| `builder/v1/redirects` | `src/builder-api/redirects.ts` (enabled rows of `redirects`; the frontend applies them in `src/proxy.ts`, cached 60s) |

Intended differences from WordPress: an unknown RRIL path returns 404 (WordPress crashes and sends an
empty 200), and pages with an empty-slug ancestor are never served by path, matching what WordPress serves.

## Editing

Edit pages in the admin at `/admin`. `fields` holds the finished values the API serves (HTML for wysiwyg
fields). Terms are stored as IDs in `termIds`; on every save `src/content/derive.ts` rebuilds the
term-based fields, `templates`, RRIL data (`interlinking`), `meta`, and the path when the slug or parent
changes. The importer goes through the same hook with `context: { import: true }`.

After a save, `src/content/revalidate.ts` asks the frontend to refresh that page (and its old path after a
slug change); menu saves refresh the whole site. Set `FRONTEND_URL` and `REVALIDATE_SECRET` (same value as
the frontend). A failed refresh is logged and never blocks the save; other pages pick the change up on the
frontend's normal revalidation timer.

Changing a page's slug or parent moves its child pages too (`src/content/cascade.ts`).

Admin features:

| Feature | Where | Notes |
| --- | --- | --- |
| Roles and permissions | `roles` collection, `src/access.ts` | Sections × view/create/edit/delete, can publish, own pages only, allowed post types. Permissions add up across a user's roles. The sidebar, post-type links and dashboard only show what the role can use. The public `wp-json` API uses the Local API, so roles never affect it |
| Menus | `menus`, `src/admin/MenuEditor.tsx` | `primary` is the mega menu (3 levels, card fields); any other location (`footer`) is a flat link list. Sub-items start collapsed. Drag an item with its sub-items anywhere: between two items, or onto one to put it inside (`MenuTreeList.tsx`, move rules in `menuTree.ts`). →/← and "Move under" do the same without a mouse. Moves and deletes have Undo until the next change |
| Rich text | `src/admin/RichTextInput.tsx` | Visual / HTML tabs for wysiwyg fields. Visual edits the HTML in place (unknown markup is kept) and only changes it when someone edits there |
| Categories & tags | `terms`, `src/admin/TaxonomyTabs.tsx` | A tab per taxonomy with counts and the post types it is attached to |
| Dialogs | `src/admin/Dialog.tsx` | In-admin confirm / alert / prompt; no browser popups |
| Custom field groups | `field-groups`, `src/admin/FieldBuilder.tsx` | Types, choices, required, min/max length, pattern. Checked on admin saves only (`validateFields` in `Pages.ts`); imports skip it |
| Sheet import | `sheet-imports`, `src/import/sheet.ts`, `pnpm sheet:import` | CSV of the `import` tab (ACF names on row 1) or the main tab (names found in the first 10 rows, only rows with Status `Select`). Dry run is the default; the report lists every changed value per page and warns about staging addresses. On existing pages a blank cell keeps the current value unless "Clear Blank" is ticked. `%sitename%` is filled in. Fields named after a taxonomy (`geo`) are rebuilt from the page's terms on save, so the sheet's value is ignored there. Gallery, repeater and relationship columns are skipped. Command line: see `AGENTS.md` |
| Redirects | `redirects` | `from` must start with `/` |
| Activity log | `activity-log`, `src/content/activity.ts` | Written by hooks on every collection, read only |
| Draft preview | `src/content/preview.ts` | Preview on a draft opens a signed one-hour link to the frontend's `/api/preview`; page-data returns drafts only with the `x-preview-secret` header |
| Revisions | `versions` on `pages` | `pnpm versions:baseline` adds a "WordPress import" version to pages that have none |

Environment for these: `PREVIEW_SECRET` (same value in the frontend), `SERVER_URL` (public admin URL, used in
password-reset links), and for email `SMTP_HOST`, `SMTP_PORT` (default 587), `SMTP_USER`, `SMTP_PASS`,
`EMAIL_FROM`. Without `SMTP_HOST`, emails are printed to the server log.

Post-type lists are the `pages` collection filtered by `postType`: the heading, breadcrumb and sidebar show the
post type, and deleting a document returns to its post type's list (`src/admin/ReturnAfterDelete.tsx`, a
10-minute cookie set by the edit view).

## Deploys

| Push to `feat/backend` that changes | Deploys | Workflow |
| --- | --- | --- |
| `apps/backend/**` or `deploy/cms-next/**` | the backend at `cms-next.districtbehavioralhealth.com` | `.github/workflows/deploy-cms-next-backend.yml` |
| `apps/frontend/**` | the test website at `next.districtbehavioralhealth.com` | `.github/workflows/deploy-next-frontend.yml` |

The backend deploy (`deploy/cms-next/deploy-backend.sh`) backs up the database (last 5 kept on the server), installs,
type-checks, runs migrations, builds and restarts. A failed step leaves the running version up. Both workflows share
one queue, so they never run at the same time. To deploy the same commit again, open its run in the Actions tab and
use `Re-run all jobs`.

A push to `main` deploys the live website (`deploy-production.yml`). The live website still reads WordPress until the
cutover.

## Docker image

```bash
pnpm docker:build
docker run --env-file apps/backend/.env -p 3000:3000 dbh-backend
```

One image for every environment, variables supplied at start. Inside the container nginx listens on
3000 and proxies to Next.js on 8080 under supervisord (`devops/`). The entrypoint runs
`payload migrate` before starting, so schema changes must ship as migrations.

## Schema changes

Schema push is off, so local and deployed databases are both built from `src/migrations`. After
changing a collection:

```bash
pnpm --dir apps/backend migrate:create <name>   # writes src/migrations/<timestamp>_<name>.ts
pnpm --dir apps/backend migrate                 # applies it locally
pnpm --dir apps/backend generate:types
```

Commit the migration with the collection change. A fresh database needs `pnpm --dir apps/backend migrate`
before `pnpm import:wp`.

Data-only migrations (seed rows, one-off fixes) are written by hand and added to `src/migrations/index.ts`.

Before deploying, run `pnpm --dir apps/backend exec tsc --noEmit`: the production build type-checks and
fails on errors that `next dev` ignores.

`pnpm parity:all` compares against live WordPress captures. Since 2026-11-25 it reports about 363
`page-data seo` differences on purpose (`%sitename%` resolved in titles, current stats in meta
descriptions). Any other difference is a regression.
