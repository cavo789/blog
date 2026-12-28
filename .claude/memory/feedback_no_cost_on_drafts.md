---
name: no-cost-on-drafts
description: Never translate or run paid generation (ELI5, translation) on articles in .unpublished/ — they will be reworked first
metadata:
  type: feedback
---

For any article under `.unpublished/`: no French translation, and nothing that costs money
(`translate`, `eli5` through the Claude API, or any other paid call).

**Why:** asked by the author on 2026-12-28. Drafts are always reworked before publication, so
translating or annotating them early means paying twice.

**How to apply:** when writing or editing a draft, stop at the English text and its `files/`; a
missing ELI5 sidecar or French version is normal there, not something to fix or to propose. These
steps belong to publication, once the article is in `blog/` and final. See
[[feedback-post-creation]], [[feedback-i18n-translation-rejected]] and [[updates-entry-on-every-edit]].
