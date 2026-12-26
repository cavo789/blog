# ai-standup [days] — summarize your git activity across multiple repos into
# a short standup update.
#
# One-time setup in ~/.zshrc:
#   AI_STANDUP_REPOS=(~/code/project-a ~/code/project-b ~/code/blog)
#   AI_STANDUP_DAYS=7   # optional; default is 1 (daily standup)
#
# Usage:
#   ai-standup        → uses $AI_STANDUP_DAYS, or 1 if not set
#   ai-standup 7      → override for this run only
#   ai-standup 14     → coming back from vacation

AI_COMMANDS[standup]="ai-standup [days]  — summarize your git activity for standup"
AI_PARAMS[standup]="number"

# _ai_standup_help [short] — what the command does, for people who have never used it.
# "short" stops after the usage; the full text is what --help prints.
_ai_standup_help() {
  cat <<'EOT'
ai-standup - summarize what you did lately, from your git commits

Usage: ai-standup [days]

Example: ai-standup 7
EOT

  if [[ "$1" == short ]]; then
    print -- "\nMore help: ai-standup --help"
    return 0
  fi

  cat <<'EOT'

What it does:
  1. Collects your own commits (those made with your global git email) in every
     repository you listed, over the last days (default: 1).
  2. Asks your local AI model (Ollama) to turn them into 3 to 6 bullet points,
     ready for your daily meeting.
  It only reads: your repositories are not modified.

Examples:
  ai-standup         since yesterday
  ai-standup 14      back from vacation: what was I doing?

Before the first use:
  List your repositories in ~/.zshrc, then open a new terminal:
    AI_STANDUP_REPOS=(~/code/project-a ~/code/project-b)

Settings (environment variables, all optional):
  OLLAMA_MODEL   model to use (default: code-fast)
  OLLAMA_THINK   reasoning effort: false, low, medium, high, xhigh (default: false)
                 higher = slower but deeper; ignored by models that can't reason
  OLLAMA_HOST    where Ollama answers (default: http://localhost:11434)
  AI_STANDUP_DAYS
                 number of days when you don't give one (default: 1)

Article: https://www.avonture.be/blog/ollama-ai-standup
EOT
}

ai-standup() {
  if [[ "$1" == (-h|--help) ]]; then
    _ai_standup_help
    return 0
  fi

  # Without arguments the command does its job; say which one, on stderr and only
  # to a terminal, so that redirected output stays clean.
  (( $# == 0 )) && [[ -t 2 ]] && print -u2 -- "ai-standup: summarizes your recent git commits for your daily meeting (more: ai-standup --help)\n"

  local days="${1:-${AI_STANDUP_DAYS:-1}}"

  if [[ ! "$days" =~ ^[1-9][0-9]*$ ]]; then
    echo "Usage: ai-standup [days]   (a positive integer, e.g. 'ai-standup 7' for a weekly recap)" >&2
    return 1
  fi

  if (( ${#AI_STANDUP_REPOS} == 0 )); then
    echo "ai-standup: \$AI_STANDUP_REPOS is not set. Add this to your ~/.zshrc:" >&2
    echo '  AI_STANDUP_REPOS=(~/code/project-a ~/code/project-b)' >&2
    return 1
  fi

  local email
  email=$(git config --global user.email 2>/dev/null)
  if [[ -z "$email" ]]; then
    echo "ai-standup: git global user.email is not configured" >&2
    return 1
  fi

  local all_commits="" repo repo_name commits
  for repo in "${AI_STANDUP_REPOS[@]}"; do
    [[ -d "${repo}/.git" ]] || continue
    repo_name="${repo:t}"
    commits=$(git -C "$repo" log \
      --since="${days} days ago" \
      --author="$email" \
      --all \
      --pretty=format:"- %s" 2>/dev/null)
    [[ -n "$commits" ]] && all_commits+="

### ${repo_name}
${commits}"
  done

  if [[ -z "$all_commits" ]]; then
    echo "ai-standup: no commits found in the last ${days} day(s) across \$AI_STANDUP_REPOS" >&2
    return 1
  fi

  local prompt="You write concise standup updates. Below are git commit messages grouped by repository, from the last ${days} day(s). Summarize them into 3-6 short bullet points describing what was accomplished. Group related commits together, skip trivial ones (typo fixes, merge commits), write in the past tense, first person. Output only the bullet points, nothing else.
${all_commits}"

  _ollama_query "$prompt"
}
