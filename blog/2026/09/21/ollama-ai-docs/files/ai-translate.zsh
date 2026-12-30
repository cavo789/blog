# ai-translate <file|text> [language] — translate a document, a sentence or the
# output of another command into the given language (default: French), entirely
# locally. Files: .pdf/.docx/.pptx/.xlsx/.html (via docling-convert), .md/.txt.

AI_COMMANDS[translate]="ai-translate <file|text> [language]  — translate a document or a text locally (default: French)"
AI_PARAMS[translate]="file language"

# _ai_translate_help [short] — what the command does, for people who have never used it.
# "short" stops after the usage; the full text is what --help prints.
_ai_translate_help() {
  cat <<'EOT'
ai-translate - translate a document or a text (into French by default)

Usage: ai-translate <file|text> [language]
       some-command | ai-translate [language]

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
  ai-translate "Bonjour le monde" English  translate a sentence
  git log -3 | ai-translate Dutch          translate the output of a command

Good to know:
  Put a sentence between quotes, otherwise its second word is taken for the language.
  Accepts .md, .txt, .pdf, .docx, .pptx, .xlsx and .html. It needs _ai-docs.zsh,
  plus docling-convert for anything but .md and .txt.
  Converting report.pdf creates report.md in the same folder.

Settings (environment variables, all optional):
  OLLAMA_TRANSLATE_LANG
                 language when you don't give one (default: French)
  OLLAMA_TRANSLATE_MODEL
                 model for ai-translate only (default: OLLAMA_MODEL if set,
                 otherwise code-quality)
  OLLAMA_MODEL   model to use for every ai-* command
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

  local text
  local lang="${2:-${OLLAMA_TRANSLATE_LANG:-French}}"

  # The file test comes first: in a script or a cron job, stdin isn't a terminal
  # even when nothing is piped.
  if [[ -f "$1" ]]; then
    text=$(_ai_extract_text "$1") || return 1
  elif [[ "$1" != *[[:space:]]* && "${1:l}" == *.(md|markdown|txt|pdf|docx|pptx|xlsx|html|htm) ]]; then
    # A mistyped file name must not be translated as if it were a sentence.
    echo "ai-translate: file not found: $1" >&2
    return 1
  elif [[ ! -t 0 ]]; then
    lang="${1:-${OLLAMA_TRANSLATE_LANG:-French}}"
    text=$(cat)
  else
    text="$1"
  fi

  if [[ -z "$text" ]]; then
    _ai_translate_help short >&2
    return 1
  fi

  local prompt="Translate the following text into $lang. Preserve the Markdown structure exactly, if there is any — headings, lists, tables, emphasis. Output only the translated text, no commentary and no notes about the translation.

$text"

  # Translating needs a general-purpose model: code-fast, the default of the series,
  # is trained for code. OLLAMA_TRANSLATE_MODEL changes the model of this command only.
  OLLAMA_MODEL="${OLLAMA_TRANSLATE_MODEL:-${OLLAMA_MODEL:-code-quality}}" \
    _ollama_query "$prompt"
}
