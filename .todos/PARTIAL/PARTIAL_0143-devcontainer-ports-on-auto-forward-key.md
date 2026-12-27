# 0143 — devcontainer.json : clé `onAutoForwardAction` probablement invalide

- **Priority**: Medium
- **Batch**: devcontainer-config
- **Depends**: —
- **Files**: `.devcontainer/devcontainer.json`

## Problème

`portsAttributes` des ports 3000 et 3001 utilise `onAutoForwardAction`. Le nom documenté par la spec devcontainer est `onAutoForward`. Les valeurs `openBrowser` (3000) et `silent` (3001) sont donc vraisemblablement ignorées.

## Risque

Le navigateur ne s'ouvre pas tout seul sur le blog, et le port 3001 notifie au lieu de rester silencieux. Faible impact, mais le fichier sert de modèle à l'article `.unpublished/devcontainer-tips` (astuce 13).

## Solution

Vérifier d'abord : Rebuild Container et observer si le navigateur s'ouvre sur 3000. Si non, renommer en `onAutoForward` dans les deux entrées et revérifier.

## Status — PARTIAL (2026-12-27)

### Done
- Clé renommée en `onAutoForward` pour les ports 3000 (`openBrowser`) et 3001 (`silent`). La référence containers.dev ne connaît que ce nom, et les deux valeurs y sont listées.

### Not done
- Observer le résultat : le navigateur s'ouvre sur 3000, aucune notification sur 3001.
  **Reason:** demande un Rebuild Container, à lancer depuis VS Code sur le poste.
