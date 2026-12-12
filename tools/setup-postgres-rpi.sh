#!/usr/bin/env bash
# DormFlow Raspberry Pi OS (64-bit) setup. Run as the clone owner, never sudo the whole script.
set -Eeuo pipefail
export LC_ALL=C
umask 077
trap 'echo "Setup failed at line $LINENO. No database reset was performed." >&2' ERR

die() { echo "$*" >&2; exit 1; }
script=$(readlink -f -- "${BASH_SOURCE[0]}")
repo=$(dirname -- "$(dirname -- "$script")")

check_rpi_arch() {
  local arch
  arch=$(uname -m)
  case "$arch" in
    aarch64|arm64) ;;
    armv7l|armv6l|armhf|arm*)
      die 'Raspberry Pi OS 64-bit (aarch64/arm64) is required. 32-bit ARM (armv7l/armhf) is not supported by Node.js 26, Next.js 16 SWC, or PostgreSQL 18 PGDG.' ;;
    *)
      die "Detected architecture $arch. This script is for 64-bit Raspberry Pi (aarch64). For x86_64 Ubuntu Server, use tools/setup-postgres-ubuntu.sh." ;;
  esac
}

check_rpi_meminfo() {
  if [[ -r /proc/meminfo ]]; then
    local mem_kb swap_kb total_mb
    mem_kb=$(awk '/^MemTotal:/ {print $2}' /proc/meminfo)
    swap_kb=$(awk '/^SwapTotal:/ {print $2}' /proc/meminfo)
    if [[ $mem_kb =~ ^[0-9]+$ && $swap_kb =~ ^[0-9]+$ ]]; then
      total_mb=$(( (mem_kb + swap_kb) / 1024 ))
      if (( total_mb > 0 && total_mb < 2048 )); then
        echo "WARNING: Detected ${total_mb} MiB combined RAM+Swap. At least 2048 MiB (2 GB) combined RAM+Swap is recommended before building Next.js on Raspberry Pi." >&2
      fi
    fi
  fi
}

