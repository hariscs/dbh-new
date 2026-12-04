# DBH Website: instructions for coding agents

The Next.js website. The root `AGENTS.md` rules apply here (plan first, git, remote systems, base branch), and the
conventions are in `blueprint/context/coding-standards.md`. Setup and deploys: `README.md` in this folder.

## Where content comes from

Every page reads `wp-json` endpoints through `src/lib/wordpress.ts` (`WORDPRESS_URL`):

| Site | `WORDPRESS_URL` | Branch |
| --- | --- | --- |
| Live, districtbehavioralhealth.com | WordPress, `cms.districtbehavioralhealth.com` | `main` |
| Test, next.districtbehavioralhealth.com | `apps/backend`, `cms-next.districtbehavioralhealth.com` | `feat/backend` |

Both serve the same response shapes, so the same code runs against either. A change that needs a new field or
endpoint from the backend belongs on `feat/backend`, together with the backend change.

## Map

| Path | What |
| --- | --- |
| `src/app/` | Routes, one `page.css` per route |
| `src/components/templates/` | Templates for content pages, picked by URL folder or by the page's template terms (`LocationServedByTemplate.tsx`) |
| `src/components/pages/` | Hardcoded pages (home, contact, team, ...) |
| `src/lib/wordpress.ts` | All content fetching, types, `socialImage` metadata helper |
| `src/app/sitemap.ts`, `robots.ts` | Sitemap (skips `noindex` pages) and robots |

## Rules

1. **Pixel parity with the live site.** Layout and CSS must not change unless that is the task.
2. **Empty fields keep the current output.** When reading a new field, fall back to what the page shows today so
   other pages don't change.
3. **Never crash on missing content.** Fetch helpers return `null`; pages fall back or `notFound()` on purpose.
4. **Checks:** `pnpm typecheck` and `pnpm build` from the repo root. There is no test suite.
