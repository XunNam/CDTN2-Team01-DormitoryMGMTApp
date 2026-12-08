#!/usr/bin/env bash
set -Eeuo pipefail
trap 'echo "Build failed. Fix the error above before starting production." >&2' ERR
repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
cd -- "$repo"
command -v node >/dev/null && command -v npm >/dev/null || { echo 'Node.js 26 and npm >=11 are required.' >&2; exit 1; }
[[ -d backend/node_modules && -d frontend/node_modules ]] || {
  echo 'Dependencies are missing. Run the Ubuntu setup, or npm ci in backend and frontend first.' >&2; exit 1;
}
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