provision_postgres() {
  [[ $EUID == 0 ]] || die 'Internal PostgreSQL provisioning requires root.'
  local allow_newer=${1:-false}
  local app_password=''
  IFS= read -r app_password || true
  [[ $app_password =~ ^[A-Za-z0-9_-]{32,128}$ ]] || die 'Invalid application DB password.'

  local major='' cluster='' port='' status='' hba='' selected='' newer_pg=''
  if command -v pg_lsclusters >/dev/null; then
    if [[ $allow_newer == true ]]; then
      selected=$(pg_lsclusters --no-header | awk '$1 ~ /^[0-9]+$/ && $1 >= 18 {print $1, $2, $3, $4}' | sort -k1,1nr -k2,2 | head -n1)
    else
      selected=$(pg_lsclusters --no-header | awk '$1 ~ /^[0-9]+$/ && $1 == 18 {print $1, $2, $3, $4}' | sort -k2,2 | head -n1)
      if [[ -z $selected ]]; then
        newer_pg=$(pg_lsclusters --no-header | awk '$1 ~ /^[0-9]+$/ && $1 > 18 {print $1}' | sort -nr | head -n1)
        if [[ -n $newer_pg ]]; then
          die "Detected PostgreSQL $newer_pg, but this project locks PostgreSQL 18. Pass --allow-newer-versions to bypass this check at your own risk (incompatibilities may occur)."
        fi
      fi
    fi
  fi

  if [[ -z $selected ]]; then
    # PGDG provides PostgreSQL 18 when Raspberry Pi OS / Debian base repository has an older major or none.
    export DEBIAN_FRONTEND=noninteractive
    apt-get update >&2
    apt-get install -y ca-certificates curl postgresql-common >&2
    install -d /usr/share/postgresql-common/pgdg
    local expected_sha='0144068502a1eddd2a0280ede10ef607d1ec592ce819940991203941564e8e76'
    local tmp_key actual_sha dpkg_arch
    tmp_key=$(mktemp)
    curl --fail --silent --show-error --location --proto '=https' --tlsv1.2 \
      https://www.postgresql.org/media/keys/ACCC4CF8.asc \
      -o "$tmp_key"
    actual_sha=$(sha256sum "$tmp_key" | awk '{print $1}')
    if [[ $actual_sha != "$expected_sha" ]]; then
      rm -f -- "$tmp_key"
      die 'PostgreSQL APT signing key checksum mismatch. Aborting.'
    fi
    install -m 0644 -- "$tmp_key" /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc
    rm -f -- "$tmp_key"
    dpkg_arch=$(dpkg --print-architecture)
    [[ $dpkg_arch == arm64 ]] || die "Expected Debian arm64 architecture for PGDG repository (found $dpkg_arch)."
    printf 'deb [arch=%s signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt %s-pgdg main\n' "$dpkg_arch" "$VERSION_CODENAME" \
      > /etc/apt/sources.list.d/dormflow-pgdg.list
    apt-get update >&2
    local target_major='' candidate='' version=''
    if [[ $allow_newer == true ]]; then
      while read -r candidate; do
        version=$(apt-cache policy "postgresql-$candidate" | awk '/Candidate:/ {print $2}')
        if [[ -n $version && $version != '(none)' && ! $version =~ (alpha|beta|rc|devel) ]]; then
          target_major=$candidate
          break
        fi
      done < <(apt-cache pkgnames | sed -nE 's/^postgresql-([0-9]+)$/\1/p' | sort -nru)
    else
      version=$(apt-cache policy postgresql-18 | awk '/Candidate:/ {print $2}')
      if [[ -n $version && $version != '(none)' && ! $version =~ (alpha|beta|rc|devel) ]]; then
        target_major=18
      fi
    fi
    [[ $target_major =~ ^[0-9]+$ && $target_major -ge 18 ]] || die "No matching stable PostgreSQL 18 arm64 package available for ${ID} ${VERSION_CODENAME}."
    apt-get install -y "postgresql-$target_major" "postgresql-client-$target_major" >&2
    selected=$(pg_lsclusters --no-header | awk -v v="$target_major" '$1 == v {print $1, $2, $3, $4}' | sort -k2,2 | head -n1)
    if [[ -z $selected ]]; then
      pg_createcluster "$target_major" main --start >&2
      selected=$(pg_lsclusters --no-header | awk -v v="$target_major" '$1 == v && $2 == "main" {print $1, $2, $3, $4}')
    fi
  fi

  read -r major cluster port status <<< "$selected"
  [[ $major =~ ^[0-9]+$ && $major -ge 18 && $port =~ ^[0-9]+$ ]] || die 'Could not select a PostgreSQL cluster.'
  if (( major > 18 )); then
    [[ $allow_newer == true ]] || die "PostgreSQL $major exceeds locked PostgreSQL 18."
    echo "WARNING: Using PostgreSQL $major instead of locked PostgreSQL 18 (--allow-newer-versions). Schema or runtime incompatibilities may occur." >&2
  fi
  echo "Using PostgreSQL $major cluster $cluster, port $port. Older clusters are left intact." >&2
  systemctl enable postgresql >&2
  if [[ $status != online ]]; then pg_ctlcluster "$major" "$cluster" start >&2; fi

  # Socket/peer login as OS postgres user; never alter the postgres superuser password.
  local psql_bin="/usr/lib/postgresql/$major/bin/psql"
  local -a admin=(runuser -u postgres -- "$psql_bin" -X -h /var/run/postgresql -p "$port" -d postgres -v ON_ERROR_STOP=1)
  {
    printf "SET password_encryption = 'scram-sha-256';\n"
    printf "SELECT 'CREATE ROLE dormflow_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'dormflow_owner')\\\\gexec\n"
    printf 'DO $$ BEGIN\n'
    printf "  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'dormflow_app') THEN\n"
    printf "    CREATE ROLE dormflow_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD '%s';\n" "$app_password"
    printf '  ELSE\n'
    printf "    ALTER ROLE dormflow_app WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD '%s';\n" "$app_password"
    printf '  END IF;\n'
    printf 'END $$;\n'
    printf "SELECT 'CREATE DATABASE dormflow_demo OWNER dormflow_owner' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'dormflow_demo')\\\\gexec\n"
  } | "${admin[@]}" >&2

  local -a admin_db=(runuser -u postgres -- "$psql_bin" -X -h /var/run/postgresql -p "$port" -d dormflow_demo -v ON_ERROR_STOP=1)
  local obj_count
  obj_count=$("${admin_db[@]}" -Atc "SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind IN ('r','v','m','S','f','p')")
  if [[ $obj_count == 0 ]]; then
    {
      printf 'REVOKE CREATE ON SCHEMA public FROM PUBLIC;\n'
      printf 'GRANT USAGE, CREATE ON SCHEMA public TO dormflow_owner;\n'
      printf 'SET ROLE dormflow_owner;\n'
      cat -- "$repo/SQL/schema.sql"
    } | "${admin_db[@]}" >&2
  fi

  "${admin_db[@]}" >&2 <<'SQL'
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT CONNECT ON DATABASE dormflow_demo TO dormflow_app;
GRANT USAGE ON SCHEMA public TO dormflow_app;
GRANT SELECT, INSERT, UPDATE ON TABLE
  public.student_profiles, public.student_accounts, public.staff_accounts,
  public.buildings, public.rooms, public.registration_period,
  public.applications, public.residence_records, public.room_fee_receipts
  TO dormflow_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.sessions TO dormflow_app;
GRANT SELECT ON public.room_availability TO dormflow_app;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO dormflow_app;
SQL

  local ssl_enabled hba_type
  ssl_enabled=$("${admin_db[@]}" -Atc 'SHOW ssl')
  hba_type='host'
  if [[ $ssl_enabled == on ]]; then
    hba_type='hostssl'
  else
    echo 'WARNING: PostgreSQL SSL is off; using loopback host rule without TLS.' >&2
  fi

  hba=$("${admin[@]}" -Atc 'SHOW hba_file')
  if [[ ! -e "$hba.dormflow-before" ]]; then
    cp -p -- "$hba" "$hba.dormflow-before"
  fi
  local temporary
  temporary=$(mktemp "${hba}.dormflow.XXXXXX")
  {
    printf '%s\n' '# DormFlow app authentication' \
      "${hba_type} dormflow_demo dormflow_app 127.0.0.1/32 scram-sha-256"
    awk '
      $0 == "# DormFlow local demo authentication" { skip=1; next }
      $0 == "# DormFlow app authentication" { skip=1; next }
      skip && ($0 ~ /^host[[:space:]]+dormflow_demo[[:space:]]+postgres[[:space:]]/ || $0 ~ /^host(ssl)?[[:space:]]+dormflow_demo[[:space:]]+dormflow_app[[:space:]]/) { skip=0; next }
      { skip=0; print }
    ' "$hba"
  } > "$temporary"
  chown --reference="$hba" "$temporary"
  chmod --reference="$hba" "$temporary"
  mv -- "$temporary" "$hba"

  "${admin[@]}" -c 'SELECT pg_reload_conf()' >&2
  printf '%s %s\n' "$port" "$ssl_enabled"
}

