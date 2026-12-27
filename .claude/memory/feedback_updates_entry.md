---
name: updates-entry-on-every-edit
description: Every edit to a published article adds an entry to its `updates:` front matter
metadata:
  type: feedback
---

Each time a published article is edited, add an entry to its front matter, including when only a file under `files/` changes:

```yaml
updates:
  - date: YYYY-MM-DD
    note: "One short factual sentence."
```

**Why:** asked by the author on 2026-12-27; readers see the history, and it drives the "may be outdated" notice.

**How to apply:** `updates:` is the exact key (not `updated`). Newest first or last does not matter, the component sorts by date. See [[commit-on-main]].
