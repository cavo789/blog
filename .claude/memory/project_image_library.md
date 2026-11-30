---
name: project-image-library
description: "`library` command (2026-11-30) — local-AI sort of static/img/meerkat misc into static/img/library + searchable PHP gallery; decisions the code doesn't explain"
metadata:
  node_type: memory
  type: project
  originSessionId: e1df00a3-72c0-42af-89fd-7336cbbd021e
  modified: 2026-11-30T18:06:47.761Z
---

Built 2026-11-30 at the author's request: `library` (scripts/library-sort.mjs) + `gallery` (cheatsheet, helpers/library.sh).

Decisions taken with the author:
- **100 % local AI** is a requirement (no Claude API for this): Ollama `code-quality` has vision (~8 s/image, think off), rembg in a container for transparency.
- `static/img/meerkat/` **root stays put** and `emojis/` too (`/map` reads it whole) ; only unreferenced subfolders migrate. Library is a sibling `static/img/library/`, named "library" not "archive" (it is a stock to reuse).
- Transparent background only for `kind: sticker` (the author pastes them into Teams/Messenger) — never on comics/photos/scenes.
- Duplicates are set aside (`.library/duplicates/`), never deleted; a **variant** (same scene, different score/text) is NOT a duplicate — dHash alone gave false positives (comic pages on one template, 3-4 bits).
- The /img gallery is **public**: GET/HEAD only, `q` whitelisted (letters/digits/space/dash), 30 chars (author suggested 20, I argued 30 for two keywords).

**Why:** the author drops images "n'importe comment" and wants one command to tidy and make them findable by keyword (FR+EN).
**How to apply:** tune categories in `CATEGORIES` (lib/library-index.mjs) rather than letting the model invent folders; test the gallery with `gallery`, never via the dev server (it does not run PHP). Related: [[project-dood-bind-mount-trap]].
