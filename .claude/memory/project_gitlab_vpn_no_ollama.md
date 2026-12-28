---
name: project-gitlab-vpn-no-ollama
description: "GitLab = bureau, derrière un VPN qui coupe le réseau privé, donc jamais GitLab et Ollama en même temps chez l'auteur"
metadata:
  type: project
---

L'auteur utilise GitLab au bureau, à travers un VPN. Une fois le VPN lancé, il n'a plus accès à son réseau privé, donc plus à Ollama (dit le 2026-12-28).

**Why:** toute idée ou fonction « GitLab + Ollama » est inutilisable pour lui et ne peut pas être présentée comme son quotidien.
**How to apply:** pour un outil CI + IA locale, partir de GitHub Actions (ce blog) et garder GitLab en variante. Refusés le même jour : relecture de merge requests par Ollama en CI, et un article dédié à Forgejo (GitHub gratuit suffit ; labo jetable dans l'idée Renovate). Voir [[project-article-proposals]].
