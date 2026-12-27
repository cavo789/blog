# 0147 — Surveillance hebdomadaire des versions épinglées et des Dockerfiles publiés

- **Priority**: High
- **Batch**: freshness-tooling
- **Depends**: —
- **Files**: `scripts/watch-versions.mjs` (à créer), `scripts/lib/version-scan.mjs` (à créer), `scripts/lib/version-judge.mjs` (à créer), `scripts/.version-watch.json` (à créer), `.github/workflows/version-watch.yml` (à créer), `package.json`, `.claude/commands/freshness.md`, `CLAUDE.md`

## Problème

`/freshness` relit un article toutes les 26 semaines. Cela suffit pour un vieillissement lent, pas pour une rupture soudaine. Constaté le 2026-12-26 :

- **docling** (publié depuis 100 jours) : le Dockerfile de l'article **ne se construisait plus**. Docling était épinglé, mais pas sa dépendance `rapidocr`, dont la 3.10 a cassé l'import. La version épinglée était aussi touchée par des failles publiées en octobre.
- **n8n-latest-ci-check** (publié depuis 33 jours) : n8n 3 est devenu stable trois jours après la publication.

Raccourcir l'intervalle de relecture ne règle pas ces cas. Le corpus compte environ 89 Dockerfiles et 88 fichiers Compose sous `blog/**/files/` : trop pour un contrôle manuel, assez peu pour un script.

## Risque

Un lecteur suit l'article et bloque dès l'installation, ou installe une version avec une faille connue. L'auteur ne l'apprend que si quelqu'un le signale.

## Solution

Trois passes indépendantes. Les faits viennent toujours d'une API ou d'un build ; l'IA locale ne fait que trier.

**Aucune nouvelle commande dans la cheatsheet** (décision de l'auteur, 2026-12-27) : elle est déjà trop fournie pour être lue, une commande à taper chaque semaine serait oubliée. Le seul point d'entrée manuel est `/freshness`.

| Passe | Déclenchement |
| --- | --- |
| 1. Versions et failles | GitHub Action hebdomadaire, et au début de chaque `/freshness` |
| 2. Reconstruction | proposée par `/freshness` si la dernière date de plus de 30 jours |
| 3. Tri Ollama | `/freshness`, en local, sur les alertes des passes 1 et 2 |

### Passe 1 — Versions et failles (GitHub Action hebdomadaire, sans IA)

Relever les versions épinglées : `FROM image:tag`, `ARG *_VERSION=`, `image:` dans les fichiers Compose, `pip install paquet==x`. Puis interroger :

- Docker Hub / GHCR pour les tags, l'API GitHub pour les releases et les dépôts archivés ;
- `endoflife.date` pour les fins de support ;
- PyPI et `api.github.com/advisories` pour les failles.

Un `ARG` ne dit pas toujours de quel projet il parle : prévoir une petite table `ARG` → dépôt, et classer le reste en **non résolu**, compté et affiché, jamais ignoré en silence.

Ne signaler que les versions majeures, les failles et les fins de support. Une version mineure n'est pas une alerte.

L'Action tient à jour **une seule issue** GitHub, retrouvée par un label dédié : créée à la première alerte, modifiée seulement si la liste change, avec un commentaire pour les nouveautés (une simple modification du corps n'envoie pas de notification). Elle ne commite rien : l'issue est son seul état. Permissions limitées à `contents: read` et `issues: write`. Une API injoignable est signalée comme telle, jamais comptée comme « rien à signaler ».

### Passe 2 — Reconstruction des Dockerfiles (mensuelle, proposée par `/freshness`, sans IA)

Construire chaque Dockerfile publié et complet, sans cache. C'est la **seule** passe qui aurait détecté la panne de docling : la version épinglée, elle, n'avait pas bougé.

- Envoyer le contexte par `stdin`, jamais par bind mount (piège DooD).
- Réutiliser `scripts/lib/snippet-lint-dispatch.mjs` et `snippet-lint-normalize.mjs` pour écarter les extraits `.partN` et remplacer les `%%nom=valeur%%`.
- Un fichier qui dépend d'un contexte absent (`COPY`) est classé **non constructible**, pas en erreur.
- Limiter le parallélisme et le temps par image, vérifier l'espace disque avant de commencer, et ne supprimer que les images créées par le script (nom préfixé).
- Un premier échec est rejoué une fois, pour écarter une panne réseau.

### Passe 3 — Tri par l'IA locale (Ollama, lancée par `/freshness`, facultative)

Pour chaque alerte des passes 1 et 2, donner au modèle les notes de version ou le journal d'erreur, **avec** l'extrait de l'article, et demander un JSON contraint par schéma :

- `impact` : `aucun` | `à relire` | `cassant` ;
- `reason` : une phrase ;
- `quote` : la phrase des notes ou du journal qui le justifie, vérifiée mot pour mot par le script. Citation introuvable → verdict rejeté.

Ce que l'IA locale fait bien ici : lire de longues notes de version, repérer celles qui touchent une commande de l'article, résumer une erreur de build.

