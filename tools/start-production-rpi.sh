#!/usr/bin/env bash
set -Eeuo pipefail
repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
cd -- "$repo"

allow_newer=false
if [[ ${DORMFLOW_ALLOW_NEWER_VERSIONS:-false} == true ]]; then
  allow_newer=true
fi
for arg in "$@"; do
  case "$arg" in
    --allow-newer-versions) allow_newer=true ;;
    --help|-h)
      echo 'Usage: bash tools/start-production-rpi.sh [--allow-newer-versions]'
      echo 'Supports 64-bit Raspberry Pi OS (aarch64). Locks Node.js 26 by default.'
      echo 'Pass --allow-newer-versions to allow Node.js > 26 (warnings apply).'
      exit 0 ;;
    *) echo "Unknown option: $arg" >&2; exit 1 ;;
  esac
done

arch=$(uname -m)
case "$arch" in
  aarch64|arm64) ;;
  armv7l|armv6l|armhf|arm*)
    echo 'Raspberry Pi OS 64-bit (aarch64/arm64) is required. 32-bit ARM (armv7l/armhf) is not supported by Node.js 26 or Next.js 16 SWC.' >&2
    exit 1 ;;
  *)
    echo "Detected architecture $arch. This script is for 64-bit Raspberry Pi (aarch64). For x86_64 Ubuntu Server, use tools/start-production.sh." >&2
    exit 1 ;;
esac

command -v node >/dev/null && command -v npm >/dev/null || { echo 'Node.js 26 and npm >=11 are required.' >&2; exit 1; }
node_major=$(node -p 'process.versions.node.split(".")[0]')
if ! [[ $node_major =~ ^[0-9]+$ ]] || (( node_major < 26 )); then
  echo 'The project requires Node.js 26.' >&2
  exit 1
elif (( node_major > 26 )); then
  if [[ $allow_newer != true ]]; then
    echo "The project locks Node.js 26 (found v$node_major). Pass --allow-newer-versions to bypass this check at your own risk." >&2
    exit 1
  fi
  echo "WARNING: Starting production with Node.js v$node_major instead of locked Node.js 26 (--allow-newer-versions). Runtime incompatibilities may occur." >&2
fi

if [[ -r /proc/meminfo ]]; then
  mem_avail_kb=$(awk '/^MemAvailable:/ {print $2}' /proc/meminfo)
  if [[ $mem_avail_kb =~ ^[0-9]+$ ]]; then
    mem_avail_mb=$(( mem_avail_kb / 1024 ))
    if (( mem_avail_mb > 0 && mem_avail_mb < 512 )); then
      echo "WARNING: Only ${mem_avail_mb} MiB available RAM detected. Argon2id (64 MiB per verification), Next.js, and PostgreSQL may experience memory pressure without swap." >&2
    fi
  fi
fi

[[ -f backend/dist/src/server.js && -f frontend/.next/BUILD_ID ]] || {
  echo 'Production builds are missing. Run: bash tools/build-production-rpi.sh' >&2; exit 1;
}
runner=node_modules/concurrently/dist/bin/index.js
[[ -f $runner ]] || { echo 'The process runner is missing. Run npm ci at the project root.' >&2; exit 1; }
export NODE_ENV=production
# Override local .env defaults for listeners, without modifying the configuration file.
export HOST=127.0.0.1 PORT=3001
node --env-file-if-exists=backend/.env --input-type=module <<'JS'
const { DATABASE_URL, SESSION_SECRET, APP_ORIGIN, COOKIE_SECURE, TRUST_PROXY, DEMO_MODE } = process.env;
if (!DATABASE_URL || !SESSION_SECRET || SESSION_SECRET.length < 32 || !APP_ORIGIN) {
  console.error('Backend configuration is incomplete. Run the Raspberry Pi setup or configure backend/.env first.');
  process.exit(1);
}
if (DEMO_MODE === 'true') {
  console.error('Production refuses DEMO_MODE=true. Configure backend/.env with DEMO_MODE=false.');
  process.exit(1);
}
if (COOKIE_SECURE !== 'true') {
  console.error('Production requires COOKIE_SECURE=true and HTTPS browser access. Configure backend/.env before starting.');
  process.exit(1);
}
let originUrl;
try {
  originUrl = new URL(APP_ORIGIN);
} catch {
  console.error('APP_ORIGIN must be a valid HTTPS origin.');
  process.exit(1);
}
if (originUrl.protocol !== 'https:') {
  console.error('Production requires an HTTPS APP_ORIGIN.');
  process.exit(1);
}
if (TRUST_PROXY !== 'true') {
  console.error('HTTPS through Cloudflare Tunnel requires TRUST_PROXY=true in backend/.env.');
  process.exit(1);
}
let dbUrl;
try {
  dbUrl = new URL(DATABASE_URL);
} catch {
  console.error('DATABASE_URL must be a valid PostgreSQL URL.');
  process.exit(1);
}
const dbUser = decodeURIComponent(dbUrl.username);
const dbPassword = decodeURIComponent(dbUrl.password);
if (dbUser === 'postgres') {
  console.error('Production must not connect to PostgreSQL as superuser postgres.');
  process.exit(1);
}
if (dbPassword === 'postgres@adminpostgres' || dbPassword === 'local-demo-database-only') {
  console.error('Production must not use public demo database credentials.');
  process.exit(1);
}
const hostname = dbUrl.hostname.replace(/^\[|\]$/g, '').toLowerCase();
const socketHost = dbUrl.searchParams.get('host') ?? '';
const isLoopback = hostname
  ? ['127.0.0.1', 'localhost', '::1'].includes(hostname)
  : socketHost.startsWith('/') || ['127.0.0.1', 'localhost', '::1'].includes(socketHost.toLowerCase());
if (!isLoopback) {
  const sslMode = dbUrl.searchParams.get('sslmode');
  if (!sslMode || !['require', 'verify-ca', 'verify-full'].includes(sslMode)) {
    console.error('Production remote PostgreSQL connections require sslmode=require, verify-ca, or verify-full.');
    process.exit(1);
  }
}
JS
echo 'Starting production: frontend http://127.0.0.1:3000, backend http://127.0.0.1:3001'
echo 'Keep PostgreSQL and Cloudflare Tunnel running. Press Ctrl+C to stop both application services.'
# exec lets the existing process runner receive terminal signals and reap both trees.
exec node "$runner" --kill-others --success all --kill-signal SIGTERM --kill-timeout 10000 \
  --names backend,frontend \
  'npm --prefix backend start' \
  'npm --prefix frontend start'
