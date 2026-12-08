#!/usr/bin/env bash
# Standalone Ubuntu/APT PostgreSQL removal. No npm or project files required.
set -Eeuo pipefail
export LC_ALL=C
umask 077

die() { echo "ERROR: $*" >&2; return 1; }
require_ubuntu() {
  [[ -r /etc/os-release ]] || { die 'Ubuntu is required.'; return 1; }
  local ID
  source /etc/os-release
  [[ $ID == ubuntu ]] || { die 'This script supports Ubuntu/APT installations only.'; return 1; }
}
postgres_packages() {
  # Includes installed, partially installed and residual-config packages.
  dpkg-query -W -f='${binary:Package} ${db:Status-Abbrev}\n' |
    awk '$1 ~ /^postgresql(:|$|-)/ && $2 !~ /^.n/ {print $1}'
}
managed_data_path() {
  [[ $1 == /var/lib/postgresql/* && $1 != *'/../'* && $1 != */.. ]]
}
check_cluster_paths() {
  local major=$1 name=$2 data resolved link log links
  data=$(pg_conftool --short "$major" "$name" show data_directory)
  # pg_conftool emits the raw value for a single parameter.
  [[ -n $data && $data == /* ]] || { die "Cannot resolve data_directory for $major/$name."; return 1; }
  resolved=$(realpath -m -- "$data")
  managed_data_path "$resolved" || { die "Custom data directory: $data. Remove this cluster manually after backup."; return 1; }
  if [[ -d $data ]]; then
    # pg_dropcluster also removes WAL and tablespace targets. Refuse external links.
    links=$(find "$data" -type l -print)
    while IFS= read -r link; do
      [[ -n $link ]] || continue
      resolved=$(realpath -m -- "$link")
      managed_data_path "$resolved" || { die "External link in cluster: $link -> $resolved. Manual review required."; return 1; }
    done <<< "$links"
  fi
  log=$(pg_conftool --short "$major" "$name" show log_directory 2>/dev/null || true)
  if [[ $log == /* ]]; then
    resolved=$(realpath -m -- "$log")
    [[ $resolved == /var/log/postgresql || $resolved == /var/log/postgresql/* ]] || managed_data_path "$resolved" || {
      die "Custom log directory: $log. Manual review required."; return 1;
    }
  fi
  # The cluster log symlink can point outside the configured log_directory.
  link="/etc/postgresql/$major/$name/log"
  if [[ -L $link ]]; then
    resolved=$(realpath -m -- "$link")
    [[ $resolved == /var/log/postgresql/* ]] || { die "External cluster log: $resolved. Manual review required."; return 1; }
  fi
}
check_removal_roots() {
  local target mounts
  mounts=$(findmnt -rn -o TARGET)
  for target in /var/lib/postgresql /etc/postgresql /etc/postgresql-common /var/log/postgresql /usr/lib/postgresql; do
    [[ $(realpath -m -- "$target") == "$target" ]] || { die "Refusing redirected removal root: $target"; return 1; }
    # Do not silently skip a separately mounted database volume.
    if [[ -d $target ]] && awk -v p="$target" '$0 == p || index($0,p"/") == 1 {found=1} END {exit !found}' <<< "$mounts"; then
      die "Mounted volume under $target. Unmount/review it manually after backup."; return 1
    fi
  done
}
main() {
  local mode=preview mode_set=false yes=false arg answer major name
  for arg in "$@"; do
    case "$arg" in
      --dry-run|--purge-data)
        [[ $mode_set == false ]] || { die 'Choose exactly one mode: --dry-run or --purge-data.'; return 1; }
        mode_set=true
        if [[ $arg == --purge-data ]]; then mode=purge; else mode=preview; fi ;;
      --yes) yes=true ;;
      --help|-h)
        echo 'Usage: [sudo] bash uninstall-postgres-ubuntu.sh [--dry-run | --purge-data [--yes]]'
        echo 'Default: preview only. --purge-data deletes ALL Ubuntu/APT PostgreSQL clusters and packages.'
        echo 'Back up and verify databases before removal. Run on a dedicated VM.'
        return 0 ;;
      *) die "Unknown option: $arg"; return 1 ;;
    esac
  done
  [[ $mode == purge || $yes == false ]] || { die '--yes requires --purge-data.'; return 1; }
  require_ubuntu
  local -a packages=() clusters=()
  local package_listing cluster_listing=''
  package_listing=$(postgres_packages)
  if [[ -n $package_listing ]]; then mapfile -t packages <<< "$package_listing"; fi
  if command -v pg_lsclusters >/dev/null; then
    cluster_listing=$(pg_lsclusters --no-header)
    while read -r major name _; do
      [[ -n $major ]] || continue
      [[ $major =~ ^[0-9]+([.][0-9]+)?$ && $name =~ ^[a-zA-Z0-9_-]+$ ]] || { die 'Unexpected cluster identifier.'; return 1; }
      clusters+=("$major/$name")
    done <<< "$cluster_listing"
  fi
  echo 'PostgreSQL packages selected for purge:'
  if ((${#packages[@]})); then printf '  %s\n' "${packages[@]}"; else echo '  (none)'; fi
  echo 'Clusters (version/name/port/status/owner/data/log):'
  printf '%s\n' "${cluster_listing:-(none)}"
  echo 'Removal roots: /var/lib/postgresql /etc/postgresql /etc/postgresql-common /var/log/postgresql /usr/lib/postgresql'
  echo 'This removes ALL databases in these clusters, not just dormflow_demo.'
  echo 'Project files, .env, demo-output, shared libpq, the postgres OS account and APT repositories are retained.'
  if ((${#packages[@]})); then
    echo 'APT removal simulation (review any additional dependent packages):'
    apt-get --simulate purge "${packages[@]}"
  fi
  if [[ $mode == preview ]]; then
    echo 'Preview only. Nothing was stopped, uninstalled or deleted.'
    echo 'To remove: sudo bash uninstall-postgres-ubuntu.sh --purge-data'
    return 0
  fi
  [[ $EUID == 0 ]] || { die 'Removal requires root: use sudo bash with --purge-data.'; return 1; }
  if [[ -d /etc/postgresql ]] && ! command -v pg_lsclusters >/dev/null; then
    die 'Cluster configuration exists but pg_lsclusters is missing. Repair postgresql-common before using this remover.'; return 1
  fi
  check_removal_roots
  for arg in "${clusters[@]}"; do check_cluster_paths "${arg%%/*}" "${arg#*/}"; done
  if [[ $yes == false ]]; then
    [[ -t 0 ]] || { die 'Interactive confirmation required, or explicitly supply --yes after reviewing a preview.'; return 1; }
    read -r -p 'After verifying your backup, type DELETE ALL POSTGRESQL to continue: ' answer
    [[ $answer == 'DELETE ALL POSTGRESQL' ]] || { die 'Cancelled. Nothing was removed.'; return 1; }
  fi
  # Use Ubuntu cluster tooling before removing its packages.
  for arg in "${clusters[@]}"; do pg_dropcluster --stop "${arg%%/*}" "${arg#*/}"; done
  if command -v systemctl >/dev/null && systemctl cat postgresql.service >/dev/null 2>&1; then
    systemctl stop postgresql.service
    systemctl disable postgresql.service
  fi
  if ((${#packages[@]})); then
    DEBIAN_FRONTEND=noninteractive apt-get -y purge "${packages[@]}"
  fi
  # Revalidate after package hooks. Fixed PostgreSQL roots only, never caller paths.
  check_removal_roots
  rm -rf --one-file-system -- /var/lib/postgresql /etc/postgresql /etc/postgresql-common /var/log/postgresql /usr/lib/postgresql
  local remaining
  remaining=$(postgres_packages)
  [[ -z $remaining ]] || { die 'Some PostgreSQL packages remain. Review dpkg status before retrying.'; return 1; }
  echo 'Ubuntu/APT PostgreSQL packages, managed cluster data and configuration removed.'
  echo 'Source/Docker/Snap installations and external tablespaces are outside this script scope.'
}

if [[ ${BASH_SOURCE[0]} == "$0" ]]; then
  trap 'echo "Removal stopped at line $LINENO. Inspect the current state before retrying." >&2' ERR
  main "$@"
fi
