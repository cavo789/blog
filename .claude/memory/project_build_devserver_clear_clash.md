---
name: project-build-devserver-clear-clash
description: "yarn clear (start, run_ci build) efface .docusaurus/ ET .docusaurus-dev/ ; safe_build.sh ne l'appelle plus depuis le 2026-12-27"
metadata:
  node_type: memory
  type: project
  originSessionId: 2831be86-f031-44cb-999e-2dd1a5feac50
  modified: 2026-09-18T16:08:28.162Z
---

`yarn clear` efface **les deux** dossiers de codegen : `.docusaurus/` (les builds) et
`.docusaurus-dev/` (le serveur de dev toujours actif), plus `node_modules/.cache`. La fonction
`start` et `run_ci build` l'appellent encore. `.claude/scripts/safe_build.sh` ne l'appelle plus
depuis le 2026-12-27 : il est isolé (`.docusaurus-verify`, `build-verify/`).

- lancer `run_ci build` pendant que le serveur de dev tourne **tue le serveur** ;
- lancer `start` pendant un build efface les caches webpack que ce build utilise.

**Why:** les deux symptômes ressemblent à un bug de code (« site ne répond plus », erreurs ENOENT en
plein build) alors que c'est une collision de `yarn clear`.

**How to apply:** ordre imposé — build d'abord, relance du serveur ensuite. Prévenir les sessions
voisines avant (voir [[feedback-dev-server-restart]]) ; en multi-session, attendre la fin du build du
voisin avant tout `clear`. Ne jamais tester `pgrep -f "docusaurus build"` dans une boucle d'attente
sans filtrer : le shell qui attend porte le motif dans sa propre ligne de commande et se voit
lui-même — c'est le piège déjà documenté en tête de `safe_build.sh`. Voir aussi
[[project-devcontainer-structure]].
