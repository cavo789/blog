---
name: feedback-article-review-workflow
description: "Relis l'article X" always = /review:reader + freshness check + internal linking to published articles only
metadata:
  type: feedback
---

When the author asks to review ("relire") an article, always do all three, even if only one is named:

1. Run `/review:reader <path>` (Skill tool) so the article is checked against the reader-first criteria.
2. Check it is still up to date (versions, commands; test for real when possible).
3. Add internal links ([[feedback-internal-linking]]): `yarn links:check <path>`, inline links
   to **published** articles only (never `draft: true` / `.unpublished/`), plus a reciprocal
   link in an older published post.

**Why:** the author stated it as the standing workflow on 2026-12-13.

**How to apply:** every article review request, also check for setup sections that should use
[[feedback-project-setup]].
