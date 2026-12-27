---
name: project-blog-map
description: "Article catalog: run `yarn --silent posts` (filters --tag, --series, --search, --since, --drafts, --stats); never a hand-kept list"
metadata:
  node_type: memory
  type: project
---

The article catalog is `yarn --silent posts`, read live from the front matter: date, slug, mainTag,
tags, series, title. Always filter it (`--tag docker`, `--series ollama`, `--search ssh`); the full
list is over 280 lines. `--stats` counts per mainTag and series, `--drafts` lists `.unpublished/`.

**Why:** the former 66 KB catalog in this file was 39 articles behind on 2026-12-27.

**How to apply:** never rebuild a list of articles in memory. The publish order of the drafts is in
`.unpublished/plan.md` ([[feedback-unpublished-plan]]).
