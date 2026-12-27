# .devcontainer/scripts/helpers/_cheatsheet.sh
#
# The cheatsheet engine — `welcome()` and the double awk that turns the
# @cat/@cmd/@desc annotations of every sibling module into the startup screen.
#
# Sourced by ../interactive.sh — no shebang, never executed directly.
# shellcheck shell=bash

# welcome — redraw this cheatsheet. Deliberately un-annotated (no @cat/@cmd), so it
# doesn't get its own one-line section; it's pointed at from the Tip line instead.
#
#   welcome        the everyday commands only (what a new shell prints)
#   welcome all    every command, grouped by category
#
# A command carrying `# @level advanced` (between its @cmd and @desc lines) is left out of the
# short view. Keep a @desc under 60 characters, so that no line wraps in an 80-column terminal:
# arguments and options belong in the command's own help. Keep its @cmd: scripts/lib/cheatsheet-hint.mjs reads it to know the function exists.
function welcome() {
    local view="${1:-short}"

    # Grouped by category in the full view, plain alphabetical order in the short one.
    local -a sort_keys=(-k2,2)
    [[ "${view}" == "all" ]] && sort_keys=(-k1,1 -k2,2)

    [ -t 1 ] && stty sane 2>/dev/null
    printf "\033[H\033[2J"

    # The annotations live in the sibling modules, not in this file — scanning
    # ${BASH_SOURCE[0]} the way this used to would now print an empty cheatsheet.
    # The launcher exports the directory; the fallback keeps `welcome` working if
    # this module is ever sourced on its own (and keeps `set -o nounset` happy,
    # which docker-entrypoint.sh runs under).
    local scripts_dir
    scripts_dir="${INTERACTIVE_SCRIPTS_DIR:-$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/..}"

    # Docusaurus version, read straight from the installed package manifest — no
    # `npx`/`node` spawn, so it stays cheap enough to print on every shell startup.
    local docusaurus_version="" pkg
    pkg="${scripts_dir}/../../node_modules/@docusaurus/core/package.json"
    if [[ -f "${pkg}" ]]; then
        docusaurus_version=$(grep -m1 '"version"' "${pkg}" \
            | sed -E 's/.*"version"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/')
    fi

    if [[ -n "${docusaurus_version}" ]]; then
        echo -e "\033[1;34m📝  Docusaurus Blog — Dev Container\033[0m  \033[2m·  Docusaurus v${docusaurus_version}\033[0m"
    else
        echo -e "\033[1;34m📝  Docusaurus Blog — Dev Container\033[0m"
    fi
    echo -e "   Personal technical blog (Docker, WSL, Bash, PHP, AI, VS Code, …)\n"

    awk '
        /^[ \t]*# @cat[ \t]+/ { sub(/^[ \t]*# @cat[ \t]+/, ""); cat = $0; level = "core"; next; }
        /^[ \t]*# @cmd[ \t]+/ { sub(/^[ \t]*# @cmd[ \t]+/, ""); cmd = $0; next; }
        /^[ \t]*# @level[ \t]+/ { sub(/^[ \t]*# @level[ \t]+/, ""); level = $0; next; }
        /^[ \t]*# @desc[ \t]+/ {
            sub(/^[ \t]*# @desc[ \t]+/, ""); desc = $0;
            if (cat != "" && cmd != "") { printf "%s|%s|%s|%s\n", cat, cmd, level, desc; }
        }
    ' "${scripts_dir}"/helpers/*.sh | sort -t'|' "${sort_keys[@]}" | awk -F'|' -v view="${view}" '
        view != "all" && $3 == "advanced" { hidden++; next; }
        {
            if (view == "all" && $1 != current_cat) {
                printf "\r\n\033[1;33m── %s ────────────────────────────────\033[0m\r\n", $1;
                current_cat = $1;
            }
            printf "  \033[1;32m%-16s\033[0m %s\r\n", $2, $4;
        }
        END {
            if (hidden) { printf "\r\n  \033[2m… and %d more:\033[0m \033[1;32mwelcome all\033[0m\r\n", hidden; }
        }
    '

    echo -e "\n💡 \033[1;36mTip:\033[0m \033[4mcheck\033[0m before every commit, \033[4mrun_ci all\033[0m before every push.\n"
}
