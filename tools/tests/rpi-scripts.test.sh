#!/usr/bin/env bash
set -Eeuo pipefail
repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)
mkdir -p "$repo/.qa"
fixture=$(mktemp -d "$repo/.qa/rpi-scripts.XXXXXX")
trap 'rm -rf -- "$fixture"' EXIT

mkdir -p "$fixture/tools" "$fixture/bin" "$fixture/backend/node_modules" "$fixture/frontend/node_modules"
cp "$repo/tools/setup-postgres-rpi.sh" "$repo/tools/build-production-rpi.sh" "$repo/tools/start-production-rpi.sh" "$fixture/tools/"

export BUILD_LOG="$fixture/build.log"
cat > "$fixture/bin/uname" <<'SH'
#!/usr/bin/env bash
if [[ ${1:-} == -m ]]; then
  printf '%s\n' "${MOCK_ARCH:-aarch64}"
  exit 0
fi
exec /usr/bin/uname "$@"
SH
chmod +x "$fixture/bin/uname"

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

# 1. Help output on setup script
help_out=$(bash "$fixture/tools/setup-postgres-rpi.sh" --help)
[[ $help_out == *'--origin'* && $help_out == *'--allow-newer-versions'* ]]
echo 'PASS: setup-postgres-rpi.sh --help documents origin and version override flags'

# 2. Reject 32-bit ARM on all three RPi scripts
for s in setup-postgres-rpi.sh build-production-rpi.sh start-production-rpi.sh; do
  if MOCK_ARCH=armv7l bash "$fixture/tools/$s" > "$fixture/output" 2>&1; then
    echo "FAIL: $s accepted armv7l"; exit 1
  fi
  grep -q '64-bit (aarch64/arm64) is required' "$fixture/output"
done
echo 'PASS: all three RPi scripts reject 32-bit ARM (armv7l)'

# 3. Reject non-ARM64 (x86_64) on build/start RPi scripts and point to Ubuntu scripts
if MOCK_ARCH=x86_64 bash "$fixture/tools/build-production-rpi.sh" > "$fixture/output" 2>&1; then
  echo 'FAIL: build-production-rpi.sh accepted x86_64'; exit 1
fi
grep -q 'tools/build-production.sh' "$fixture/output"
if MOCK_ARCH=x86_64 bash "$fixture/tools/start-production-rpi.sh" > "$fixture/output" 2>&1; then
  echo 'FAIL: start-production-rpi.sh accepted x86_64'; exit 1
fi
grep -q 'tools/start-production.sh' "$fixture/output"
echo 'PASS: build and start RPi scripts reject x86_64 and reference Ubuntu scripts'

# 4. Build succeeds on aarch64 and runs backend before frontend
output=$(cd "$fixture/tools" && MOCK_ARCH=aarch64 bash build-production-rpi.sh)
expected=$'--prefix backend run build\n--prefix frontend run build'
[[ $(cat "$BUILD_LOG") == "$expected" && $output == *'start-production-rpi.sh'* ]]
echo 'PASS: RPi build finds repo from tools and builds backend before frontend'

# 5. Stale BUILD_ID rejected if frontend exits 0 without writing build artifacts
mkdir -p "$fixture/frontend/.next"
printf 'stale-build\n' > "$fixture/frontend/.next/BUILD_ID"
if MOCK_ARCH=aarch64 SKIP_FRONTEND=true bash "$fixture/tools/build-production-rpi.sh" > "$fixture/output" 2>&1; then
  echo 'FAIL: upgrade-only exit 0 was accepted as frontend build'; exit 1
fi
grep -q 'without a new production build' "$fixture/output"
[[ ! -e "$fixture/frontend/.next/BUILD_ID" ]]
echo 'PASS: RPi build rejects stale BUILD_ID when frontend build does not write artifacts'

# 6. Build rejects NEXT_PUBLIC_DEMO_MODE=true
cat > "$fixture/frontend/.env" <<'ENV'
NEXT_PUBLIC_DEMO_MODE=true
ENV
if MOCK_ARCH=aarch64 bash "$fixture/tools/build-production-rpi.sh" > "$fixture/output" 2>&1; then
  echo 'FAIL: NEXT_PUBLIC_DEMO_MODE=true accepted in RPi build'; exit 1
fi
grep -q 'NEXT_PUBLIC_DEMO_MODE=true' "$fixture/output"
rm -f "$fixture/frontend/.env"
echo 'PASS: RPi build rejects NEXT_PUBLIC_DEMO_MODE=true'

# 7. Start rejects missing builds and unsafe .env values
if MOCK_ARCH=aarch64 bash "$fixture/tools/start-production-rpi.sh" > "$fixture/output" 2>&1; then
  echo 'FAIL: missing production builds were accepted'; exit 1
fi
grep -q 'tools/build-production-rpi.sh' "$fixture/output"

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
console.log('RPI_RUNNER_OK');
JS

cat > "$fixture/backend/.env" <<'ENV'
DATABASE_URL=postgresql://dormflow_app:StrongTestPassword1234567890abcd@127.0.0.1:5432/dormflow_demo
SESSION_SECRET=test-only-secret-at-least-32-characters
APP_ORIGIN=https://dormflow.example.com
COOKIE_SECURE=false
TRUST_PROXY=true
DEMO_MODE=false
ENV
if MOCK_ARCH=aarch64 bash "$fixture/tools/start-production-rpi.sh" > "$fixture/output" 2>&1; then
  echo 'FAIL: COOKIE_SECURE=false accepted'; exit 1
fi
grep -q 'COOKIE_SECURE=true' "$fixture/output"

sed -i 's/COOKIE_SECURE=false/COOKIE_SECURE=true/' "$fixture/backend/.env"
sed -i 's/DEMO_MODE=false/DEMO_MODE=true/' "$fixture/backend/.env"
if MOCK_ARCH=aarch64 bash "$fixture/tools/start-production-rpi.sh" > "$fixture/output" 2>&1; then
  echo 'FAIL: DEMO_MODE=true accepted'; exit 1
fi
grep -q 'DEMO_MODE=true' "$fixture/output"

sed -i 's/DEMO_MODE=true/DEMO_MODE=false/' "$fixture/backend/.env"
sed -i 's/dormflow_app:StrongTestPassword1234567890abcd/postgres:StrongTestPassword1234567890abcd/' "$fixture/backend/.env"
if MOCK_ARCH=aarch64 bash "$fixture/tools/start-production-rpi.sh" > "$fixture/output" 2>&1; then
  echo 'FAIL: postgres superuser accepted'; exit 1
fi
grep -q 'superuser postgres' "$fixture/output"
echo 'PASS: RPi start rejects missing builds, COOKIE_SECURE=false, DEMO_MODE=true, and postgres superuser'

# 8. Start succeeds with valid HTTPS production .env
sed -i 's/postgres:StrongTestPassword1234567890abcd/dormflow_app:StrongTestPassword1234567890abcd/' "$fixture/backend/.env"
output=$(cd "$fixture/tools" && MOCK_ARCH=aarch64 bash start-production-rpi.sh --allow-newer-versions)
[[ $output == *RPI_RUNNER_OK* ]]
echo 'PASS: RPi start invokes supervised runner with valid HTTPS production config'

echo '8 RPi script test groups passed (architecture/npm/runner mocked). No real services or database changed.'
