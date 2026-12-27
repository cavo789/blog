---
name: feedback-build-verification-trigger-gap
description: "Verify any build with safe_build.sh: since 2026-12-27 it is isolated from the live dev server; the rule that says so does not auto-load on src/** edits"
metadata:
  node_type: memory
  type: feedback
---

Verify a build with `.claude/scripts/safe_build.sh <logfile>`, whatever files changed. Since
2026-12-27 it builds both locales cold into `build-verify/` with `.docusaurus-verify`, and no longer
runs `yarn clear`. Never run `yarn clear` by hand while the dev server is live.

**Why:** `.claude/rules/build-verification.md` only loads on `plugins/**`, `scripts/**` and
`docusaurus.config.js`, so editing `src/theme/**` never surfaces it. The former script wiped
`.docusaurus-dev/`, the live dev server's files, under the author's browser.

**How to apply:** inspect `build-verify/`, not `build/`. A `JSON.parse` error deep in the SSR bundle
can come from a sidecar being written by a parallel session: rerun before debugging. See also
[[feedback-dev-server-restart]], [[project-build-devserver-clear-clash]].
