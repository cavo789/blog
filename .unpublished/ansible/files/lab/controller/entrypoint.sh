#!/usr/bin/env bash
set -euo pipefail

key="${HOME}/.ssh/id_ed25519"

# Generate the SSH key on first start: no key is ever stored in the project
if [[ ! -f "${key}" ]]; then
    mkdir -p "${HOME}/.ssh"
    chmod 700 "${HOME}/.ssh"
    ssh-keygen -q -t ed25519 -N "" -C "ansible-lab" -f "${key}"
fi

# Share the public half, and only that one, with the servers
cp "${key}.pub" /ssh-keys/id_ed25519.pub

exec "$@"
