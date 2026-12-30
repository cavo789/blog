---
name: feedback_shell_help
description: Toute fonction shell ai-* doit avoir --help pédagogique + aide courte au lancement nu, et rester synchrone entre l'article et ~/.zsh/fns
metadata:
  type: feedback
---

Chaque fonction `ai-*` a un `--help` pédagogique (lecteur « John Doe ») et une aide très courte quand on la lance sans argument. Une fonction sans argument obligatoire (`ai-commit`, `ai-review`, …) exécute son travail, précédé d'une ligne d'explication sur stderr.

**Why:** demande du 2026-12-26 : un simple « Usage: … » n'explique pas ce que fait le script.
**How to apply:** pour toute nouvelle fonction, reprendre le modèle `_ai_<nom>_help [short]` des fichiers existants ; modifier à la fois `files/` de l'article et `/home/node/.zsh/fns` (voir [[project_host_folders_mounted]]). `ai-translate` n'a plus qu'une version, celle de `ollama-ai-docs` (brouillon `ollama-ai-translate` fusionné le 2026-12-30), identique à la copie locale.
