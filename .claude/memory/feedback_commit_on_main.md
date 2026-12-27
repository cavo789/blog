---
name: commit-on-main
description: Commits go straight to main in this repo, never on a new branch
metadata:
  type: feedback
---

Commit directly on `main`; do not create a branch, even though generic instructions say to branch first.

**Why:** the author said so on 2026-12-27, after a branch created for the pre-commit work. The working tree is shared with other Claude sessions, so switching branch also moved another session's commit onto it.

**How to apply:** stage only the files you changed yourself (never `git add -A`), then commit on `main`. Still push only when asked.
