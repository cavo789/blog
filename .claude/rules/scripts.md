---
paths:
  - "scripts/**"
  - ".devcontainer/scripts/helpers/**"
  - "static/img/index.php"
---

# Scripts — what each one does and its traps

`scripts/` holds Node.js utilities:

- `list-posts.mjs` — powers `yarn posts`: the live article catalog, filterable. Use it instead of
  scanning `blog/` or keeping a list by hand.
- `internal-link-opportunities.mjs` — powers `yarn links:audit` / `yarn links:check`.
- `generate-eli5.mjs` / `bulk-eli5.mjs` / `check-eli5-freshness.mjs` — ELI5 snippet annotations,
  generated through the **Anthropic API** (`ANTHROPIC_API_KEY`) by default. `--backend ollama`
  swaps in the local model (`lib/eli5-backend.mjs`, the only place that differs between the two):
  free, no key, grammar-constrained, and — measured on 30 snippets × 2 locales — factually
  accurate, at the same volume and coverage. What it does not do is obey the prompt's *skip*
  list: it annotates self-evident imports, explains to a peer rather than to a junior, and its
  coverage swings run to run (4 runs on one 22-line file: 2, 2, 3 and 5 annotations). So it is
  for iterating on the prompt, never for publishing (bench in TODO 0131). It writes the real
  sidecar, exactly like the paid backend — the safety net is **provenance, not refusal**:
  `check-eli5-freshness.mjs` has a third pass that lists every published sidecar whose `model` is
  not a `claude-*` one, and fails `--strict` on it. That pass is what makes the local backend safe
  to use, because `sourceHash` cannot see the problem: the source never changed, so a locally
  regenerated sidecar reads as perfectly fresh. Regenerating one properly is `eli5 <file> --force`,
  the command the checker prints.
  `hashSource()` is backend-independent, so switching never invalidates an existing sidecar.
  Bare `eli5` prints its help — the corpus-wide run is `eli5 --all`. The checker answers
  two questions: **freshness** (walk the sidecars, compare each recorded hash to its source) and
  **coverage** (walk the published `<Snippet source>` and report the ones with no sidecar at all).
  Only the first half existed until 2026-09-18, which is why two articles shipped un-annotated
  through every pre-commit run — a sidecar that does not exist appears in no `git ls-files`
  listing. A snippet deliberately left unannotated carries `{"excluded": true}` as its sidecar;
  `lib/i18n-eligibility.mjs` honours that marker too, so the refusal is never resurrected in `fr`.
- `eli5-judge.mjs` + `lib/eli5-verdict.mjs` — `eli5 judge` (TODO 0133): asks Ollama whether each
  ELI5 text is **true of its code** (`ok` / `wrong` / `vague`), summary and lines separately, both
  locales. The verdict is stored in the sidecar's `judge` field, the only one it writes; its hash
  covers code + texts, so an unchanged sidecar is never judged twice and a regenerated one loses
  its verdict. It lists suspects (`eli5 judge --report`) and **never regenerates**: read the reason
  first, the judge can be wrong. Bumping `JUDGE_PROMPT_VERSION` re-judges the whole corpus (1 h 40).
- `lint-snippets.mjs` + `lib/snippet-lint-{normalize,dispatch,judge}.mjs` — the two-pass lint of
  the ~1000 published `blog/**/files/`. **Pass 1** (`snippets`) runs 6 linters in containers fed by
  stdin — never a bind mount, because of the DooD trap — and is blocking on `error`. **Pass 2**
  (`snippets judge`, TODO 0137) is an Ollama judge for the class no linter sees: a file that is
  perfectly valid and simply obsolete (`docker-compose` v1, `apt-key add`, `MAINTAINER`). It is
  opt-in, ~1.4 h over the corpus, `severity: "suggestion"`, and **never affects the exit code** —
  a verdict is a proposal to read. The two passes are independent: each carries its own hash in
  `scripts/.snippet-lint.json`, and pass 2 additionally re-runs on a `JUDGE_PROMPT_VERSION` bump, so
  editing the prompt costs a judge sweep and never a 447-container one. Absent Ollama, `CI` or
  `OLLAMA_DISABLE=1` → pass 2 skips and pass 1 continues.
