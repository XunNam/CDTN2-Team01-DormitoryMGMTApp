#!/usr/bin/env bash
# DormFlow local/tunnel demo. Run as the clone owner, never sudo the whole script.
set -Eeuo pipefail
export LC_ALL=C
umask 077
trap 'echo "Setup failed at line $LINENO. No database reset was performed." >&2' ERR

die() { echo "$*" >&2; exit 1; }
script=$(readlink -f -- "${BASH_SOURCE[0]}")
repo=$(dirname -- "$(dirname -- "$script")")
database=dormflow_demo

provision_postgres() {
  [[ $EUID == 0 ]] || die 'Internal PostgreSQL provisioning requires root.'
  local major='' cluster='' port='' status='' latest='' hba='' selected=''
  if command -v pg_lsclusters >/dev/null; then
    selected=$(pg_lsclusters --no-header | awk '$1 ~ /^[0-9]+$/ && $1 >= 18 {print $1, $2, $3, $4}' | sort -k1,1nr -k2,2 | head -n1)
  fi
  if [[ -z $selected ]]; then
    # PGDG provides current stable majors, unlike Ubuntu's default metapackage.
    export DEBIAN_FRONTEND=noninteractive
    apt-get update >&2
    apt-get install -y ca-certificates curl postgresql-common >&2
    install -d /usr/share/postgresql-common/pgdg
    curl --fail --silent --show-error --location --proto '=https' --tlsv1.2 \
      https://www.postgresql.org/media/keys/ACCC4CF8.asc \
      -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc
    printf 'deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt %s-pgdg main\n' "$VERSION_CODENAME" \
      > /etc/apt/sources.list.d/dormflow-pgdg.list
    apt-get update >&2
    local candidate version
    while read -r candidate; do
      version=$(apt-cache policy "postgresql-$candidate" | awk '/Candidate:/ {print $2}')
      # Development packages can share the same numeric major package name.
      if [[ -n $version && $version != '(none)' && ! $version =~ (alpha|beta|rc|devel) ]]; then
        latest=$candidate
        break
      fi
    done < <(apt-cache pkgnames | sed -nE 's/^postgresql-([0-9]+)$/\1/p' | sort -nru)
    [[ $latest =~ ^[0-9]+$ && $latest -ge 18 ]] || die 'No stable PostgreSQL >=18 package available for this Ubuntu release.'
    apt-get install -y "postgresql-$latest" "postgresql-client-$latest" >&2
    selected=$(pg_lsclusters --no-header | awk -v v="$latest" '$1 == v {print $1, $2, $3, $4}' | sort -k2,2 | head -n1)
    if [[ -z $selected ]]; then
      pg_createcluster "$latest" main --start >&2
      selected=$(pg_lsclusters --no-header | awk -v v="$latest" '$1 == v && $2 == "main" {print $1, $2, $3, $4}')
    fi
  fi
  read -r major cluster port status <<< "$selected"
  [[ $major =~ ^[0-9]+$ && $major -ge 18 && $port =~ ^[0-9]+$ ]] || die 'Could not select an Ubuntu PostgreSQL cluster.'
  echo "Using PostgreSQL $major cluster $cluster, port $port. Older clusters are left intact." >&2
  systemctl enable postgresql >&2
  if [[ $status != online ]]; then pg_ctlcluster "$major" "$cluster" start >&2; fi
  # Socket/peer login as the OS postgres user, independent of its current password.
  local psql_bin="/usr/lib/postgresql/$major/bin/psql"
  local -a admin=(runuser -u postgres -- "$psql_bin" -X -h /var/run/postgresql -p "$port" -d postgres -v ON_ERROR_STOP=1)
  "${admin[@]}" >&2 <<'SQL'
SET password_encryption = 'scram-sha-256';
ALTER ROLE postgres WITH LOGIN PASSWORD 'postgres@adminpostgres';
SELECT 'CREATE DATABASE dormflow_demo OWNER postgres'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname='dormflow_demo')\gexec
SQL
  hba=$("${admin[@]}" -Atc 'SHOW hba_file')
  # Only this database/user/loopback path. Never add trust or public access rules.
  if ! grep -qxF '# DormFlow local demo authentication' "$hba"; then
    cp -p -- "$hba" "$hba.dormflow-before"
    local temporary
    temporary=$(mktemp "${hba}.dormflow.XXXXXX")
    {
      printf '%s\n' '# DormFlow local demo authentication' \
        'host dormflow_demo postgres 127.0.0.1/32 scram-sha-256'
      cat -- "$hba"
    } > "$temporary"
    chown --reference="$hba" "$temporary"
    chmod --reference="$hba" "$temporary"
    mv -- "$temporary" "$hba"
  fi
  "${admin[@]}" -c 'SELECT pg_reload_conf()' >&2
  printf '%s\n' "$port"
}

[[ -r /etc/os-release ]] || die 'Ubuntu Server is required.'
source /etc/os-release
[[ $ID == ubuntu && -n ${VERSION_CODENAME:-} ]] || die 'This installer supports Ubuntu only.'
if [[ ${1:-} == --provision-postgres ]]; then
  [[ $# == 1 ]] || die 'Invalid internal arguments.'
  provision_postgres
  exit
fi
if [[ ${1:-} == --help ]]; then
  echo 'Usage: bash tools/setup-postgres-ubuntu.sh [--origin https://viettel-idc.buitheanh.dev]'
  echo 'Default origin: http://localhost:3000. Listeners: 127.0.0.1:3000/3001. HTTPS requires a running tunnel.'
  echo 'Requires Node 26, npm >=11, sudo and network. Does not create or start a Cloudflare Tunnel.'
  exit
fi
[[ $EUID != 0 ]] || die 'Run as the clone owner without sudo. The script requests sudo for PostgreSQL only.'
origin=http://localhost:3000
if [[ $# != 0 ]]; then
  [[ $# == 2 && $1 == --origin ]] || die 'Use --help for usage.'
  origin=$2
fi
cd -- "$repo"
command -v node >/dev/null && command -v npm >/dev/null || die 'Install Node.js 26 and npm >=11 first.'
[[ $(node -p 'process.versions.node.split(".")[0]') == 26 ]] || die 'The project requires Node.js 26.'
npm_version=$(npm --version)
[[ $npm_version =~ ^([0-9]+)\.[0-9]+\.[0-9]+$ ]] && (( BASH_REMATCH[1] >= 11 )) || die 'The project requires npm >=11.'
command -v sudo >/dev/null || die 'sudo is required.'
# Validate origin/config ownership before package installs or database changes.
node backend/tools/setup-ubuntu-demo.mjs --preflight "$origin"
sudo -v
mkdir -p .qa
exec 9>.qa/ubuntu-demo-setup.lock
flock -n 9 || die 'Another setup is running for this clone.'
for dir in . backend frontend; do
  (cd -- "$dir" && npm ci --no-audit --no-fund)
done
port=$(sudo bash "$script" --provision-postgres)
[[ $port =~ ^[0-9]+$ ]] || die 'PostgreSQL provisioning returned an invalid port.'
node backend/tools/setup-ubuntu-demo.mjs "$origin" "$port"
npm --prefix backend run db:check
printf '\nSetup complete. Run: npm run dev\nOpen: %s/login\nAccounts: demo-output/accounts.csv\n' "$origin"
