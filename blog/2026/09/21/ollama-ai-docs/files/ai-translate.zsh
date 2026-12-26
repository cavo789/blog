# ai-translate <file> [language] — translate a document into the given
# language (default: French), entirely locally. Accepts .pdf/.docx/.pptx/
# .xlsx/.html (via docling-convert) or plain .md/.txt files directly.

AI_COMMANDS[translate]="ai-translate <file> [language]  — translate a document locally (default: French)"
AI_PARAMS[translate]="file language"

# _ai_translate_help [short] — what the command does, for people who have never used it.
# "short" stops after the usage; the full text is what --help prints.
_ai_translate_help() {
  cat <<'EOT'
ai-translate - translate a document (into French by default)

Usage: ai-translate <file> [language]

Example: ai-translate report.pdf Dutch
EOT

  if [[ "$1" == short ]]; then
    print -- "\nMore help: ai-translate --help"
    return 0
  fi

  cat <<'EOT'

What it does:
  Sends the text to your local AI model (Ollama) and prints the translation.
  Headings, lists and tables written in Markdown are preserved.
  The original file isn't modified.

Examples:
  ai-translate notes.md                    into French
  ai-translate notes.md German > notes.de.md
                                           into German, saved to a file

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

ai-translate() {
  if [[ "$1" == (-h|--help) ]]; then
    _ai_translate_help
    return 0
  fi

  local file="$1"
  local lang="${2:-French}"

  if [[ -z "$file" ]]; then
    _ai_translate_help short >&2
    return 1
  fi

  if [[ ! -f "$file" ]]; then
    echo "ai-translate: file not found: $file" >&2
    return 1
  fi

  local text
  text=$(_ai_extract_text "$file") || return 1

  local prompt="Translate the following document into $lang. Preserve the Markdown structure exactly — headings, lists, tables, emphasis. Output only the translated document, no commentary and no notes about the translation.

$text"

  _ollama_query "$prompt"
}
