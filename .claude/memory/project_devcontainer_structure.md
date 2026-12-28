---
name: project-devcontainer-structure
description: "Structure et rôle de chaque fichier dans .devcontainer/ — scripts, wiring, points de montage"
metadata:
  node_type: memory
  type: project
  originSessionId: 6316ff08-57bd-46a0-9626-965801747012
---

## Structure `.devcontainer/`

```
.devcontainer/
  compose.yaml                  # service "docusaurus" + "languagetool" (profil Compose, éteint par défaut depuis le 2026-12-28 pour libérer ~1 Go)
  devcontainer.json             # config VS Code Dev Container
  devcontainer-lock.json
  docker-entrypoint.sh          # ENTRYPOINT du Dockerfile racine
  history/                      # .bash_history persisté (bind-mount depuis l'hôte)
  mkcert-ca/                    # CA mkcert locale, générée au boot, ignorée par Git
  scripts/
    interactive.sh              # LAUNCHER seul, sourcé dans .bashrc — ne contient plus aucune commande
    helpers/                    # une commande par catégorie du cheatsheet (TODO 0123)
      _cheatsheet.sh            # welcome() + le double awk qui parse @cat/@cmd/@desc
      server.sh                 # start, start_fr, static
      maintenance.sh            # build, upgrade, check, format
      metadata.sh               # tags, yaml, links
      ollama.sh                 # eli5, faq, questions
      anythingllm.sh            # ai-index (EN + FR), ai-search, ai-search-fr, ai-related
      ci.sh                     # run_ci, _run_ci_links
      translation.sh            # translate
```

Le launcher résout `helpers/` **relativement à lui-même** (`INTERACTIVE_SCRIPTS_DIR`), jamais en
dur. `welcome()` scanne
`"${INTERACTIVE_SCRIPTS_DIR}"/helpers/*.sh` — **tous** les modules, plus lui-même — et non plus son
seul `${BASH_SOURCE[0]}` comme avant l'éclatement, ce qui viderait le cheatsheet.

## Points de wiring

- **`docker-entrypoint.sh`** — seul fichier de `.devcontainer/` copié dans l'image (`COPY` dans `Dockerfile`, ré-inclus dans `.dockerignore`). Ne source plus `interactive.sh` depuis le 2026-12-27.
- **`.devcontainer/scripts/` n'est plus copié dans l'image** (2026-12-27) : le `COPY` invalidait les couches apt/gh/pip/Playwright à chaque édition d'un helper. Même raison pour `package.json`, copié seulement dans le stage `build`.
- **`scripts/post-create.sh`** (appelé par `postCreateCommand`) — yarn install, pre-commit, lien mémoire, taille de l'historique ; ajoute `source /opt/docusaurus/.devcontainer/scripts/interactive.sh` dans `/home/node/.bashrc` (pour les sessions bash interactives VS Code).
- **`devcontainer.json` `initializeCommand`** — crée `.devcontainer/history/` et `.devcontainer/history/.bash_history` sur l'hôte avant le build.
- **Bind-mount** : `.devcontainer/history/.bash_history` → `/home/node/.bash_history` (persistance de l'historique bash entre rebuilds).

- **Bind-mounts rw** : `~/.zsh/fns` et `~/tools` de l'hôte → `/home/node/…`, voir [[project-host-folders-mounted]].
- **Volume `claude-config`** (2026-12-24) → `/home/node/.claude`, avec `CLAUDE_CONFIG_DIR` pour que `.claude.json` y vive aussi : historique et connexion survivent aux rebuilds. Le `mkdir` de `.claude` dans `Dockerfile` donne à un volume neuf le bon propriétaire.

## Why: implication pour les renommages

Si `scripts/interactive.sh` est renommé ou déplacé, mettre à jour `scripts/post-create.sh` (et la ligne déjà écrite dans `~/.bashrc`). Test : `welcome all` liste toutes
les commandes (`bash -c 'source .devcontainer/scripts/interactive.sh; welcome all'`).

Voir [[feedback-file-rename-completeness]].
