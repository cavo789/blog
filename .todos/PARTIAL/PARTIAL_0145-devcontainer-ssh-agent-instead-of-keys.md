# 0145 — devcontainer.json : tout ~/.ssh monté et clé privée référencée par GIT_SSH_COMMAND

- **Priority**: Medium
- **Batch**: devcontainer-config
- **Depends**: —
- **Files**: `.devcontainer/devcontainer.json`

## Problème

`mounts` monte tout `${localEnv:HOME}/.ssh` (lecture seule) et `containerEnv.GIT_SSH_COMMAND` force `ssh -i /home/node/.ssh/id_ed25519_yahoo`. Les clés privées sont donc lisibles par chaque extension et chaque script du container (Claude Code, Copilot, hooks pre-commit, dépendances npm…). Le projet contredit l'astuce 6 de l'article `.unpublished/devcontainer-tips`.

## Risque

Exfiltration possible d'une clé privée par n'importe quel code tiers exécuté dans le container (supply chain npm notamment).

## Solution

Passer par le transfert d'agent SSH de VS Code : ne monter que `~/.ssh/config` (et éventuellement `known_hosts`) en lecture seule, retirer `GIT_SSH_COMMAND` et sélectionner la clé via `IdentityFile` + `IdentitiesOnly` dans `~/.ssh/config` côté hôte, avec la clé chargée dans l'agent. Vérifier `git push` et `ssh-add -l` dans le container, ainsi que le déploiement (`docusaurus-github-actions-ssh-deploy` n'est pas concerné, il tourne en CI).

## Status — PARTIAL (2026-12-27)

### Done
- `~/.ssh` n'est plus monté en entier. Seuls `config` et `known_hosts` le sont, en `:ro`, depuis `compose.yaml` : avec Docker Compose, la CLI devcontainer ignore le `readonly` de `mounts` (le dossier était en réalité monté en lecture-écriture).
- `initializeCommand` crée les deux fichiers sur l'hôte s'ils manquent, et l'image crée `~/.ssh` en `700` pour `node`.
- `GIT_SSH_COMMAND` était déjà retiré (commit 8b3b8d56).

### Not done
- Charger la clé GitHub dans un agent SSH côté WSL, puis vérifier `ssh-add -l` et `git push` dans le container après un Rebuild Container.
  **Reason:** aucun agent n'était transféré dans le container le 2026-12-27, et l'agent vit sur le poste. Sans lui, `git push` échoue depuis le container.
- `known_hosts` est en lecture seule : un nouvel hôte s'ajoute depuis le poste (github.com y est déjà).
