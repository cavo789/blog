#!/usr/bin/env bash
# .devcontainer/scripts/post-create.sh
#
# One-time setup of a freshly created devcontainer, called by postCreateCommand in
# devcontainer.json. Safe to run again by hand: every step is idempotent.

set -o nounset -o errexit -o pipefail

APP_DIR="${APP_HOME:-/opt/docusaurus}"
BASHRC="${HOME}/.bashrc"
SOURCE_LINE="source ${APP_DIR}/.devcontainer/scripts/interactive.sh"

cd "${APP_DIR}"

yarn install

# The image already ships Chromium; this only downloads it when the versions differ
yarn --silent playwright install chromium || true

# Claude's memory is versioned with the project
mkdir -p "${HOME}/.claude/projects/-opt-docusaurus"
ln -sfn "${APP_DIR}/.claude/memory" "${HOME}/.claude/projects/-opt-docusaurus/memory"

pre-commit install --install-hooks --config .config/.pre-commit-config.yaml

# Keep a long shell history. Edited in place, not appended: bash trims the history file as soon as
# .bashrc assigns HISTFILESIZE, so a later, larger value would come too late.
sed -i -E 's/^HISTSIZE=.*/HISTSIZE=50000/; s/^HISTFILESIZE=.*/HISTFILESIZE=100000/' "${BASHRC}"

grep -qxF "${SOURCE_LINE}" "${BASHRC}" || printf '%s\n' "${SOURCE_LINE}" >> "${BASHRC}"
