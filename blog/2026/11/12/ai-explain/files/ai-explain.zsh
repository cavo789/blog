# ai-explain [file|text] — explain a script, an error message or any piped
# output in plain English. Three input modes, checked in this order:
#   cat error.log | ai-explain            piped input always wins
#   ai-explain deploy.sh                  an existing file is read
#   ai-explain 'error: undefined symbol'  anything else is the text itself

AI_COMMANDS[explain]="ai-explain [file|text]  — explain a script, an error or piped output in plain English"
AI_PARAMS[explain]="file"

# _ai_explain_help [short] — what the command does, for people who have never used it.
# "short" stops after the usage; the full text is what --help prints.
_ai_explain_help() {
  cat <<'EOT'
ai-explain - explain a script, an error message or a command output in plain English

Usage: ai-explain <file>
       ai-explain "<error message>"
       command 2>&1 | ai-explain

Example: ai-explain deploy.sh
EOT

  if [[ "$1" == short ]]; then
    print -- "\nMore help: ai-explain --help"
    return 0
  fi

  cat <<'EOT'

What it does:
  Sends the content to your local AI model (Ollama). For a script, you get what it
  does, step by step, and its risks. For an error, you get the cause and the fix.
  The content is only read: a script given to ai-explain is never run.

Examples:
  ai-explain "permission denied: ./deploy.sh"
  docker compose up 2>&1 | ai-explain

Good to know:
  "2>&1" matters: errors travel on a separate channel, and without it the pipe
  would only pass the normal output to ai-explain.

Settings (environment variables, all optional):
  OLLAMA_MODEL   model to use (default: code-fast)
  OLLAMA_THINK   reasoning effort: false, low, medium, high, xhigh (default: false)
                 higher = slower but deeper; ignored by models that can't reason
  OLLAMA_HOST    where Ollama answers (default: http://localhost:11434)

Article: https://www.avonture.be/blog/ollama-ai-explain
EOT
}

ai-explain() {
  if [[ "$1" == (-h|--help) ]]; then
    _ai_explain_help
    return 0
  fi

  local input

  if [[ ! -t 0 ]]; then
    input=$(cat)
  elif [[ -f "$1" ]]; then
    input=$(cat "$1")
  elif (( $# > 0 )); then
    input="$*"
  else
    _ai_explain_help short >&2
    return 1
  fi

  if [[ -z "$input" ]]; then
    echo "ai-explain: empty input — nothing to explain" >&2
    return 1
  fi

  local prompt="You are a helpful assistant that explains technical content in plain English.

Look at the content below and:
- If it is a script (bash, zsh, python, php, etc.): explain what it does step by step. Mention what it produces, what it modifies, and any side effects or risks.
- If it is an error message, stack trace, or log output: explain what went wrong, why it happened, and what to do to fix it.
- If you are not sure: describe what you see and give your best interpretation.

Keep the explanation concrete and practical. No hype, no filler. If there is a fix, give the exact command or change.
Never copy the input back: name the command or the line you are talking about instead. Plain text, no headings, no emoji, at most 15 lines. The user is on $(uname -s), so only suggest commands for that platform.

---
${input}"

  _ollama_query "$prompt"
}
