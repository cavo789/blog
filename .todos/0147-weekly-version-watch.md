# 0147 — Surveillance hebdomadaire des versions épinglées et des Dockerfiles publiés

- **Priority**: High
- **Batch**: freshness-tooling
- **Depends**: —
- **Files**: `scripts/watch-versions.mjs` (à créer), `scripts/lib/version-scan.mjs` (à créer), `scripts/lib/version-judge.mjs` (à créer), `scripts/.version-watch.json` (à créer), `package.json`, `.devcontainer/scripts/helpers/maintenance.sh`, `.devcontainer/scripts/interactive.sh`, `scripts/lib/cheatsheet-hint.mjs`, `.claude/commands/freshness.md`, `CLAUDE.md`

## Problème

`/freshness` relit un article toutes les 26 semaines. Cela suffit pour un vieillissement lent, pas pour une rupture soudaine. Constaté le 2026-12-26 :

- **docling** (publié depuis 100 jours) : le Dockerfile de l'article **ne se construisait plus**. Docling était épinglé, mais pas sa dépendance `rapidocr`, dont la 3.10 a cassé l'import. La version épinglée était aussi touchée par des failles publiées en octobre.
- **n8n-latest-ci-check** (publié depuis 33 jours) : n8n 3 est devenu stable trois jours après la publication.

Raccourcir l'intervalle de relecture ne règle pas ces cas. Le corpus compte environ 89 Dockerfiles et 88 fichiers Compose sous `blog/**/files/` : trop pour un contrôle manuel, assez peu pour un script.

## Risque

Un lecteur suit l'article et bloque dès l'installation, ou installe une version avec une faille connue. L'auteur ne l'apprend que si quelqu'un le signale.

## Solution

Trois passes indépendantes. Les faits viennent toujours d'une API ou d'un build ; l'IA locale ne fait que trier.

### Passe 1 — Versions et failles (hebdomadaire, sans IA)

Relever les versions épinglées : `FROM image:tag`, `ARG *_VERSION=`, `image:` dans les fichiers Compose, `pip install paquet==x`. Puis interroger :

- Docker Hub / GHCR pour les tags, l'API GitHub pour les releases et les dépôts archivés ;
- `endoflife.date` pour les fins de support ;
- PyPI et `api.github.com/advisories` pour les failles.

Un `ARG` ne dit pas toujours de quel projet il parle : prévoir une petite table `ARG` → dépôt, et classer le reste en **non résolu**, compté et affiché, jamais ignoré en silence.

### Passe 2 — Reconstruction des Dockerfiles (mensuelle, sans IA)

Construire chaque Dockerfile publié et complet, sans cache. C'est la **seule** passe qui aurait détecté la panne de docling : la version épinglée, elle, n'avait pas bougé.

- Envoyer le contexte par `stdin`, jamais par bind mount (piège DooD).
- Réutiliser `scripts/lib/snippet-lint-dispatch.mjs` et `snippet-lint-normalize.mjs` pour écarter les extraits `.partN` et remplacer les `%%nom=valeur%%`.
- Un fichier qui dépend d'un contexte absent (`COPY`) est classé **non constructible**, pas en erreur.
- Limiter le parallélisme et le temps par image, vérifier l'espace disque avant de commencer, et ne supprimer que les images créées par le script (nom préfixé).
- Un premier échec est rejoué une fois, pour écarter une panne réseau.

### Passe 3 — Tri par l'IA locale (Ollama, facultative)

Pour chaque alerte des passes 1 et 2, donner au modèle les notes de version ou le journal d'erreur, **avec** l'extrait de l'article, et demander un JSON contraint par schéma :

- `impact` : `aucun` | `à relire` | `cassant` ;
- `reason` : une phrase ;
- `quote` : la phrase des notes ou du journal qui le justifie, vérifiée mot pour mot par le script. Citation introuvable → verdict rejeté.

Ce que l'IA locale fait bien ici : lire de longues notes de version, repérer celles qui touchent une commande de l'article, résumer une erreur de build.

Ce qu'on ne lui demande **pas** : dire quelle est la dernière version, ou si un outil est abandonné. Sa connaissance est figée et elle répondrait avec assurance.

Partir de `scripts/lib/snippet-lint-judge.mjs` (TODO 0137), qui gère déjà le schéma, la disponibilité d'Ollama et la version du prompt. Même règle que là-bas : le verdict **trie**, il ne masque jamais une alerte et ne change pas le code de sortie. Ollama absent, `CI` ou `OLLAMA_DISABLE=1` → passe ignorée, les deux autres continuent.

### Résultat

- `scripts/.version-watch.json` : état par fichier (version vue, dernière version, date et résultat du dernier build), pour n'afficher que ce qui est **nouveau** depuis la dernière exécution.
- Une commande `versions` dans la cheatsheet : `versions` (passe 1 + tri), `versions build` (passe 2 + tri).
- `/freshness` lit ce fichier et place les articles signalés en tête du lot, quel que soit leur âge.

## À décider

- **Où l'exécuter ?** Une GitHub Action se lance seule chaque semaine mais n'a pas accès à Ollama. Proposition : commencer en local ; ajouter ensuite la passe 1 en Action si la commande est oubliée.
- **Seuil de bruit.** Ne signaler que les versions majeures, les failles et les fins de support. Une version mineure n'est pas une alerte.

## Articulation avec l'existant

- **0137 (DONE)** juge si un fichier est obsolète *en soi* ; ici on compare à l'état réel du monde. Complémentaires.
- **0117** affiche au lecteur la version testée ; il pourra réutiliser le relevé de la passe 1, sans en déduire « testé ».
- **Dependabot** reste limité à `github-actions` : l'ouvrir au corpus produirait des pull requests qui changent une version sans relire l'article.

## Acceptance

- [ ] La passe 1 signale `n8nio/n8n:2.46.6` (version majeure) et `docling==2.127.0` (failles) sur une copie de test des fichiers d'avant correction
- [ ] La passe 2 échoue sur le Dockerfile docling d'avant correction et réussit sur la version actuelle
- [ ] Les versions non résolues et les Dockerfiles non constructibles sont comptés et listés
- [ ] Deux exécutions de suite sans changement n'affichent aucune nouvelle alerte
- [ ] Avec `OLLAMA_DISABLE=1`, les passes 1 et 2 donnent les mêmes alertes et le même code de sortie
- [ ] Une citation inventée par le modèle est rejetée
- [ ] Aucun fichier sous `blog/` n'est modifié, et seules les images créées par le script sont supprimées
- [ ] `/freshness` place un article signalé en tête du lot
- [ ] `yarn lint && yarn format:check && yarn build` passent