- `watch-versions.mjs` + `lib/version-{scan,build,judge,issue}.mjs` — the version watch (TODO 0147):
  what broke **around** a published article since it was written. `yarn versions:check` compares the
  pinned versions of `blog/**/files/` with upstream (a few seconds, no model) and reports new
  majors, vulnerabilities, ends of support and archived repositories, never a minor.
  `yarn versions:build` rebuilds the published Dockerfiles in a throwaway buildx builder, so no
  image is created and only its own cache is removed; it is the only pass that sees an unpinned
  dependency break a pinned tool. **No cheatsheet command, on purpose**: `/freshness` runs the
  check, proposes the rebuild every 30 days and adds `--judge` (Ollama: orders the alerts, never
  hides one, never changes the exit code). The weekly `version-watch.yml` Action keeps one issue up
  to date. `scripts/.version-watch.json` is local and git-ignored. An old version kept on
  purpose goes in `scripts/version-watch-ignore.json` (subject, version, kinds, files, reason): the
  rule covers those files and kinds only, and the count stays visible in the issue. An `ARG *_VERSION` the script
  cannot tie to a project is listed as not resolved: add it to `ARG_PROJECTS` in `version-scan.mjs`.
- `lib/snippet-scan.mjs` — the single implementation of "find every `<Snippet>`/`<Terminal>`
  `source=` in the corpus", shared by `check-snippet-sources.mjs` and the coverage pass above.
  The part that must not be re-hand-rolled is `blankOutCodeSpans`: several articles **document**
  the component inside backticks, and a scan that counts those reports 15 dangling references on
  a corpus that has zero.
- `library-sort.mjs` + `lib/library-{index,vision}.mjs` — the `library` command. Sorts the image
  library with **local AI only**: Ollama vision (`code-quality`, ~8 s/image) names, tags (EN+FR)
  and files each image under `static/img/library/<category>/`, rembg (container, stdin) cuts
  `sticker`s out to transparent PNG. Sources: `.library/inbox/`, unindexed `library/` files, and
  the unreferenced subfolders of `static/img/meerkat/` — whose **root and `emojis/` stay put**
  (`/map` reads `emojis/` whole). Duplicates = dHash pre-selection **and** a local pixel-diff
  test, because a variant (same scene, other score) is not a duplicate. Moves from `meerkat/`
  get 301s in `static/img/meerkat/.htaccess`. The search lives in `static/img/index.php`
  (client-side over `index.json`; GET/HEAD only, `q` whitelisted to 30 chars); test it with
  `gallery`, since the dev server never runs PHP.
- `generate-icon-bundle.mjs` — icon bundle.
- `lib/anythingllm.mjs` — vector search against the local AnythingLLM workspaces (`blog`,
  `blog-fr`), **no chat model involved**. Three optional consumers: the specificity marks of
  `questions review` (●/◐/○, `g`, `--generic`), the *meaning* signal of `links:check`, and
  `ai-related.mjs` (used by `/suggestions:add`). `connect()` returns null under `CI`, with the
  container stopped or with `ANYTHINGLLM_DISABLE=1` — every consumer must then behave exactly as
  without it. The indexer's state file is not proof an article is searchable (a failed
  vectorization is still recorded): check that it comes up for its own title. The embedder
  (`mxbai-embed-large`) is English-trained — French marks run about 2.5× noisier.
- `generate-questions.mjs` — "Ask my blog" questions through **Ollama directly**, not AnythingLLM:
  `code-quality` (muse-glimmer-1.5:30b since 2026-12-23, thinking, ≈ 45 s/article) for both
  locales — the tier was chosen, on the previous model (qwen3.8:27b, ≈ 30-36 s), by a blind
  bench on 2026-09-23 over `code-fast`, `think: false` and `task-tiny` (which collapses on long
  articles). Since 2026-12-28 French sends `think: "medium"` (≈ 15-25 s, same quality), English
  keeps the model's default level (`medium` covered fewer headings). The prompt forbids giving the
  answer in the question ("change the default shell", never "… with chsh -s /usr/bin/zsh").
- `lib/cheatsheet-hint.mjs` — every "fix it with…" line a script prints goes through its `cmd()`,
  so the hint names the cheatsheet function (`questions --force <file>`) rather than the yarn
  script underneath it. It falls back to `yarn <script>` when no **exactly equivalent** function
  exists, and reads availability from the helpers' own `# @cmd` annotations — renaming a function
  restores the yarn wording instead of advertising a command that is gone. Under `CI` it always
  prints the yarn form: `helpers/` is in the checkout there too, but no runner sources it.
