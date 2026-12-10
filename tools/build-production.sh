#!/usr/bin/env bash
set -Eeuo pipefail
trap 'echo "Build failed. Fix the error above before starting production." >&2' ERR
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
      echo 'Usage: bash tools/build-production.sh [--allow-newer-versions]'
      echo 'Locks Node.js 26 by default. Pass --allow-newer-versions to allow Node.js > 26 (warnings apply).'
      exit 0 ;;
    *) echo "Unknown option: $arg" >&2; exit 1 ;;
  esac
done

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
  echo "WARNING: Building with Node.js v$node_major instead of locked Node.js 26 (--allow-newer-versions). Build or runtime incompatibilities may occur." >&2
fi

[[ -d backend/node_modules && -d frontend/node_modules ]] || {
  echo 'Dependencies are missing. Run the Ubuntu setup, or npm ci in backend and frontend first.' >&2; exit 1
}

node --env-file-if-exists=frontend/.env --input-type=module <<'JS'
if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
  console.error('Production build refuses NEXT_PUBLIC_DEMO_MODE=true. Configure frontend/.env with NEXT_PUBLIC_DEMO_MODE=false.');
  process.exit(1);
}
JS

# Invalidate old success markers first. An upgrade launcher can exit 0 without
# compiling anything; an old BUILD_ID must never make that look like a new build.
node --input-type=module <<'JS'
import fs from 'node:fs';
import path from 'node:path';
const root = fs.realpathSync(process.cwd());
for (const target of ['backend/dist/src/server.js', 'frontend/.next/BUILD_ID']) {
  const parent = path.dirname(target);
  if (fs.existsSync(parent)) {
    const relative = path.relative(root, fs.realpathSync(parent));
    if (relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Build output points outside this checkout.');
  }
  fs.rmSync(target, { force: true });
}
JS
echo '[build] Backend'
npm --prefix backend run build
[[ -s backend/dist/src/server.js ]] || { echo 'Backend command returned without producing server.js.' >&2; exit 1; }
echo '[build] Frontend'
NODE_ENV=production npm --prefix frontend run build
[[ -s frontend/.next/BUILD_ID && -f frontend/.next/routes-manifest.json ]] || {
  echo 'Frontend command returned without a new production build. Resolve any upgrade message and run build again.' >&2; exit 1;
}
echo 'Build complete. Start both services with: bash tools/start-production.sh'
