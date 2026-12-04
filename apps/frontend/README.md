# DBH Website

The Next.js website. It reads content from `WORDPRESS_URL`: WordPress on the live site today, the backend in
`apps/backend` on the test site.

## Local setup

Run `pnpm install` from the repo root, then create `apps/frontend/.env.local`:

```bash
WORDPRESS_URL=http://localhost:3003            # local backend; or https://cms-next.districtbehavioralhealth.com
REVALIDATE_SECRET=<same value as the backend>
PREVIEW_SECRET=<same value as the backend>
```

```bash
pnpm --dir apps/frontend dev                   # http://localhost:3000
```

## Deploys

| Push | Deploys | Content from |
| --- | --- | --- |
| `feat/backend`, changes under `apps/frontend/**` | `next.districtbehavioralhealth.com` (`.github/workflows/deploy-next-frontend.yml`) | `cms-next.districtbehavioralhealth.com` |
| `main` | `districtbehavioralhealth.com` (`.github/workflows/deploy-production.yml`) | WordPress until the cutover |

The test site is built on GitHub, uploaded to the cms-next server and restarted; a failed build leaves the running
version up. It sends `X-Robots-Tag: noindex`, so search engines skip it.
