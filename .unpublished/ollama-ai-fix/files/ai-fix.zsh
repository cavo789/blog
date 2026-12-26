# ai-fix — explain and suggest a fix for your last failed command. Re-runs it
# to capture the output (the shell itself never stores a previous command's
# stderr anywhere), so it asks for confirmation first on anything that looks
# like it could have a side effect.

AI_COMMANDS[fix]="ai-fix  — explain and suggest a fix for your last failed command"
AI_PARAMS[fix]="none"

# _ai_fix_help [short] — what the command does, for people who have never used it.
# "short" stops after the usage; the full text is what --help prints.
_ai_fix_help() {
  cat <<'EOT'
ai-fix - explain why your last command failed, and suggest the corrected one

Usage: ai-fix

Example: run a command, see it fail, then type ai-fix
EOT

  if [[ "$1" == short ]]; then
    print -- "\nMore help: ai-fix --help"
    return 0
  fi

  cat <<'EOT'

What it does:
  1. Takes the last command from your shell history.
  2. RUNS IT AGAIN to capture its error message, which the shell doesn't keep.
  3. Asks your local AI model (Ollama) for the cause and a corrected command.
  The corrected command is only displayed, never run.

Good to know:
  Before re-running a command that looks risky (rm, mv, git push, docker rm...),
  ai-fix asks you first, and the default answer is no. That list can't cover
  everything: don't use ai-fix after a command you wouldn't want to run twice.

Settings (environment variables, all optional):
  OLLAMA_MODEL   model to use (default: code-fast)
  OLLAMA_THINK   reasoning effort: false, low, medium, high, xhigh (default: false)
                 higher = slower but deeper; ignored by models that can't reason
  OLLAMA_HOST    where Ollama answers (default: http://localhost:11434)

Article: https://www.avonture.be/blog/ollama-ai-fix
EOT
}

ai-fix() {
  if [[ "$1" == (-h|--help) ]]; then
    _ai_fix_help
    return 0
  fi

  # Without arguments the command does its job; say which one, on stderr and only
  # to a terminal, so that redirected output stays clean.
  (( $# == 0 )) && [[ -t 2 ]] && print -u2 -- "ai-fix: re-runs your last command to capture its error, then suggests a fix (more: ai-fix --help)\n"

  local last_cmd
  last_cmd=$(fc -ln -1 | sed 's/^[[:space:]]*//')

  if [[ -z "$last_cmd" ]]; then
    echo "ai-fix: no previous command found in history" >&2
    return 1
  fi

  if [[ "$last_cmd" == ai-fix* || "$last_cmd" == "ai fix"* ]]; then
    echo "ai-fix: refusing to re-run itself — run the failing command first, then call ai-fix" >&2
    return 1
  fi

  local -a risky_patterns=(
    "rm " "mv " "dd " "shred " "truncate " "mkfs"
    "git push" "git reset --hard" "git clean"
    "docker rm" "docker system prune" "docker volume rm"
    "kubectl delete" "DROP " "DELETE " "TRUNCATE "
  )
  local pattern is_risky=0
  for pattern in "${risky_patterns[@]}"; do
    [[ "$last_cmd" == *"$pattern"* ]] && is_risky=1
  done

  if (( is_risky )); then
    print -n "ai-fix: '$last_cmd' looks like it could have side effects — re-run it to capture the error? [y/N] "
    local confirm
    read -k1 confirm
    echo
    [[ "$confirm" != [yY] ]] && { echo "ai-fix: aborted, nothing re-run."; return 1; }
  fi

  echo "→ Re-running to capture the error: $last_cmd" >&2
  local output exit_code   # not "status": read-only in zsh
  output=$(eval "$last_cmd" 2>&1)
  exit_code=$?

  if (( exit_code == 0 )); then
    echo "ai-fix: '$last_cmd' succeeded this time — nothing to fix." >&2
    return 0
  fi

  local prompt="You are a Linux/zsh troubleshooting expert. The command below failed with exit code $exit_code. In one short sentence explain what went wrong, then on its own line output the corrected command prefixed with 'Fix: '. Be concise, no long explanations.

--- COMMAND ---
$last_cmd

--- OUTPUT (stdout+stderr) ---
$output"

  _ollama_query "$prompt"
}
