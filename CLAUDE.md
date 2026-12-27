# CLAUDE.md

This file provides guidance to Claude Code when working with code in this repository.

## What this repo is

A personal technical blog powered by **Docusaurus 3.x**, written by Christophe Avonture (cavo789).
Topics: Docker, WSL, Bash, PHP, development tools, AI/Ollama, VS Code, and more.
Blog content is authored in American English; conversation with Claude can be in French.

**The site is bi-locale since 2026-09-16**: `en` is the default, `fr` is served under `/fr/`.
French articles are AI translations living in `i18n/fr/`, never hand-authored there. Anything
that touches a URL, a route or a path is affected — read `.claude/rules/i18n-locale-safety.md`
before editing a plugin, a theme component or `docusaurus.config.js`.

The repo contains three kinds of Dockerfiles:

- `Dockerfile` at the repo root — the **only image that actually runs this project** (`docker compose build docusaurus`, image tag `blog-docusaurus:development`).
- `blog/**/Dockerfile*` and `.unpublished/**/Dockerfile*` — **article example files**, never to be optimized by default.

## Commands

```bash
yarn start              # dev server on http://localhost:3000
yarn build              # full build — catches MDX compile errors and broken internal links
yarn lint               # ESLint (JS) + Stylelint (CSS)
yarn format             # Prettier auto-fix
yarn format:check       # Prettier dry-run
yarn --silent posts     # list articles (--tag, --series, --search, --since, --drafts, --stats)
yarn links:audit        # corpus-wide internal-link opportunities (stats mode)
yarn links:check <path> # internal-link check for one article
yarn translate <path>   # translate ONE article (low-level; prefer the `translate` function below)
yarn translate:check    # translation freshness: fresh / minor / stale, per article
yarn translate:plan <p> # what a `translate <p>` run would do and cost — offline, spends nothing
yarn translate:terms    # cross-article terminology audit of the FR corpus — lexical, no API
yarn eli5               # generate ELI5 summaries (prefer the `eli5` cheatsheet function)
```

### Translating articles

Use the `translate` shell function (`translate <article or folder>`, `--force`, `--repair`), not
`yarn translate`. It calls the paid API: `yarn translate:plan <path>` is free and says what a run
would do and cost. Details: `.claude/rules/translation.md`.

### Dev server — never manage it directly

`docker-entrypoint.sh` already starts Docusaurus in the background on container boot
(`HTTPS=true SSL_CRT_FILE=... SSL_KEY_FILE=... yarn start --host 0.0.0.0 --port 3000 &`), and
`postStartCommand` in `devcontainer.json` blocks until `https://localhost:3000/` answers. That
process is what the user's browser is already pointed at.

**Never run `yarn start`, `yarn docusaurus start`, or kill whatever is on port 3000 via the Bash
tool.** Doing so kills the entrypoint's correctly-configured HTTPS server; a bare re-launch comes
back as plain HTTP bound to `localhost` only, so the browser's TLS handshake then fails silently
("site not responding") even though something is listening on the port.

If the dev server genuinely needs a restart (stale cache, crash, port conflict), use the `start`
function from `.devcontainer/scripts/interactive.sh` — it kills whatever holds port 3000, clears
the cache, and restores the exact `HTTPS`/`SSL_CRT_FILE`/`SSL_KEY_FILE`/`--host 0.0.0.0`
invocation: `bash -c 'source .devcontainer/scripts/interactive.sh; start'`.

## Git workflow

Work and commit directly on `main`: never create a feature branch or a pull request unless asked.
This does not change when to commit or push: only on request.

## Architecture

### Blog content

```text
blog/YYYY/MM/DD/<slug>/
  index.md          # or index.mdx — the article
  images/           # co-located assets (screenshots, diagrams)
  files/            # co-located code snippets shown via <Terminal source="./files/x.txt">
.unpublished/<slug>/
  index.md          # draft (frontmatter: draft: true) — not published
```

Frontmatter key fields: `slug`, `title`, `description`, `date`, `authors`, `tags`, `mainTag`,
`image`, `draft`, `series`, `seriesOrder`, `ai_assisted`, `updates`, `review_date`.

`draft: true` works in **both** locations. Under `blog/` it means "ready, awaiting the go":
visible in `yarn start`, absent from the production build, listings, RSS and sitemap — so the
article can be committed and pushed, then published later by deleting the single line.
`.unpublished/` is for drafts not yet worth committing to the blog tree at all.
The two plumbing pieces that make this work are `plugins/frontmatter-loader/` and the
`require.context` call in `src/components/Blog/utils/posts.ts` — read their comments before
touching either.

