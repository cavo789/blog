---
paths:
  - "i18n/**"
  - "scripts/translate-*.mjs"
  - "scripts/lib/translate-*.mjs"
  - ".devcontainer/scripts/helpers/translation.sh"
---

# Translating articles — use `translate`, not `yarn translate`

`translate` is a shell function in `.devcontainer/scripts/helpers/translation.sh`, loaded by
`interactive.sh` (category `Translation` in the startup cheatsheet). It is what the author uses;
`yarn translate` is the single-article script underneath it.

```bash
translate blog/2026/09/17/docling      # one article — folder or index.md, both work
translate blog/2026/09                 # every article in a month
translate blog/2026                    # every article in a year
translate <path> --force               # redo a translation that is already up to date
translate <path> --repair              # fix a BAD translation (see below)
```

It resolves a path to every `index.md`/`index.mdx` underneath it, then asks
`scripts/translate-plan.mjs` what that run would **actually** do — and **prompts with that count
and its cost before spending anything** whenever more than one article needs an API call. Articles
already up to date never reach the prompt: `translate blog/2024` on a fully translated year prints
`✅ Nothing to do — 108 article(s) already up to date` and exits 0, instead of quoting 17.28 $ for
work that would not happen. When exactly one article needs work — the everyday case, right after
publishing — it runs straight through.

The plan is pure filesystem work (hashes, drift, and under `--repair` the validator): it never
constructs the Anthropic client, so `yarn translate:plan blog` is free and is the honest answer to
"what is left to translate?". `yarn translate:check` answers the neighbouring question — how stale
each existing translation is.

Three cost behaviours worth knowing, because they decide what a command actually bills, and which
the plan mirrors state by state (`NEW`, `PATCH`, `FULL`, `UP_TO_DATE`, `REPAIR`/`CLEAN`):

- **Unchanged article → no API call at all.** The sidecar's hash is compared first; the Anthropic
  client is never even constructed.
- **Changed article → incremental patch, not a retranslation.** Under 15% drift, the script sends
  a locally computed diff plus the current French and asks for a list of edits. Measured: 0.055 $
  against 0.263 $ for a full retranslation. Every edit is anchor-verified and revalidated, and any
  failure falls back to a full translation — a patch can only ever save money.
- **`--repair` covers what the hash cannot see**: the English never changed but the translation is
  wrong (headings left in English, say). It runs the validator on the stored file and turns its
  findings into a work order. Costs about half a `--force`, and exits free when nothing is wrong.

Only `title` and `description` count as translatable front matter. Changing `tags`, `date`,
`image`, `mainTag` or `review_date` does **not** trigger anything.

**Quality gate before every commit:** `yarn lint && yarn format:check && yarn build`.
There is no automated test suite for components — testing components means building and reviewing them visually.
