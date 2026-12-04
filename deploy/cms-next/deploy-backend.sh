#!/usr/bin/env bash
# Deploys apps/backend on the cms-next server. Run on the server: deploy-backend.sh <commit>
set -euo pipefail

COMMIT=${1:?usage: deploy-backend.sh <commit>}
APP=/var/www/dbh-backend
BACKUPS=$HOME/backups
KEEP_BACKUPS=5

cd "$APP"
git fetch --quiet origin feat/backend
git merge-base --is-ancestor "$COMMIT" origin/feat/backend || { echo "$COMMIT is not on feat/backend"; exit 1; }
git checkout --quiet feat/backend
git merge --ff-only --quiet "$COMMIT"

cd apps/backend
DATABASE_URL=$(grep -E '^DATABASE_URL=' .env | head -1 | cut -d= -f2- | tr -d '"' | sed 's/no-verify/require/')
mkdir -p "$BACKUPS"
pg_dump -Fc "$DATABASE_URL" -f "$BACKUPS/cms-next-pre-${COMMIT:0:7}-$(date -u +%Y%m%d-%H%M).dump"
ls -1t "$BACKUPS"/cms-next-pre-*.dump | tail -n +$((KEEP_BACKUPS + 1)) | xargs -r rm --

pnpm install --frozen-lockfile
pnpm exec tsc --noEmit
pnpm migrate
pnpm build
pm2 restart dbh-backend --update-env

# No `exit` on success: in a login shell (`bash -l`) it runs ~/.bash_logout, whose status replaces ours.
for attempt in $(seq 1 30); do
  curl -fsS -o /dev/null http://127.0.0.1:3003/admin/login 2>/dev/null && break
  sleep 2
done
curl -fsS -o /dev/null http://127.0.0.1:3003/admin/login
echo "deployed ${COMMIT:0:7}"
