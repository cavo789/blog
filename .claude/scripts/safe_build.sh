#!/usr/bin/env bash
# Cold verification build of both locales into build-verify/, safe while the dev server runs.
# One build at a time: refuses to start if another docusaurus build is already running, because
# two builds overwrite each other's output and caches, producing ENOENT errors that look like
# code bugs. Happened three times in one session.
set -uo pipefail

# Match the real build process, not any shell whose command line happens to contain the words
# "docusaurus build" — including this script's own invocation, which self-refused on the first
# try. The node binary is always launched as `node …/node_modules/.bin/docusaurus build`.
BUILD_PATTERN='node_modules/\.bin/docusaurus build'

# Keep only PIDs whose executable is node: a shell waiting in
# `while pgrep -f "node_modules/.bin/docusaurus build"` carries the pattern in its own command
# line, matched itself, and blocked every later build (15 such loops were once found stuck).
running=""
for pid in $(pgrep -f "${BUILD_PATTERN}" 2>/dev/null); do
    [[ "$(cat "/proc/${pid}/comm" 2>/dev/null)" == "node" ]] && running+="${pid} "
done

if [[ -n "${running// /}" ]]; then
    printf "REFUS : un build tourne déjà (PID %s). Attendre sa fin.\n" "${running}" >&2
    exit 2
fi

log="${1:?usage: safe_build.sh <logfile>}"
cd /opt/docusaurus || exit 1

# Isolated from the running dev server: own generated dir, own output dir. Never `yarn clear`, which
# deletes .docusaurus-dev/ and the dev server's webpack cache. Purging only the production caches
# still gives a cold build, so no MDX compiled for another locale can be served again.
rm -rf .docusaurus-verify build-verify node_modules/.cache/webpack/*-production-*
start=$(date +%s)
DOCUSAURUS_GENERATED_FILES_DIR_NAME=.docusaurus-verify \
    yarn docusaurus build --locale en --locale fr --out-dir build-verify > "${log}" 2>&1
rc=$?
printf "BUILD_EXIT=%d SECONDS=%d OUTPUT=build-verify\n" "${rc}" "$(( $(date +%s) - start ))"
exit "${rc}"