origin=http://localhost:3000
origin_set=false
allow_newer=false
if [[ ${DORMFLOW_ALLOW_NEWER_VERSIONS:-false} == true ]]; then
  allow_newer=true
fi

if [[ ${1:-} == --provision-postgres ]]; then
  check_rpi_arch
  [[ -r /etc/os-release ]] || die '64-bit Raspberry Pi OS (Debian) or Ubuntu for Raspberry Pi is required.'
  source /etc/os-release
  if [[ ( ${ID:-} != debian && ${ID:-} != raspbian && ${ID:-} != ubuntu && " ${ID_LIKE:-} " != *" debian "* ) || -z ${VERSION_CODENAME:-} ]]; then
    die 'This installer supports 64-bit Raspberry Pi OS (Debian) or Ubuntu for Raspberry Pi.'
  fi
  [[ $# -le 2 ]] || die 'Invalid internal arguments.'
  provision_postgres "${2:-false}"
  exit
fi

while [[ $# -gt 0 ]]; do
  case "$1" in
    --help|-h)
      echo 'Usage: bash tools/setup-postgres-rpi.sh [--origin https://your-domain] [--allow-newer-versions]'
      echo 'Supports 64-bit Raspberry Pi OS (aarch64). Default origin: http://localhost:3000.'
      echo 'Locks Node.js 26 and PostgreSQL 18 by default. Pass --allow-newer-versions to allow newer versions (warnings apply).'
      exit 0 ;;
    --origin)
      [[ $origin_set == false && $# -ge 2 ]] || die 'Use --help for usage.'
      origin=$2
      origin_set=true
      shift 2 ;;
    --allow-newer-versions)
      allow_newer=true
      shift ;;
    *)
      die 'Use --help for usage.' ;;
  esac
done

check_rpi_arch
[[ -r /etc/os-release ]] || die '64-bit Raspberry Pi OS (Debian) or Ubuntu for Raspberry Pi is required.'
source /etc/os-release
if [[ ( ${ID:-} != debian && ${ID:-} != raspbian && ${ID:-} != ubuntu && " ${ID_LIKE:-} " != *" debian "* ) || -z ${VERSION_CODENAME:-} ]]; then
  die 'This installer supports 64-bit Raspberry Pi OS (Debian) or Ubuntu for Raspberry Pi.'
fi

[[ $EUID != 0 ]] || die 'Run as the clone owner without sudo. The script requests sudo for PostgreSQL only.'
cd -- "$repo"
check_rpi_meminfo
command -v node >/dev/null && command -v npm >/dev/null || die 'Install Node.js 26 (linux-arm64) and npm >=11 first.'
node_major=$(node -p 'process.versions.node.split(".")[0]')
[[ $node_major =~ ^[0-9]+$ ]] || die 'Could not detect Node.js major version.'
if (( node_major < 26 )); then
  die 'The project requires Node.js 26.'
elif (( node_major > 26 )); then
  if [[ $allow_newer != true ]]; then
    die "The project locks Node.js 26 (found v$node_major). Pass --allow-newer-versions to bypass this check at your own risk."
  fi
  echo "WARNING: Using Node.js v$node_major instead of locked Node.js 26 (--allow-newer-versions). Build or runtime incompatibilities may occur." >&2
fi
npm_version=$(npm --version)
[[ $npm_version =~ ^([0-9]+)\.[0-9]+\.[0-9]+$ ]] && (( BASH_REMATCH[1] >= 11 )) || die 'The project requires npm >=11.'
command -v sudo >/dev/null || die 'sudo is required.'
command -v flock >/dev/null || die 'flock (util-linux) is required.'

# Validate origin/config ownership before package installs or database changes.
node backend/tools/setup-ubuntu-demo.mjs --preflight "$origin"
sudo -v
mkdir -p .qa
exec 9>.qa/ubuntu-demo-setup.lock
flock -n 9 || die 'Another setup is running for this clone.'

for dir in . backend frontend; do
  (cd -- "$dir" && npm ci --no-audit --no-fund)
done

app_password=$(node backend/tools/setup-ubuntu-demo.mjs --read-db-password || true)
if [[ -z $app_password ]]; then
  app_password=$(node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("base64url"))')
fi

provision_out=$(sudo bash "$script" --provision-postgres "$allow_newer" <<< "$app_password")
read -r port ssl_enabled <<< "$provision_out"
[[ $port =~ ^[0-9]+$ && ($ssl_enabled == on || $ssl_enabled == off) ]] || die 'PostgreSQL provisioning returned invalid metadata.'

DORMFLOW_DB_PASSWORD="$app_password" node backend/tools/setup-ubuntu-demo.mjs "$origin" "$port" "$ssl_enabled" "$allow_newer"
npm --prefix backend run db:check
printf '\nRaspberry Pi setup complete.\nDevelopment: npm run dev\nProduction: bash tools/build-production-rpi.sh && bash tools/start-production-rpi.sh\nOpen: %s/login\nAccounts: demo-output/accounts.csv\n' "$origin"
