# Freshness: n8n-latest-ci-check

**Detected:** 2026-12-26
**Article:** blog/2026/11/23/n8n-latest-ci-check/index.md
**Verdict:** STALE

## Finding

L'article épingle `n8nio/n8n:2.46.6`. n8n 3 est la version stable depuis la 3.4.1 (26 novembre 2026, trois jours après la publication) et la dernière version est la 3.7.6. Un lecteur qui suit l'article installe donc une version majeure de retard, dans le premier article d'une série.

Rien n'est cassé : la branche 2.x reçoit encore des correctifs (2.50.20 le 24 décembre 2026). Testé le 2026-12-26 sur 2.46.6 **et** 3.7.6, avec les fichiers de l'article :

| Étape | 2.46.6 | 3.7.6 |
| --- | --- | --- |
| `n8n import:workflow` de `latest-ci.json` | OK | OK |
| `n8n list:workflow` | OK | OK |
| `n8n execute --rawOutput` + le filtre `jq` de `run.sh` | OK | OK, même JSON |
| `n8n export:workflow --pretty` | OK | OK |

Les cinq nœuds utilisés ne figurent pas dans la liste des nœuds supprimés en 3.0.

**Non vérifié :** l'éditeur. Les libellés (*Build a workflow*, *Add first step…*, *Publish*, *Unpin*, les groupes *Core* / *Flow* / *Data transformation*) et les captures viennent de la 2.46.6.

## Source

- <https://docs.n8n.io/changelog/v30-breaking-changes> — liste officielle ; stable à partir de la 3.4.1
- <https://blog.n8n.io/n8n-v3-is-here/> — annonce de la version stable
- <https://github.com/n8n-io/n8n/releases> — dernières versions 3.x et 2.x

## Suggested action

1. Démarrer une 3.x sur un volume neuf et refaire le parcours de l'éditeur, clic par clic.
2. Corriger les libellés qui ont changé, refaire les captures concernées.
3. Passer `files/compose.yaml` à la version testée et ajouter une entrée `updates:`.
4. Ajouter une phrase pour ceux qui ont déjà installé la 2.x : consulter **Settings > Migration Report** avant de changer l'image.
5. À faire avant d'écrire le deuxième article de la série, pour que toute la série parte de la 3.x.
