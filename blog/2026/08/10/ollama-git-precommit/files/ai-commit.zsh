# ai-commit — draft a Conventional Commits message from staged changes using
# a local LLM, then ask for explicit confirmation before committing anything.
# The default answer (Enter) is always "no" — this function never commits
# on your behalf without a deliberate y or e.

AI_COMMANDS[commit]="ai-commit  — draft a Conventional Commits message from staged changes"
AI_PARAMS[commit]="none"

# _ai_commit_help [short] — what the command does, for people who have never used it.
# "short" stops after the usage; the full text is what --help prints.
_ai_commit_help() {
  cat <<'EOT'
ai-commit - write the commit message for your staged changes

Usage: ai-commit

Example: git add . && ai-commit
EOT

  if [[ "$1" == short ]]; then
    print -- "\nMore help: ai-commit --help"
    return 0
  fi

  cat <<'EOT'

What it does:
  1. Reads your staged changes (what "git add" selected).
  2. Asks your local AI model (Ollama) for a Conventional Commits message,
     such as "fix(login): reject empty passwords".
  3. Shows the message and waits for your answer:
       y        commit with this message
       e        open the message in your editor first, then commit
       Enter    do nothing (any other key too)
  Nothing is ever committed without your y or e.

Good to know:
  Changes that are not staged are ignored. Run "git status" to see what is.
  To check the changes first, see ai-review and ai-secrets.

Settings (environment variables, all optional):
  OLLAMA_MODEL   model to use (default: code-fast)
  OLLAMA_THINK   reasoning effort: false, low, medium, high, xhigh (default: false)
                 higher = slower but deeper; ignored by models that can't reason
  OLLAMA_HOST    where Ollama answers (default: http://localhost:11434)
  AI_DIFF_MAX_CHARS
                 above this size, only a summary of the changes is sent
                 (default: 12000 characters)

Article: https://www.avonture.be/blog/ollama-git-precommit
EOT
}

ai-commit() {
  if [[ "$1" == (-h|--help) ]]; then
    _ai_commit_help
    return 0
  fi

  # Without arguments the command does its job; say which one, on stderr and only
  # to a terminal, so that redirected output stays clean.
  (( $# == 0 )) && [[ -t 2 ]] && print -u2 -- "ai-commit: drafts a commit message for your staged changes, and asks before committing (more: ai-commit --help)\n"

  local diff
  diff=$(_git_staged_diff ai-commit) || return 1

  local prompt="You are a git commit message expert. Write a single Conventional Commits message (type(scope): subject, optionally a short body) for the staged diff below. Keep the subject line under 72 characters, imperative mood. Output ONLY the commit message — no explanations, no markdown fences, no surrounding quotes.

--- STAGED DIFF ---
${diff}"

  local message
  message=$(_ollama_query "$prompt") || return 1

  echo "--------------------------------------------------"
  echo "$message"
  echo "--------------------------------------------------"
  print -n "Use this message? [y]es / [e]dit / [N]o: "
  local answer
  read -k1 answer
  echo

  case "$answer" in
    y|Y) git commit -m "$message" ;;
    e|E) git commit -e -m "$message" ;;
    *)   echo "ai-commit: aborted, nothing committed." ;;
  esac
}
