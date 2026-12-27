# .devcontainer/scripts/helpers/anythingllm.sh
#
# Category "AnythingLLM" — indexing and querying the two workspaces.
#
# Sourced by ../interactive.sh — no shebang, never executed directly.
# shellcheck shell=bash

# Both locales, always: nobody publishes for one workspace only, and unchanged posts are
# skipped by hash, so the second pass costs next to nothing.
#
# The French corpus lives in its own workspace: mixing two languages in one vector space
# degrades retrieval in both. Four variables have to agree — workspace, source tree, URL
# prefix and state file — which is exactly the kind of thing you get wrong by hand.
#
# A failure in one locale must not hide the other: both run, and the status reports either.
#
# @cat AnythingLLM
# @cmd ai-index
# @desc Send new/modified posts (EN + FR) to AnythingLLM
function ai-index() {
    local status=0

    echo "── English → workspace 'blog'"
    scripts/anythingllm-index.sh "$@" || status=1

    echo "── French → workspace 'blog-fr'"
    ANYTHINGLLM_WORKSPACE=blog-fr \
        BLOG_DIR=i18n/fr/docusaurus-plugin-content-blog \
        SITE_URL=https://www.avonture.be/fr \
        STATE_FILE=.anythingllm-indexed-fr \
        scripts/anythingllm-index.sh "$@" || status=1

    return "${status}"
}

# @cat AnythingLLM
# @cmd ai-search
# @level advanced
# @desc Ask the English blog a question (AnythingLLM)
function ai-search() {
    scripts/anythingllm-search.sh "$@"
}

# Ranking only — no chat model, no answer to wait for: which articles are closest in meaning
# to a topic, an idea, or another article. /suggestions:add calls the same script to catch an
# idea already covered under another name.
#
# @cat AnythingLLM
# @cmd ai-related
# @level advanced
# @desc Find the articles closest in meaning to a text
function ai-related() {
    node scripts/ai-related.mjs "$@"
}

# @cat AnythingLLM
# @cmd ai-search-fr
# @level advanced
# @desc Ask the French blog a question (AnythingLLM)
function ai-search-fr() {
    ANYTHINGLLM_WORKSPACE=blog-fr \
        BLOG_DIR=i18n/fr/docusaurus-plugin-content-blog \
        SITE_URL=https://www.avonture.be/fr \
        scripts/anythingllm-search.sh "$@"
}
