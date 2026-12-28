#!/bin/bash
# .devcontainer/scripts/interactive.sh
#
# Purpose: Dynamic interactive shell for the Docusaurus blog devcontainer.
# This script uses annotations to build a real-time cheatsheet.
#
# It is the launcher only: the commands themselves live one per category in
# helpers/, and the cheatsheet engine that renders them lives in
# helpers/_cheatsheet.sh. Adding a command means adding it to the matching
# module with its @cat/@cmd/@desc annotations — nothing here has to change
# except its `export -f` line below.

# --- MODULE LOADING ---

# Sourced from ~/.bashrc (see post-create.sh) through the bind mount, so
# an edit is live without a rebuild. helpers/ is resolved relative to THIS file, so the current
# directory of the calling shell does not matter.
INTERACTIVE_SCRIPTS_DIR="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)"
export INTERACTIVE_SCRIPTS_DIR

# The modules have no load-time dependency on each other — they only define
# functions — so alphabetical glob order is fine. The `-r` guard keeps a shell
# from failing on an unmatched glob.
for _module in "${INTERACTIVE_SCRIPTS_DIR}"/helpers/*.sh; do
    [[ -r "${_module}" ]] || continue
    # shellcheck source=/dev/null
    source "${_module}"
done
unset _module

alias ls='ls -alh --color=auto'

# Write each command to the history file as soon as it runs: a crashed terminal loses nothing.
# The file's size limit is set in .bashrc by post-create.sh.
if [[ $- == *i* && "${PROMPT_COMMAND:-}" != *"history -a"* ]]; then
    PROMPT_COMMAND="history -a${PROMPT_COMMAND:+; ${PROMPT_COMMAND}}"
fi

# --- PUBLIC SURFACE ---

# Export functions for subshells. Kept centralised here rather than spread across
# the modules: this list IS the public surface of the cheatsheet, and one place to
# read it beats eight.
export -f start
export -f start_fr
export -f static
export -f build
export -f upgrade
export -f check
export -f _check_please_run
export -f _check_expand_loops
export -f format
export -f install_php
export -f snippets
export -f library
export -f gallery
# Private helper of snippets — not a cheatsheet command (no @cmd).
export -f _snippets_help
export -f tags
export -f yaml
export -f spam
export -f links
export -f translate
export -f terms
export -f eli5
# Private helpers of eli5 — not cheatsheet commands (no @cmd), but an exported
# function that calls them needs them present in the same subshell.
export -f _eli5_help
export -f _eli5_ollama_up
export -f faq
export -f questions
export -f ai-index
export -f ai-search
export -f ai-related
export -f ai-search-fr
export -f run_ci
export -f _run_ci_build_sanity
export -f _run_ci_links
export -f welcome

# Display on startup
welcome
