# ai-summarize <file> [points] — summarize a document in N bullet points
# (default: 5), entirely locally. Accepts .pdf/.docx/.pptx/.xlsx/.html (via
# docling-convert) or plain .md/.txt files directly.

AI_COMMANDS[summarize]="ai-summarize <file> [points]  — summarize a document locally (default: 5 points)"
AI_PARAMS[summarize]="file number"

# _ai_summarize_help [short] — what the command does, for people who have never used it.
# "short" stops after the usage; the full text is what --help prints.
_ai_summarize_help() {
  cat <<'EOT'
ai-summarize - summarize a document in a few bullet points

Usage: ai-summarize <file> [number-of-points]

Example: ai-summarize report.pdf 3
EOT

  if [[ "$1" == short ]]; then
    print -- "\nMore help: ai-summarize --help"
    return 0
  fi

  cat <<'EOT'

What it does:
  Extracts the text of the document and asks your local AI model (Ollama) for its
  key points: decisions, numbers, deadlines, actions. You get 5 points unless you
  ask for another number, in the language of the document.

Examples:
  ai-summarize meeting.md                  5 points
  ai-summarize contract.docx 10 > key.md   10 points, saved to a file

Good to know:
  Accepts .md, .txt, .pdf, .docx, .pptx, .xlsx and .html. It needs _ai-docs.zsh,
  plus docling-convert for anything but .md and .txt.
  Converting report.pdf creates report.md in the same folder.

Settings (environment variables, all optional):
  OLLAMA_MODEL   model to use (default: code-fast)
  OLLAMA_THINK   reasoning effort: false, low, medium, high, xhigh (default: false)
                 higher = slower but deeper; ignored by models that can't reason
  OLLAMA_HOST    where Ollama answers (default: http://localhost:11434)

Article: https://www.avonture.be/blog/ollama-ai-docs
EOT
}

ai-summarize() {
  if [[ "$1" == (-h|--help) ]]; then
    _ai_summarize_help
    return 0
  fi

  local file="$1"
  local points="${2:-5}"

  if [[ -z "$file" ]]; then
    _ai_summarize_help short >&2
    return 1
  fi

  if [[ ! -f "$file" ]]; then
    echo "ai-summarize: file not found: $file" >&2
    return 1
  fi

  local text
  text=$(_ai_extract_text "$file") || return 1

  local prompt="Summarize the following document in exactly $points bullet points, written in the same language as the document. Prioritize decisions, numbers, deadlines and action items over generic description. Output only the bullet points, nothing else.

$text"

  _ollama_query "$prompt"
}
