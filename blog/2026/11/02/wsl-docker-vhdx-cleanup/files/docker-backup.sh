# Save every Docker volume as a .tar.gz archive.
# Usage: docker-backup [folder]     (default: /mnt/c/docker-backup)
docker-backup() {
  local dir="${1:-/mnt/c/docker-backup}" v errors=0

  if ! docker info >/dev/null 2>&1; then
    printf 'Docker is not reachable from this terminal.\n' >&2
    return 1
  fi

  # An absolute path is required: "-v name:/backup" would create a volume instead
  mkdir -p "$dir" && dir="$(realpath "$dir")" || return 1

  # A database that is still writing would give an inconsistent archive
  docker ps -q | xargs -r docker stop

  for v in $(docker volume ls -q); do
    # Write to a .tmp file first, so a failed backup never looks like a valid one
    if docker run --rm -v "${v}:/data:ro" -v "${dir}:/backup" \
      alpine tar czf "/backup/${v}.tar.gz.tmp" -C /data . &&
      mv -f "${dir}/${v}.tar.gz.tmp" "${dir}/${v}.tar.gz"; then
      printf 'OK     %s\n' "$v"
    else
      rm -f "${dir:?}/${v:?}.tar.gz.tmp"
      printf 'ERROR  %s\n' "$v" >&2
      errors=1
    fi
  done

  ls -lh "$dir"
  return "$errors"
}