Ce qu'on ne lui demande **pas** : dire quelle est la dernière version, ou si un outil est abandonné. Sa connaissance est figée et elle répondrait avec assurance.

Partir de `scripts/lib/snippet-lint-judge.mjs` (TODO 0137), qui gère déjà le schéma, la disponibilité d'Ollama et la version du prompt. Même règle que là-bas : le verdict **trie**, il ne masque jamais une alerte et ne change pas le code de sortie. Ollama absent, `CI` ou `OLLAMA_DISABLE=1` → passe ignorée, les deux autres continuent.

### Résultat

- `scripts/.version-watch.json` : état **local** par fichier (version vue, dernière version, date et résultat du dernier build), pour distinguer ce qui est **nouveau** et savoir quand reproposer la passe 2.
- `/freshness` relance la passe 1 en local (gratuite, et sans dépendre de l'issue), propose la passe 2 si elle est due, trie avec Ollama, puis place les articles signalés en tête du lot, quel que soit leur âge.
- Deux scripts yarn pour l'Action et le dépannage : `yarn versions:check` (passe 1) et `yarn versions:build` (passe 2). Mentionnés dans `CLAUDE.md`, sans fonction shell ni annotation `@cmd`.

## Articulation avec l'existant

- **0137 (DONE)** juge si un fichier est obsolète *en soi* ; ici on compare à l'état réel du monde. Complémentaires.
- **0117** affiche au lecteur la version testée ; il pourra réutiliser le relevé de la passe 1, sans en déduire « testé ».
- **Dependabot** reste limité à `github-actions` : l'ouvrir au corpus produirait des pull requests qui changent une version sans relire l'article.

## Acceptance

- [ ] La passe 1 signale `n8nio/n8n:2.46.6` (version majeure) et `docling==2.127.0` (failles) sur une copie de test des fichiers d'avant correction
- [ ] La passe 2 échoue sur le Dockerfile docling d'avant correction et réussit sur la version actuelle
- [ ] Les versions non résolues et les Dockerfiles non constructibles sont comptés et listés
- [ ] Deux exécutions de suite sans changement n'affichent aucune nouvelle alerte
- [ ] L'Action, lancée à la main (`workflow_dispatch`), crée l'issue ; relancée sans changement, elle ne crée ni doublon ni commentaire
- [ ] `/freshness` propose la passe 2 si la dernière date de plus de 30 jours, et ne la lance pas sans accord
- [ ] La cheatsheet (`welcome`) affiche le même nombre de commandes qu'avant
- [ ] Avec `OLLAMA_DISABLE=1`, les passes 1 et 2 donnent les mêmes alertes et le même code de sortie
- [ ] Une citation inventée par le modèle est rejetée
- [ ] Aucun fichier sous `blog/` n'est modifié, et seules les images créées par le script sont supprimées
- [ ] `/freshness` place un article signalé en tête du lot
- [ ] `yarn lint && yarn format:check && yarn build` passent

## Status — PARTIAL (2026-12-27)

### Done

- Passe 1 : `yarn versions:check`. Sur les fichiers d'avant correction, `n8nio/n8n:2.46.6` (majeure) et `docling==2.127.0` (failles) sont signalés ; une seconde exécution n'affiche aucune nouvelle alerte.
- Passe 2 : `yarn versions:build`. Le Dockerfile docling d'avant correction échoue, l'actuel se construit. Les builds passent par un builder buildx temporaire, supprimé à la fin : aucune image n'est créée.
- Passe 3 : `--judge`. Une citation absente du texte est rejetée, ainsi qu'un verdict « sans impact » rendu sur un texte tronqué. Avec `OLLAMA_DISABLE=1`, mêmes alertes et même code de sortie.
- Issue unique (`scripts/lib/version-issue.mjs`, module ajouté) testée contre une fausse API GitHub : création, aucun doublon, commentaire pour les nouveautés, alertes conservées si une source ne répond pas, réouverture seulement s'il y a du nouveau.
- `/freshness` et `.claude/rules/scripts.md` mis à jour (les références des scripts ont quitté `CLAUDE.md` le même jour). Aucune commande ajoutée à la cheatsheet.

### Not done

- Lancer l'Action `Version watch` à la main (`workflow_dispatch`), deux fois : la première crée l'issue, la seconde ne change rien.
  **Reason:** GitHub ne propose le workflow qu'une fois poussé sur `main`.
- Constater sur une vraie session que `/freshness` place les articles signalés en tête du lot et demande l'accord avant la passe 2.
  **Reason:** la consigne est écrite, mais aucune session `/freshness` n'a été lancée depuis.
- Première reconstruction complète des Dockerfiles publiés (45 sont constructibles seuls).
  **Reason:** longue ; `/freshness` la proposera à la prochaine session.

### Écarts avec le TODO

- Une version LTS encore supportée (Ubuntu 24.04, MySQL 8.4) ne déclenche pas d'alerte de version majeure.
- Une version en fin de support ne produit qu'une alerte, pas une seconde pour la majeure.
