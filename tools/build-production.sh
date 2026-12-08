#!/usr/bin/env bash
set -Eeuo pipefail
trap 'echo "Build failed. Fix the error above before starting production." >&2' ERR
repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
cd -- "$repo"
command -v node >/dev/null && command -v npm >/dev/null || { echo 'Node.js 26 and npm >=11 are required.' >&2; exit 1; }
[[ -d backend/node_modules && -d frontend/node_modules ]] || {
  echo 'Dependencies are missing. Run the Ubuntu setup, or npm ci in backend and frontend first.' >&2; exit 1;
}
echo '[build] Backend'
npm --prefix backend run build
echo '[build] Frontend'
NODE_ENV=production npm --prefix frontend run build
echo 'Build complete. Start both services with: bash tools/start-production.sh'
