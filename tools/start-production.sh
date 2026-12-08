#!/usr/bin/env bash
set -Eeuo pipefail
repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
cd -- "$repo"
command -v node >/dev/null && command -v npm >/dev/null || { echo 'Node.js 26 and npm >=11 are required.' >&2; exit 1; }
[[ -f backend/dist/src/server.js && -f frontend/.next/BUILD_ID ]] || {
  echo 'Production builds are missing. Run: bash tools/build-production.sh' >&2; exit 1;
}
runner=node_modules/concurrently/dist/bin/index.js
[[ -f $runner ]] || { echo 'The process runner is missing. Run npm ci at the project root.' >&2; exit 1; }
export NODE_ENV=production
# Override local .env defaults for listeners, without modifying the configuration file.
export HOST=127.0.0.1 PORT=3001
node --env-file-if-exists=backend/.env --input-type=module <<'JS'
const { DATABASE_URL, SESSION_SECRET, APP_ORIGIN, COOKIE_SECURE, TRUST_PROXY } = process.env;
if (!DATABASE_URL || !SESSION_SECRET || SESSION_SECRET.length < 32 || !APP_ORIGIN) {
  console.error('Backend configuration is incomplete. Run the Ubuntu setup or configure backend/.env first.');
  process.exit(1);
}
if (COOKIE_SECURE !== 'true') {
  console.error('Production requires COOKIE_SECURE=true and HTTPS browser access. Configure backend/.env before starting.');
  process.exit(1);
}
if (new URL(APP_ORIGIN).protocol === 'https:' && TRUST_PROXY !== 'true') {
  console.error('HTTPS through Cloudflare Tunnel requires TRUST_PROXY=true in backend/.env.');
  process.exit(1);
}
JS
echo 'Starting production: frontend http://127.0.0.1:3000, backend http://127.0.0.1:3001'
echo 'Keep PostgreSQL and Cloudflare Tunnel running. Press Ctrl+C to stop both application services.'
# exec lets the existing process runner receive terminal signals and reap both trees.
exec node "$runner" --kill-others --success all --kill-signal SIGTERM --kill-timeout 10000 \
  --names backend,frontend \
  'npm --prefix backend start' \
  'npm --prefix frontend start'
