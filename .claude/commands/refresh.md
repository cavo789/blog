---
description: Refresh Claude's auto-memory of the blog (coverage per technology, article proposals) after publishing posts.
argument-hint: "(no arguments)"
allowed-tools: Read, Glob, Grep, Bash, Write, Edit
---

# Refresh Blog Memory

Update the two memory files that need judgment, in
`/home/node/.claude/projects/-opt-docusaurus/memory/`: `project_blog_coverage.md` (coverage per
technology) and `project_article_proposals.md` (article ideas and their status). The article catalog
itself is never stored: `yarn --silent posts` reads it live.

## 1. Detect what changed

The header of `project_blog_coverage.md` states its last refresh date. List what came after it:

```bash
yarn --silent posts --since YYYY-MM-DD
yarn --silent posts --drafts
```

If nothing was published since and the drafts match "Drafts in progress", say so and stop.

## 2. Apply the delta

Edit surgically, never rewrite the files:

- `project_blog_coverage.md`: add a short bullet per new post under its technology, align "Drafts in
  progress" with reality, update the refresh date.
- `project_article_proposals.md`: flip `[ ]` to `[x]` for a published proposal, with date and slug.
- A draft that disappeared without a matching published post: ask the user, do not assume.

## 3. Report

Short summary: posts added, drafts added or removed, files touched. No diff, no table dump.
