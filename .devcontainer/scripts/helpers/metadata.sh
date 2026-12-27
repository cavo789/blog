# .devcontainer/scripts/helpers/metadata.sh
#
# Category "Metadata" — tags, front matter, internal links.
#
# Sourced by ../interactive.sh — no shebang, never executed directly.
# shellcheck shell=bash

# @cat Metadata
# @cmd tags
# @level advanced
# @desc Manage article tags
function tags() {
    python3 scripts/tags-manager.py "$@"
}

# @cat Metadata
# @cmd yaml
# @level advanced
# @desc Manage article front matter
function yaml() {
    python3 scripts/yaml-manager.py "$@"
}

# @cat Metadata
# @cmd spam
# @level advanced
# @desc Block a Bluesky spammer
function spam() {
    echo "Open the Bluesky moderation list and add the spammer's handle:"
    echo "  https://bsky.app/profile/avonture.be/lists/3mvz3v7vaqg2r"
    echo ""
    echo "Changes take effect on the next page load (no deploy needed)."
}

# @cat Metadata
# @cmd links
# @level advanced
# @desc Suggest internal links (whole blog or one article)
function links() {
    if [[ $# -eq 0 ]]; then
        node scripts/internal-link-opportunities.mjs --stats
    else
        node scripts/internal-link-opportunities.mjs --post "$@"
    fi
}
