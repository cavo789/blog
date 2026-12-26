# ai-secrets — scan staged changes for hardcoded credentials.
# Phase 1: a cheap regex pass over the diff finds candidate lines
#           (no model call wasted if nothing matches).
# Phase 2: the LLM judges each candidate — real leak vs. safe pattern
#           (getenv(), placeholder, variable name only, already-redacted value).

AI_COMMANDS[secrets]="ai-secrets  — scan staged changes for hardcoded credentials"
AI_PARAMS[secrets]="none"

# _ai_secrets_help [short] — what the command does, for people who have never used it.
# "short" stops after the usage; the full text is what --help prints.
_ai_secrets_help() {
  cat <<'EOT'
ai-secrets - look for passwords, tokens and keys in your staged changes

Usage: ai-secrets

Example: git add . && ai-secrets
EOT

  if [[ "$1" == short ]]; then
    print -- "\nMore help: ai-secrets --help"
    return 0
  fi

  cat <<'EOT'

What it does:
  1. Searches your staged changes (what "git add" selected) for suspicious words:
     password, token, api_key, private key...
  2. If there are any, asks your local AI model (Ollama) which ones are real
     secrets and which are harmless, such as a placeholder.
  It only reads: your code isn't modified and your commit isn't blocked.

Good to know:
  It's a safety net, not a guarantee: a secret without a telltale word next to it
  goes unnoticed.
  Every staged line is searched, however large the changes are. If there are too
  many suspicious lines for the model, they are all listed for you to check.

Settings (environment variables, all optional):
  OLLAMA_MODEL   model to use (default: code-fast)
  OLLAMA_THINK   reasoning effort: false, low, medium, high, xhigh (default: false)
                 higher = slower but deeper; ignored by models that can't reason
  OLLAMA_HOST    where Ollama answers (default: http://localhost:11434)
  AI_DIFF_MAX_CHARS
                 above this size, the suspicious lines are listed without
                 asking the model (default: 12000 characters)

Article: https://www.avonture.be/blog/ollama-git-precommit
EOT
}

ai-secrets() {
  if [[ "$1" == (-h|--help) ]]; then
    _ai_secrets_help
    return 0
  fi

  # Without arguments the command does its job; say which one, on stderr and only
  # to a terminal, so that redirected output stays clean.
  (( $# == 0 )) && [[ -t 2 ]] && print -u2 -- "ai-secrets: looks for passwords, tokens and keys in your staged changes (more: ai-secrets --help)\n"

  # The shared helper swaps a large diff for a summary without line content, where
  # a password would go unseen. The regex pass has no context window to protect, so
  # lift the limit for this call and scan every line.
  local diff
  diff=$(AI_DIFF_MAX_CHARS=999999999 _git_staged_diff ai-secrets) || return 1

  local suspects
  suspects=$(print -r -- "$diff" | grep -anEi \
    '(api[_-]?key|secret|password|passwd|token|access[_-]?key|private[_-]?key|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----)')

  if [[ -z "$suspects" ]]; then
    echo "ai-secrets: no suspicious patterns in the staged diff." >&2
    return 0
  fi

  # Too many matches for the model: show them all rather than drop some silently.
  if (( ${#suspects} > ${AI_DIFF_MAX_CHARS:-12000} )); then
    echo "ai-secrets: too many suspicious lines for the model — check them yourself, or stage fewer files at a time:" >&2
    print -r -- "$suspects"
    return 0
  fi

  local prompt="You are a secrets-detection expert reviewing a git diff. Below are ONLY the lines that matched a suspicious pattern — context around them has been trimmed. For each line: quote it, then state whether it is a genuine hardcoded secret or a false positive. False positives include: a variable NAME containing 'password' with no real value, a placeholder like 'changeme', an already-redacted value, or a correct read from the environment via getenv()/os.environ/process.env. Output only genuine findings, one per line with a one-sentence reason, or the single line 'No secrets detected.' if every match is a false positive.

--- SUSPICIOUS LINES ---
${suspects}"

  _ollama_query "$prompt"
}
