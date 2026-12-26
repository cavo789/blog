# ai-review — SOLID, magic-constants, naming and overall quality review of
# staged changes, printed straight to the terminal. Read-only: it never
# modifies the diff or blocks a commit — that decision stays with you.

AI_COMMANDS[review]="ai-review  — code review of staged changes (SOLID, magic constants, naming)"
AI_PARAMS[review]="none"

# _ai_review_help [short] — what the command does, for people who have never used it.
# "short" stops after the usage; the full text is what --help prints.
_ai_review_help() {
  cat <<'EOT'
ai-review - get a code review of your staged changes before you commit

Usage: ai-review

Example: git add . && ai-review
EOT

  if [[ "$1" == short ]]; then
    print -- "\nMore help: ai-review --help"
    return 0
  fi

  cat <<'EOT'

What it does:
  Sends your staged changes (what "git add" selected) to your local AI model
  (Ollama) and prints the problems it found, grouped by theme:
    SOLID violations   classes or functions with too many responsibilities
    Magic constants    unexplained values, such as 86400, left in the code
    Long functions     functions that should be split
    Naming             names that don't say what they mean
    Overall quality    everything else
  It only reads: your code isn't modified and your commit isn't blocked.

Good to know:
  It's a second opinion, not a verdict: the model can be wrong or miss a bug.
  Changes that are not staged are ignored. Run "git status" to see what is.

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

ai-review() {
  if [[ "$1" == (-h|--help) ]]; then
    _ai_review_help
    return 0
  fi

  # Without arguments the command does its job; say which one, on stderr and only
  # to a terminal, so that redirected output stays clean.
  (( $# == 0 )) && [[ -t 2 ]] && print -u2 -- "ai-review: reviews the quality of your staged changes, without modifying them (more: ai-review --help)\n"

  local diff
  diff=$(_git_staged_diff ai-review) || return 1

  local prompt="You are a strict senior code reviewer. Review the staged diff below and report ONLY genuine issues, organized under these exact headings (omit a heading entirely if there is nothing to report under it):

## SOLID violations
## Magic constants
## Long functions
## Naming
## Overall quality

For each issue: cite the file and approximate line, state the problem in one sentence, and suggest a concrete fix in one sentence. Do not invent issues to fill every heading — an empty section is a good outcome, not a failure. Do not comment on formatting or style already enforced by a linter.

--- STAGED DIFF ---
${diff}"

  _ollama_query "$prompt"
}
