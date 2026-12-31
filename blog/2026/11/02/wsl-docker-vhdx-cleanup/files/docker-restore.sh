# Restore every volume archive created by docker-backup.
# Usage: docker-restore [folder]     (default: /mnt/c/docker-backup)
docker-restore() {
  local dir="${1:-/mnt/c/docker-backup}" f v errors=0 found=0

  if ! docker info >/dev/null 2>&1; then
    printf 'Docker is not reachable from this terminal.\n' >&2
    return 1
  fi

  # An absolute path is required: "-v name:/backup" would create a volume instead
  dir="$(realpath "$dir")" || return 1

  while IFS= read -r f; do
    found=1
    v="$(basename "$f" .tar.gz)"
    # Docker creates the volume when it does not exist yet
    if docker run --rm -v "${v}:/data" -v "${dir}:/backup:ro" \
      alpine tar xzf "/backup/${v}.tar.gz" -C /data; then
      printf 'OK     %s\n' "$v"
    else
      printf 'ERROR  %s\n' "$v" >&2
      errors=1
    fi
  done < <(find "$dir" -maxdepth 1 -name '*.tar.gz' | sort)

  if [[ "$found" -eq 0 ]]; then
    printf 'No .tar.gz archive found in %s\n' "$dir" >&2
    return 1
  fi
  return "$errors"
}
