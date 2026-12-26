---
name: project-host-folders-mounted
description: "~/tools et ~/.zsh/fns de l'hôte sont accessibles dans le devcontainer via /home/node/tools et /home/node/.zsh/fns — les vrais fichiers dont parlent les articles"
metadata:
  type: project
---

Deux dossiers de l'hôte de Christophe sont montés en lecture-écriture dans le devcontainer :

| Hôte (et articles) | Devcontainer |
| --- | --- |
| `~/tools` | `/home/node/tools` |
| `~/.zsh/fns` | `/home/node/.zsh/fns` |

**Why:** les articles parlent de `~/tools/<outil>/` et `~/.zsh/fns/` ; ces montages (`~/.zsh/fns` le 2026-12-24, `~/tools` le 2026-12-26) donnent accès à l'installation réelle de Christophe.

**How to apply:**

- Quand un article cite `~/tools/…` ou `~/.zsh/fns/…`, aller lire le vrai fichier sous `/home/node/…` au lieu de le supposer ou de le demander.
- Dans les articles, toujours écrire `~/tools` et `~/.zsh/fns`, jamais `/home/node/…`.
- Ce sont les **vrais** fichiers, hors du repo du blog : toute modification est immédiate sur l'hôte et sans filet git.
- `docker run -v` lancé depuis le devcontainer résout les chemins sur l'hôte, voir [[project-dood-bind-mount-trap]].

Montages déclarés dans `.devcontainer/devcontainer.json`, voir [[project-devcontainer-structure]].
