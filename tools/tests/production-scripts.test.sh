#!/usr/bin/env bash
set -Eeuo pipefail
repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)
mkdir -p "$repo/.qa"
fixture=$(mktemp -d "$repo/.qa/production-scripts.XXXXXX")
# The fixture is created by this test, always under the repository's ignored .qa.
trap 'rm -rf -- "$fixture"' EXIT
mkdir -p "$fixture/tools" "$fixture/bin" "$fixture/backend/node_modules" "$fixture/frontend/node_modules"
cp "$repo/tools/build-production.sh" "$repo/tools/start-production.sh" "$fixture/tools/"
export BUILD_LOG="$fixture/build.log"
cat > "$fixture/bin/npm" <<'SH'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$BUILD_LOG"
if [[ ${FAIL_BACKEND:-false} == true && $2 == backend ]]; then exit 29; fi
if [[ $2 == backend ]]; then
  mkdir -p backend/dist/src
  printf 'test backend\n' > backend/dist/src/server.js
elif [[ ${SKIP_FRONTEND:-false} != true ]]; then
  mkdir -p frontend/.next
  printf 'test-build\n' > frontend/.next/BUILD_ID
  printf '{}\n' > frontend/.next/routes-manifest.json
fi
SH
chmod +x "$fixture/bin/npm"
export PATH="$fixture/bin:$PATH"

output=$(cd "$fixture/tools" && bash build-production.sh)
expected=$'--prefix backend run build\n--prefix frontend run build'
[[ $(cat "$BUILD_LOG") == "$expected" && $output == *'Build complete.'* ]]
echo 'PASS: build finds repo from tools and builds backend before frontend'

: > "$BUILD_LOG"
if FAIL_BACKEND=true bash "$fixture/tools/build-production.sh" > "$fixture/output" 2>&1; then
  echo 'FAIL: failed backend build was accepted'; exit 1
fi
[[ $(cat "$BUILD_LOG") == '--prefix backend run build' ]]
echo 'PASS: backend failure stops the build before frontend'

mkdir -p "$fixture/frontend/.next"
printf 'stale-build\n' > "$fixture/frontend/.next/BUILD_ID"
if SKIP_FRONTEND=true bash "$fixture/tools/build-production.sh" > "$fixture/output" 2>&1; then
  echo 'FAIL: upgrade-only command was accepted as a successful frontend build'; exit 1
fi
grep -q 'without a new production build' "$fixture/output"
[[ ! -e "$fixture/frontend/.next/BUILD_ID" ]]
echo 'PASS: exit 0 without building is rejected even when an old BUILD_ID existed'

if bash "$fixture/tools/start-production.sh" > "$fixture/output" 2>&1; then
  echo 'FAIL: missing production builds were accepted'; exit 1
fi
grep -q 'Production builds are missing' "$fixture/output"
mkdir -p "$fixture/backend/dist/src" "$fixture/frontend/.next" "$fixture/node_modules/concurrently/dist/bin"
touch "$fixture/backend/dist/src/server.js" "$fixture/frontend/.next/BUILD_ID"
cat > "$fixture/node_modules/concurrently/dist/bin/index.js" <<'JS'
const assert = require('node:assert/strict');
assert.equal(process.env.NODE_ENV, 'production');
assert.equal(process.env.HOST, '127.0.0.1');
assert.equal(process.env.PORT, '3001');
const args = process.argv.slice(2);
assert.ok(args.includes('--kill-others'));
assert.ok(args.includes('npm --prefix backend start'));
assert.ok(args.includes('npm --prefix frontend start'));
console.log('RUNNER_OK');
JS
echo 'PASS: missing builds fail before any service starts'

cat > "$fixture/backend/.env" <<'ENV'
DATABASE_URL=postgresql://dormflow_app:StrongTestPassword1234567890abcd@127.0.0.1:5432/dormflow_demo
SESSION_SECRET=test-only-secret-at-least-32-characters
APP_ORIGIN=https://viettel-idc.buitheanh.dev
COOKIE_SECURE=false
TRUST_PROXY=true
DEMO_MODE=false
ENV
if bash "$fixture/tools/start-production.sh" > "$fixture/output" 2>&1; then
  echo 'FAIL: insecure production cookies accepted'; exit 1
fi
grep -q 'Production requires COOKIE_SECURE=true' "$fixture/output"
echo 'PASS: unsafe production cookie configuration is rejected'

sed -i 's/COOKIE_SECURE=false/COOKIE_SECURE=true/' "$fixture/backend/.env"
output=$(cd "$fixture/tools" && bash start-production.sh --allow-newer-versions)
[[ $output == *RUNNER_OK* ]]
echo 'PASS: production environment and both start commands reach the supervised runner'

cat > "$fixture/frontend/.env" <<'ENV'
NEXT_PUBLIC_DEMO_MODE=true
ENV
if bash "$fixture/tools/build-production.sh" > "$fixture/output" 2>&1; then
  echo 'FAIL: NEXT_PUBLIC_DEMO_MODE=true accepted in production build'; exit 1
fi
grep -q 'NEXT_PUBLIC_DEMO_MODE=true' "$fixture/output"
echo 'PASS: production build rejects NEXT_PUBLIC_DEMO_MODE=true'
rm -f "$fixture/frontend/.env"

sed -i 's/DEMO_MODE=false/DEMO_MODE=true/' "$fixture/backend/.env"
if bash "$fixture/tools/start-production.sh" > "$fixture/output" 2>&1; then
  echo 'FAIL: DEMO_MODE=true accepted in production start'; exit 1
fi
grep -q 'Production refuses DEMO_MODE=true' "$fixture/output"
echo 'PASS: production start rejects DEMO_MODE=true'

sed -i 's/DEMO_MODE=true/DEMO_MODE=false/' "$fixture/backend/.env"
sed -i 's/dormflow_app:StrongTestPassword1234567890abcd/postgres:StrongTestPassword1234567890abcd/' "$fixture/backend/.env"
if bash "$fixture/tools/start-production.sh" > "$fixture/output" 2>&1; then
  echo 'FAIL: postgres superuser accepted in production start'; exit 1
fi
grep -q 'superuser postgres' "$fixture/output"
echo 'PASS: production start rejects postgres superuser'

echo '9 tests passed. Build and runner commands were mocked. No real services or database were changed.'
