# ai-ci [branch|run-id] — find the GitHub Actions runs of the latest commit of
# the current branch, read the log of every failed job, and ask a local LLM what
# broke and how to fix it.
#
# Requirements:
#   - the GitHub CLI (gh), logged in once with "gh auth login"
#   - run inside a git checkout whose remote points at GitHub

AI_COMMANDS[ci]="ai-ci [branch|run-id]  — explain why the last GitHub Actions run failed"
AI_PARAMS[ci]="none"

# _ai_ci_help [short] — what the command does, for people who have never used it.
# "short" stops after the usage; the full text is what --help prints.
_ai_ci_help() {
  cat <<'EOT'
ai-ci - explain why your last GitHub Actions run failed, and how to fix it

Usage: ai-ci [branch-or-run-id]

Example: ai-ci main
EOT

  if [[ "$1" == short ]]; then
    print -- "\nMore help: ai-ci --help"
    return 0
  fi

  cat <<'EOT'

What it does:
  1. Takes the latest commit of the branch that GitHub Actions has run on
     (default: the current branch), and every workflow started for it.
  2. Reads the log of every failed job, and keeps its end and its error lines.
  3. Asks your local AI model (Ollama) what broke and how to fix it, job by job.
  It only reads: nothing is restarted or changed on GitHub.

Examples:
  ai-ci               latest commit of the current branch
  ai-ci develop       latest commit of another branch
  ai-ci 52014695196   one precise run: the number at the end of its web address

Before the first use:
  Install the GitHub CLI (https://cli.github.com), then log in once:
    gh auth login

Settings (environment variables, all optional):
  OLLAMA_MODEL   model to use (default: code-fast)
  OLLAMA_THINK   reasoning effort: false, low, medium, high, xhigh (default: false)
                 higher = slower but deeper; ignored by models that can't reason
  OLLAMA_HOST    where Ollama answers (default: http://localhost:11434)

Article: https://www.avonture.be/blog/ollama-ai-ci
EOT
}

# _ai_ci_runs <branch> — print "<run id> <state> <workflow>" (tab-separated) for
# the latest commit of the branch. One push often starts several workflows, so the
# most recent run alone could be a green one hiding a red one. When a workflow ran
# several times on that commit, only its last run counts.
_ai_ci_runs() {
  gh run list --branch "$1" --limit 50 \
    --json databaseId,headSha,workflowName,status,conclusion \
    --jq '(.[0].headSha) as $sha
          | map(select(.headSha == $sha))
          | group_by(.workflowName) | map(max_by(.databaseId)) | .[]
          | [.databaseId, (if .status == "completed" then .conclusion else "running" end), .workflowName]
          | @tsv'
}

# _ai_ci_log <job id> — print the useful part of the log of a failed job.
# Two traps in a GitHub job log:
#   - it ends with a cleanup (git credentials, orphan processes) long enough to push
#     the error out of the last characters: everything after the last "##[error]"
#     line is dropped, along with the job name, the timestamps and the colors;
#   - a linter prints its errors, then hundreds of warnings: when the log is longer
#     than what we keep, the earlier lines that mention an error come first.
_ai_ci_log() {
  local max=6000 log
  log=$(gh run view --job "$1" --log-failed \
    | cut -f3- \
    | awk '
        { sub(/^[^ ]* /, ""); gsub(/\033\[[0-9;]*[mK]/, ""); line[NR] = $0 }
        /^##\[error\]/ { last = NR }
        END { if (!last) last = NR; for (i = 1; i <= last; i++) print line[i] }')

  if (( ${#log} <= max )); then
    print -r -- "$log"
    return 0
  fi

  local earlier
  earlier=$(print -r -- "${log[1,-max-1]}" | grep -iwE 'errors?|fatal|failed|failure' \
    | grep -viE '^[^a-z]*warn' | cut -c1-300 | tail -n 15)
  [[ -n "$earlier" ]] && print -r -- "[Earlier lines that mention an error]
${earlier}

[End of the log]"
  print -r -- "${log[-max,-1]}"
}

ai-ci() {
  if [[ "$1" == (-h|--help) ]]; then
    _ai_ci_help
    return 0
  fi

  # Without arguments the command does its job; say which one, on stderr and only
  # to a terminal, so that redirected output stays clean.
  (( $# == 0 )) && [[ -t 2 ]] && print -u2 -- "ai-ci: explains the failed jobs of the latest GitHub Actions run (more: ai-ci --help)\n"

  if ! command -v gh >/dev/null 2>&1; then
    echo "ai-ci: the GitHub CLI (gh) is not installed — see https://cli.github.com" >&2
    return 1
  fi

  if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    echo "ai-ci: not inside a git repository" >&2
    return 1
  fi

  _ollama_check || return 1

  local -a failed_runs
  # Run ids have 10 digits or more; anything else is a branch name.
  if [[ "$1" == <1000000000-> ]]; then
    failed_runs=("$1")
  else
    local ref="${1:-$(git branch --show-current)}"
    if [[ -z "$ref" ]]; then
      echo "ai-ci: no current branch (detached HEAD) — give one: ai-ci main" >&2
      return 1
    fi

    local runs
    runs=$(_ai_ci_runs "$ref") || return 1
    if [[ -z "$runs" ]]; then
      echo "ai-ci: no GitHub Actions run found for '${ref}'" >&2
      return 1
    fi

    local run_id state workflow
    while IFS=$'\t' read -r run_id state workflow; do
      case "$state" in
        failure|timed_out) failed_runs+=("$run_id") ;;
        running) echo "ai-ci: '${workflow}' is still running" >&2 ;;
      esac
    done <<< "$runs"

    if (( ${#failed_runs} == 0 )); then
      echo "ai-ci: nothing failed on the latest commit of '${ref}'." >&2
      return 0
    fi
  fi

  local run jobs job_id job_name log prompt
  for run in "${failed_runs[@]}"; do
    jobs=$(gh run view "$run" --json jobs \
      --jq '.jobs[] | select(.conclusion == "failure" or .conclusion == "timed_out") | [.databaseId, .name] | @tsv') || return 1

    if [[ -z "$jobs" ]]; then
      echo "ai-ci: run ${run} has no failed job." >&2
      continue
    fi

    # The list is read on file descriptor 3: gh and curl keep their own stdin.
    while IFS=$'\t' read -r -u 3 job_id job_name; do
      echo "→ Reading the log of: ${job_name}" >&2

      log=$(_ai_ci_log "$job_id")
      if [[ -z "$log" ]]; then
        echo "ai-ci: no log for '${job_name}' — GitHub deletes logs after a while (90 days by default)" >&2
        continue
      fi

      prompt="You are a CI/CD troubleshooting expert. The GitHub Actions job '${job_name}' failed. Below are the useful parts of its log; the last ##[error] line is where it stopped. Warnings do not make a job fail: look for errors. In 2-4 sentences, explain what broke and suggest a concrete fix. Name the file, command or message at fault. If the log does not show the cause, say so instead of guessing. Plain text, no headings.

--- JOB LOG ---
${log}"

      echo "=== ${job_name} ==="
      _ollama_query "$prompt"
      echo
    done 3<<< "$jobs"
  done
}
