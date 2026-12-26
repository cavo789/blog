# ai-ask <question> — get the shell command for a plain-English question,
# answered by a local LLM. No file reading, no side effects — just the
# command you're looking for, printed to stdout.

AI_COMMANDS[ask]="ai-ask <question>  — get the shell command for a plain-English question"
AI_PARAMS[ask]="text"

# _ai_ask_help [short] — what the command does, for people who have never used it.
# "short" stops after the usage; the full text is what --help prints.
_ai_ask_help() {
  cat <<'EOT'
ai-ask - you describe what you want to do, it gives you the shell command

Usage: ai-ask "<question>"

Example: ai-ask "how do I list the 10 biggest files here?"
EOT

  if [[ "$1" == short ]]; then
    print -- "\nMore help: ai-ask --help"
    return 0
  fi

  cat <<'EOT'

What it does:
  Sends your question to your local AI model (Ollama), together with your system
  details (uname -a) so that the command fits your machine, and prints the answer.
  The command is only displayed, never run: read it, then copy it yourself.

Examples:
  ai-ask "find every file modified in the last 2 days"
  ai-ask "extract archive.tar.gz into /tmp"

Good to know:
  Keep the quotes: without them, zsh interprets characters such as ? and *
  before ai-ask even starts.

Settings (environment variables, all optional):
  OLLAMA_MODEL   model to use (default: code-fast)
  OLLAMA_THINK   reasoning effort: false, low, medium, high, xhigh (default: false)
                 higher = slower but deeper; ignored by models that can't reason
  OLLAMA_HOST    where Ollama answers (default: http://localhost:11434)

Article: https://www.avonture.be/blog/ollama-ai-ask
EOT
}

ai-ask() {
  if [[ "$1" == (-h|--help) ]]; then
    _ai_ask_help
    return 0
  fi

  if [[ -z "$1" ]]; then
    _ai_ask_help short >&2
    return 1
  fi

  local question="$*"
  local os_info
  os_info=$(uname -a)

  local prompt="You are a Linux/zsh command-line expert. Answer the question below with the exact shell command to run and nothing else. If a flag is genuinely non-obvious, add one short line after it starting with '# '. Do not wrap the command in markdown code fences. Environment: $os_info

Question: $question"

  _ollama_query "$prompt"
}
