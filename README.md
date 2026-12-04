# District Behavioral Health

The districtbehavioralhealth.com website and the backend replacing WordPress behind it.

| Folder | What | Details |
| --- | --- | --- |
| `apps/frontend` | The Next.js website (SSG + ISR) | `apps/frontend/README.md` |
| `apps/backend` | Payload CMS + Postgres backend that replaces WordPress, serving the same API | `apps/backend/README.md` |

## Where things run

| | Website | Content from | Deployed by |
| --- | --- | --- | --- |
| Live | districtbehavioralhealth.com | WordPress at `cms.districtbehavioralhealth.com` | push to `main` |
| Test | next.districtbehavioralhealth.com | this backend at `cms-next.districtbehavioralhealth.com` | push to `feat/backend` |

The live site switches from WordPress to the new backend at the cutover: content freeze, fresh import, the
`WORDPRESS_URL` secret pointed at the backend, `feat/backend` merged into `main`. WordPress stays read-only as a
fallback.

## Quick start

Needs Node 24, pnpm and Docker. Run everything from the repo root.

```bash
pnpm install
cp apps/backend/.env.example apps/backend/.env        # set PAYLOAD_SECRET
pnpm db:up                                            # Postgres in Docker
```

Load content (ask the team for the latest `cms-next-content-<date>.dump`, keep it outside the repo):

```bash
docker compose exec -T db pg_restore --clean --if-exists --no-owner -U dbh -d dbh < cms-next-content-<date>.dump
pnpm --dir apps/backend migrate
pnpm dev:backend                                      # http://localhost:3003/admin, create your admin user
```

Run the website against it, with `apps/frontend/.env.local` set as in `apps/frontend/README.md`:

```bash
pnpm dev                                              # http://localhost:3000
```

## Working with AI coding tools

Cursor, Claude Code, Codex and others read `AGENTS.md` (rules, commands, deploys) and the project context in
`blueprint/context/`, plus a guide per app: `apps/frontend/AGENTS.md` and `apps/backend/AGENTS.md` (with recipes
for common changes: new field, new content type, endpoint change, deploy). Claude Code reads the matching
`CLAUDE.md` files, which import those, and Cursor loads `.cursor/rules/`. Workflow steps (`/fix`, `/feature`, `/implement`,
`/complete`, ...) are skills in `.agents/skills/` and `.claude/skills/`; the AI Blueprint workflow behind them is
described in `blueprint/README.md`.

## Commands

| Command | Does |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm typecheck` | Website |
| `pnpm dev:backend` | Backend admin and API on port 3003 |
| `pnpm db:up` / `pnpm db:down` | Local Postgres |
| `pnpm --dir apps/backend migrate` | Apply database migrations |
| `pnpm --dir apps/backend exec tsc --noEmit` | Backend type-check (the deploy runs it too) |
| `pnpm import:wp` | Import a WordPress dump (see `apps/backend/README.md`) |

Rollback steps for the live website: `runbooks/rollback.md`.
