# ai-data <file.json|file.csv> — analyze a JSON or CSV file and suggest 5
# practical jq/awk commands tailored to its actual fields. Pick one via fzf;
# instead of running it for you, it's loaded into your command line with
# `print -z` so you can read it, edit it, and learn from it before hitting
# Enter yourself.

AI_COMMANDS[data]="ai-data <file.json|file.csv>  — suggest jq/awk commands tailored to this file"
AI_PARAMS[data]="file"

# _ai_data_help [short] — what the command does, for people who have never used it.
# "short" stops after the usage; the full text is what --help prints.
_ai_data_help() {
  cat <<'EOT'
ai-data - suggest ready-to-run commands to explore a JSON or CSV file

Usage: ai-data <file.json|file.csv>

Example: ai-data orders.csv
EOT

  if [[ "$1" == short ]]; then
    print -- "\nMore help: ai-data --help"
    return 0
  fi

  cat <<'EOT'

What it does:
  1. Reads the first rows of the file to learn its real field names.
  2. Asks your local AI model (Ollama) for 5 useful commands on that file:
     filter, extract, count, group. JSON uses jq; CSV uses awk, or mlr if installed.
  3. Lets you pick one in a menu, then types it on your command line.
  The command is not run: read it, change it if you like, then press Enter.

Good to know:
  The menu needs fzf. Without it, the 5 suggestions are simply printed.
  Only a sample is sent to the model; the file itself is never modified.

Settings (environment variables, all optional):
  OLLAMA_MODEL   model to use (default: code-fast)
  OLLAMA_THINK   reasoning effort: false, low, medium, high, xhigh (default: false)
                 higher = slower but deeper; ignored by models that can't reason
  OLLAMA_HOST    where Ollama answers (default: http://localhost:11434)

Article: https://www.avonture.be/blog/ollama-ai-data
EOT
}

ai-data() {
  if [[ "$1" == (-h|--help) ]]; then
    _ai_data_help
    return 0
  fi

  local file="$1"

  if [[ -z "$file" ]]; then
    _ai_data_help short >&2
    return 1
  fi

  if [[ ! -f "$file" ]]; then
    echo "ai-data: file not found: $file" >&2
    return 1
  fi

  local ext="${file:e:l}"
  local sample tool

  case "$ext" in
    json)
      tool="jq"
      if jq -e 'type == "array"' "$file" >/dev/null 2>&1; then
        sample=$(jq -c '.[0:3]' "$file")
      else
        sample=$(head -c 3000 "$file")
      fi
      ;;
    csv)
      if command -v mlr >/dev/null 2>&1; then
        tool="awk, or mlr (Miller — detected as installed, prefer it for group-by/aggregation)"
      else
        tool="awk (Miller not detected — stick to awk/sort/uniq idioms)"
      fi
      sample=$(head -n 6 "$file")
      ;;
    *)
      echo "ai-data: unsupported extension .$ext (expected .json or .csv)" >&2
      return 1
      ;;
  esac

  echo "→ Analyzing $file ($ext)..." >&2

  local prompt="You are a data analyst who writes $tool one-liners. Below is a sample of a $ext file — the field names and shapes are real, only the row count is truncated. Suggest exactly 5 practical, ready-to-run commands a reader would actually want on THIS file: filtering, extracting specific fields, counting, grouping. Reference the real filename '$file' in every command. Output exactly one command per line, in this exact format and nothing else — no numbering, no markdown fences:
COMMAND ||| one-line description of what it answers

--- SAMPLE ---
$sample"

  local suggestions
  suggestions=$(_ollama_query "$prompt") || return 1

  if [[ -z "$suggestions" ]]; then
    echo "ai-data: no suggestions returned" >&2
    return 1
  fi

  # "print -r" and never echo: zsh's echo expands escape sequences, and the
  # "\n" of an awk printf would split the suggestion over two lines.
  if ! command -v fzf >/dev/null 2>&1; then
    print -r -- "$suggestions"
    return 0
  fi

  local picked
  picked=$(print -r -- "$suggestions" | fzf --delimiter=' \|\|\| ' --with-nth=2 \
    --prompt="ai-data > " --height=40% --reverse)

  [[ -z "$picked" ]] && return 0

  local cmd="${picked%% \|\|\| *}"
  # Same reason here: without -r, "\n" would reach the prompt as a real newline.
  print -rz -- "$cmd"
}
