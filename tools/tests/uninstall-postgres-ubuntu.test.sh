#!/usr/bin/env bash
# Behavioral guard tests only. Never invoke the real uninstall main on this host.
set -Eeuo pipefail
repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)
source "$repo/tools/uninstall-postgres-ubuntu.sh"
count=0
passed() { count=$((count + 1)); echo "PASS: $*"; }

main --help >/dev/null
passed 'help does not require Ubuntu or root'
if (main --yes) >/dev/null 2>&1; then echo 'FAIL: --yes bypassed purge mode'; exit 1; fi
if (main --dry-run --purge-data) >/dev/null 2>&1; then echo 'FAIL: conflicting modes accepted'; exit 1; fi
if (main --unknown) >/dev/null 2>&1; then echo 'FAIL: unknown mode accepted'; exit 1; fi
passed 'invalid and ambiguous flags are refused before inventory or mutation'

managed_data_path /var/lib/postgresql/18/main
for path in / /var/lib/postgresql /var/lib/postgresql-other/18/main /srv/postgres /var/lib/postgresql/18/../../etc /var/lib/postgresql/18/..; do
  if managed_data_path "$path"; then echo "FAIL: unsafe path accepted: $path"; exit 1; fi
done
passed 'data path boundary rejects roots, external paths and traversal'

(
  dpkg-query() { printf '%s\n' 'postgresql ii' 'postgresql-18:amd64 ii' 'postgresql-client-common rc' 'postgresql-17 un' 'postgresql-16 pn' 'libpq5:amd64 ii' 'my-postgresql-app ii'; }
  expected=$'postgresql\npostgresql-18:amd64\npostgresql-client-common'
  [[ $(postgres_packages) == "$expected" ]]
)
passed 'package inventory includes all PG versions and residual config, excludes shared libs and other apps'

(
  require_ubuntu() { :; }
  postgres_packages() { printf '%s\n' postgresql-18 postgresql-client-18; }
  pg_lsclusters() { echo '18 main 5432 online postgres /var/lib/postgresql/18/main /var/log/postgresql/postgresql-18-main.log'; }
  apt-get() { [[ $1 == --simulate ]] || { echo 'FAIL: mutation invoked'; exit 99; }; echo 'SIMULATED'; }
  pg_dropcluster() { echo 'FAIL: cluster deletion invoked'; exit 99; }
  systemctl() { echo 'FAIL: service mutation invoked'; exit 99; }
  rm() { echo 'FAIL: filesystem deletion invoked'; exit 99; }
  result=$(main --dry-run)
  [[ $result == *SIMULATED* && $result == *'Preview only.'* && $result != *FAIL* ]]
  result=$(main)
  [[ $result == *'Preview only.'* && $result != *FAIL* ]]
)
passed 'explicit and default preview never stop services, purge packages or delete files'

(
  pg_conftool() { echo /srv/external-postgres; }
  realpath() { echo "${@: -1}"; }
  if check_cluster_paths 18 main >/dev/null 2>&1; then echo 'FAIL: external data directory accepted'; exit 1; fi
)
passed 'external cluster directory is refused before removal'

(
  pg_conftool() { echo "$repo/tools"; }
  realpath() { if [[ ${@: -1} == "$repo/tools" ]]; then echo /var/lib/postgresql/18/main; else echo /srv/external-tablespace; fi; }
  find() { echo /var/lib/postgresql/18/main/pg_tblspc/12345; }
  if check_cluster_paths 18 main >/dev/null 2>&1; then echo 'FAIL: external tablespace accepted'; exit 1; fi
)
passed 'external tablespace or WAL link is refused'

(
  findmnt() { echo /; }
  realpath() { if [[ ${@: -1} == /var/lib/postgresql ]]; then echo /srv/external; else echo "${@: -1}"; fi; }
  if check_removal_roots >/dev/null 2>&1; then echo 'FAIL: redirected removal root accepted'; exit 1; fi
)
passed 'redirected deletion root is refused'
echo "$count guard tests passed. No real PostgreSQL or package manager was modified."
