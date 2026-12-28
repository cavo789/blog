---
paths:
  - ".devcontainer/**"
  - "Dockerfile"
  - ".dockerignore"
---

# Devcontainer shell commands (`interactive.sh`)

The 25 shell commands of the startup cheatsheet (`start`, `translate`, `run_ci`, …) are **not** in
`interactive.sh` itself — that file is only a launcher. One module per cheatsheet category:

```text
.devcontainer/scripts/
  interactive.sh          # launcher: resolves helpers/ relative to itself, sources it, exports, calls welcome
  post-create.sh          # one-time setup, called by postCreateCommand
  helpers/
    _cheatsheet.sh        # welcome() + the double awk that parses the @cat/@cmd/@desc annotations
    server.sh             # start, start_fr, static
    maintenance.sh        # build, upgrade, check, format
    metadata.sh           # tags, yaml, links
    ollama.sh             # eli5, faq, questions
    anythingllm.sh        # ai-index (EN + FR), ai-search, ai-search-fr, ai-related
    ci.sh                 # run_ci, _run_ci_build_sanity, _run_ci_links
    translation.sh        # translate
    library.sh            # library, gallery
```

A function that duplicates a yarn script should also be declared in `scripts/lib/cheatsheet-hint.mjs`,
so the scripts' own hints point at it.

Adding a command means adding it to the matching module with its three `# @cat` / `# @cmd` /
`# @desc` annotation lines — `welcome all` scans every module, so it appears in the cheatsheet on its
own — plus one `export -f` line in the launcher, which is the deliberate single list of the public
surface.

The file is sourced from `.bashrc` through the bind mount (line added by `post-create.sh`), so an edit is live
in the next shell. Nothing under `scripts/` is copied into the image: that would invalidate the
apt/gh/pip/Playwright layers on every edit. Fastest check after a change: `welcome all` lists every
command.

A new shell prints the everyday commands only. `# @level advanced`, between `@cmd` and `@desc`,
moves a command to `welcome all`; never drop its `@cmd` instead, `cheatsheet-hint.mjs` reads it.
Keep a `@desc` under 60 characters: a wrapped line makes the cheatsheet unreadable.