Tags must exist in `blog/tags.yml`; authors must exist in `blog/authors.yml`.

### Internationalization (`i18n/`)

`i18n/fr/` mirrors `blog/` and `src/pages/`; assets stay with the English source. A missing
translation **falls back to English**, so a `/fr/` route existing proves nothing. Never translate
`slug`, `series`, `tags` or `date`. Verify a build with
`.claude/scripts/safe_build.sh <logfile>`: both locales, into `build-verify/`, dev server untouched. Details: `.claude/rules/i18n-architecture.md`.

### Components

- **`src/components/Blog/`** — blog-domain components (`AlertBox`, `PostCard`, `RelatedPosts`,
  `SeriesCards`, `SeriesPosts`, `Tags`, `Updated`, `OldPostNotice`, `AuthorCard`, `LatestPosts`, …).
  Used by the swizzled `BlogPostItem` theme and by MDX authors.
- **`src/components/`** — generic UI primitives (`Card`, `Terminal`, `Snippet`, `StepsCard`,
  `Trees`/`Folder`/`File`, `TLDR`, `Highlight`, `Details`, `Columns`, `BrowserWindow`,
  `Prerequisite`, `InteractiveCode`, `TriedIt`, `Reaction`, `Bluesky`, `DownloadButton`, …).
  Reusable in any MDX file.

All components: functional, no class components. TypeScript is preferred starting today — new
components are `.tsx`, not `.js`/`.jsx`. Existing JS components are migrated gradually, one at a
time (tracked in `.todos/`); there's no rush and no big-bang rewrite.
Styling: CSS Modules (`styles.module.css`) + Infima variables — no hardcoded hex except where
a token's source of truth requires it (documented via `/* stylelint-disable color-no-hex */`).
Global registration in `src/theme/MDXComponents.js` — usable in MDX without import.
Governance rules in `AGENTS.md` — treat as binding.

### Scripts

`scripts/` holds the Node.js and Bash utilities behind the yarn scripts and shell functions (links,
ELI5, questions, snippet lint, image library, AnythingLLM search). What each does, and its traps:
`.claude/rules/scripts.md` — read it before running or editing one.

### Devcontainer shell commands

One module per category in `.devcontainer/scripts/helpers/`, loaded by `interactive.sh`. `welcome`
prints the everyday commands, `welcome all` every one. Adding or renaming one:
`.claude/rules/devcontainer-shell.md`.

### TODO backlog

`.todos/` flat backlog, `NNNN-slug.md` naming (4 digits).
Status subfolders: `DONE/`, `PARTIAL/`, `BLOCKED/`, `WONT_DO/`.
Language: **French** (private, never published).
Format and numbering: **`todo-authoring`** skill — load it before writing any TODO.

`0000-slug.md` files are the exception: standing aggregates, never processed by `/todos:run` or ranked by
`/todos:plan`. `0000-suggestions-articles-a-publier.md` is the article-idea backlog — maintained by
`/suggestions:add` (append) and `/suggestions:write` (pick + draft + delete the idea), distinct
from `0000-freshness-journal.md`/`0000-reader-review-journal.md` which are pure logs.

### Auto-memory

`.claude/memory/` — Claude's persistent session memory (conventions, writing style, …).
These files are loaded at conversation start; run `/refresh` to update them after publishing posts.

## Agents, commands, skills, rules — how they connect

- **Agents** (`.claude/agents/`): read-only reviewers, reached through a `/review:*` command.
- **Commands** (`.claude/commands/`): what the author types; a review command wraps its agent.
- **Skills** (`.claude/skills/`): methodologies, loaded by context or by a command/agent.
- **Rules** (`.claude/rules/`): loaded when a file matching their `paths:` is opened with the Read
  tool; `cat`/`sed` through Bash does not reliably load them. **Before modifying an article, a
  plugin or a component, open it with Read at least once.** Each names its
  sibling skill, if any. Reference detail belongs here, not in this file, which every request pays for.

`agents/reader-first-docs-reviewer.md` (README, CONTRIBUTING) has no command yet; `/review:reader`
covers blog articles only.

## OCI image labels (for `/review:docker`)

| Label                               | Value               |
| ----------------------------------- | ------------------- |
| `org.opencontainers.image.vendor`   | `cavo789`           |
| `org.opencontainers.image.licenses` | `MIT`               |
| `org.opencontainers.image.authors`  | `no-reply@gmail.com` |
