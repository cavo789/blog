# ai-translate [text|file] [language] — translate text or a document into the
# given language (default: English). Accepts piped input, an inline string,
# a plain .md/.txt file, or an office document via the _ai_extract_text helper
# (requires _ai-docs.zsh from /blog/ollama-ai-docs).
#
# Usage:
#   echo "Bonjour le monde" | ai-translate [language]
#   ai-translate "Du texte ici"
#   ai-translate "Du texte ici" French
#   ai-translate file.pdf Dutch
#
# Set OLLAMA_TRANSLATE_LANG to change the default language permanently:
#   export OLLAMA_TRANSLATE_LANG=French

AI_COMMANDS[translate]="ai-translate [text|file] [language]  — translate text or a document locally (default: English)"
AI_PARAMS[translate]="file language"

# _ai_translate_help [short] — what the command does, for people who have never used it.
# "short" stops after the usage; the full text is what --help prints.
_ai_translate_help() {
  cat <<'EOT'
ai-translate - translate a text or a document (into English by default)

Usage: ai-translate <text|file> [language]
       echo 'text' | ai-translate [language]

Example: ai-translate "Bonjour le monde"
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
  ai-translate "Good morning" French       translate a sentence into French
  ai-translate report.pdf Dutch            translate a document
  ai-translate notes.md > notes.en.md      save the translation to a file
  git log -3 | ai-translate German         translate the output of a command

Good to know:
  Put your text between quotes, otherwise its second word is taken for the language.
  Files can be .md, .txt, .pdf, .docx, .pptx, .xlsx or .html. Anything but .md and
  .txt needs _ai-docs.zsh and docling-convert.
  Converting report.pdf creates report.md in the same folder.

Settings (environment variables, all optional):
  OLLAMA_MODEL   model to use (default: code-fast)
  OLLAMA_THINK   reasoning effort: false, low, medium, high, xhigh (default: false)
                 higher = slower but deeper; ignored by models that can't reason
  OLLAMA_HOST    where Ollama answers (default: http://localhost:11434)
  OLLAMA_TRANSLATE_LANG
                 language when you don't give one (default: English)

Article: https://www.avonture.be/blog/ollama-ai-translate
EOT
}

ai-translate() {
  if [[ "$1" == (-h|--help) ]]; then
    _ai_translate_help
    return 0
  fi

  local lang text

  if [[ ! -t 0 ]]; then
    # Piped input: echo "text" | ai-translate [language]
    lang="${1:-${OLLAMA_TRANSLATE_LANG:-English}}"
    text=$(cat)
  elif [[ -f "${1:-}" ]]; then
    # File path: ai-translate <file> [language]
    if (( $+functions[_ai_extract_text] )); then
      text=$(_ai_extract_text "$1") || return 1
    else
      text=$(cat "$1")
    fi
    lang="${2:-${OLLAMA_TRANSLATE_LANG:-English}}"
  elif [[ -n "${1:-}" ]]; then
    # Inline text: ai-translate "some text" [language]
    text="$1"
    lang="${2:-${OLLAMA_TRANSLATE_LANG:-English}}"
  else
    _ai_translate_help short >&2
    return 1
  fi

  _ollama_query "Translate the following text into ${lang}. Preserve any Markdown structure — headings, lists, tables, emphasis — if present. Output only the translated text, no preamble, no notes about the translation.

${text}"
}
