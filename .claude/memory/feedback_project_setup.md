---
name: feedback-project-setup
description: Files the reader must create on their PC go in a <ProjectSetup> (generated script + ZIP), not a bare Snippet + mkdir
metadata:
  type: feedback
---

When an article asks the reader to create one or more files (compose.yaml, Dockerfile, config…),
wrap the `<Snippet>`s in `<ProjectSetup folderName="~/tools/<tool>">`, with a `<Guideline>` for
the next steps (e.g. `docker compose up --detach`). Drop the manual `mkdir -p … && cd $_` line:
the generated script creates the folder.

**Why:** the author prefers it — "c'est tellement plus simple pour créer des fichiers sur le PC
du lecteur" (2026-12-13, Portainer article).

**How to apply:** when writing or reviewing any setup section. Globally registered in
`src/theme/MDXComponents.js` (no import). Reference usage: `blog/2026/11/23/n8n-latest-ci-check`.
Related: [[feedback-terminal-from-files]], [[feedback-article-review-workflow]].
