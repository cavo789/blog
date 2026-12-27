# Plan d'exécution des TODO

> Généré par `/todos:plan` le 2026-12-27 — **ne pas modifier à la main**, ce fichier est régénéré
> depuis `.todos/*.md` à chaque exécution. Priorités et lots se déclarent dans les fichiers TODO.
>
> TODO ouverts : 18, dont 14 classés ci-dessous — Critical : 0 · High : 1 · Medium : 7 · Low : 6 · Verrouillés : 0
> Les 4 autres n'ont pas de numéro, `/todos:run` ne peut pas les traiter : voir « Anomalies ».
> Les batchs marqués `~` sont déduits, non déclarés.
> Un lot exige un chemin partagé, jamais un simple thème commun. Un TODO isolé est le cas normal :
> une session par TODO, `/clear` entre deux.

## Ordre recommandé

| # | Lot | Priorité | TODO | Prompt |
|---|-----|----------|------|--------|
| 1 | devcontainer-config | Medium | 4 | `/todos:run 0143 0145 0144 0146` |
| 2 | deploy-pipeline | Medium | 2 | `/todos:run 0091 0111` |

Le TODO isolé 0147 est le seul en priorité High : il passe avant les deux lots.

## Lots

### 1. devcontainer-config — Medium

**Contexte partagé :** `.devcontainer/devcontainer.json` — les quatre.

**Pourquoi ce lot :** les quatre TODO modifient ce même fichier.

**Prompt :** `/todos:run 0143 0145 0144 0146`

| Ordre | ID | Priorité | Titre | Dépend de |
|-------|----|----------|-------|-----------|
| 1 | 0143 | Medium | devcontainer.json : clé `onAutoForwardAction` probablement invalide | — |
| 2 | 0145 | Medium | devcontainer.json : tout ~/.ssh monté et clé privée référencée par GIT_SSH_COMMAND | — |
| 3 | 0144 | Low | devcontainer.json : socket Docker monté deux fois | — |
| 4 | 0146 | Low | devcontainer.json : thème clair imposé au lieu d'un profil VS Code personnel | — |

### 2. deploy-pipeline — Medium

**Contexte partagé :** `.github/workflows/deploy.yml` — les deux.

**Pourquoi ce lot :** 0111 reprend le sanity-check de `deploy.yml`, le workflow que 0091 modifie.

**Prompt :** `/todos:run 0091 0111`

| Ordre | ID | Priorité | Titre | Dépend de |
|-------|----|----------|-------|-----------|
| 1 | 0091 | Medium | Déploiement non atomique : aucun retour arrière possible | — |
| 2 | 0111 | Low | `run_ci build` n'a pas le sanity-check du build de deploy.yml | — |

## TODO isolés

Un `/todos:run NNNN` chacun, dans sa propre session, par priorité décroissante.

| ID | Priorité | Titre | Batch | Pourquoi hors lot |
|----|----------|-------|-------|-------------------|
| 0147 | High | Surveillance hebdomadaire des versions épinglées et des Dockerfiles publiés | freshness-tooling | seul membre de son batch |
| 0117 | Medium | Bloc « Testé avec / le » : rendre visibles les versions réellement utilisées | blog-article-header | seul membre de son batch |
| 0128 | Medium | Composant `<Meerkat>` pour illustrer les articles avec les 68 emojis | meerkat-mascot | seul membre de son batch |
| 0130 | Medium | Questions FR : imposer les verbes canoniques (titre déduit du nom de fichier) | content-quality | seul membre de son batch |
| 0133 | Medium | 1611 sidecars ELI5 et aucun garde-fou sur leur contenu | eli5-tooling | seul membre de son batch (dépend de 0131, terminé) |
| 0087 | Low | « Try it here » : exécuter l'outil de l'article dans la page — sous condition de pertinence | blog-playground | décision à prendre, `**Files**` à définir |
| 0108 | Low | Migrer `docusaurus.config.js` vers `docusaurus.config.ts` | unassigned | seul membre de son batch |
| 0129 | Low | `translate` : erreur EISDIR sur un dossier contenant `images/` (titre déduit du nom de fichier) | maintenance | seul membre de son batch |

## Partiellement faits — travail restant

Clos en `PARTIAL`. **Hors file** : `/todos:run NNNN` ne les atteint plus. Pour en relancer un, créer
un nouveau TODO avec ce qui reste.

| ID | Titre | Fichier |
|----|-------|---------|
| 0083 | « Ask my blog » : index de questions généré par Ollama au build | [PARTIAL_0083-ask-my-blog-question-index.md](PARTIAL/PARTIAL_0083-ask-my-blog-question-index.md) |
| 0088 | Commandes paramétrées : le lecteur saisit ses valeurs une fois, l'article s'adapte | [PARTIAL_0088-parameterized-commands.md](PARTIAL/PARTIAL_0088-parameterized-commands.md) |
| 0089 | Rendre visibles les fonctionnalités du site : la home ignore Map, FAQ et `⌘K` | [PARTIAL_0089-make-the-features-discoverable.md](PARTIAL/PARTIAL_0089-make-the-features-discoverable.md) |
| 0090 | PWA : rendre le blog installable | [PARTIAL_0090-pwa-installable.md](PARTIAL/PARTIAL_0090-pwa-installable.md) |
| 0095 | PWA : lecture hors ligne et service worker | [PARTIAL_0095-pwa-lecture-hors-ligne.md](PARTIAL/PARTIAL_0095-pwa-lecture-hors-ligne.md) |
| 0100 | Le texte des bannières d'articles devient illisible sur mobile | [PARTIAL_0100-banner-images-illegible-on-mobile.md](PARTIAL/PARTIAL_0100-banner-images-illegible-on-mobile.md) |
| 0107 | Câbler Playwright : tests smoke / hydratation sur le build statique | [PARTIAL_0107-cabler-playwright-build-statique.md](PARTIAL/PARTIAL_0107-cabler-playwright-build-statique.md) |
| 0124 | Déploiement progressif de la locale `/fr/` (suite de 0119) | [PARTIAL_0124-deploiement-progressif-de-la-locale-fr.md](PARTIAL/PARTIAL_0124-deploiement-progressif-de-la-locale-fr.md) |
| 0125 | AnythingLLM : indexer le corpus français | [PARTIAL_0125-anythingllm-french-workspace.md](PARTIAL/PARTIAL_0125-anythingllm-french-workspace.md) |
| 0132 | Les 1000 fichiers `files/` publiés ne sont vérifiés par rien | [PARTIAL_0132-lint-du-corpus-de-snippets.md](PARTIAL/PARTIAL_0132-lint-du-corpus-de-snippets.md) |
| 0135 | Le glossaire de traduction grandit par accident, et l'incohérence entre articles est invisible | [PARTIAL_0135-glossaire-incoherences-inter-articles.md](PARTIAL/PARTIAL_0135-glossaire-incoherences-inter-articles.md) |
| 0138 | Figer la baseline du lint de snippets, puis brancher la CI | [PARTIAL_0138-figer-la-baseline-du-lint-de-snippets.md](PARTIAL/PARTIAL_0138-figer-la-baseline-du-lint-de-snippets.md) |
| 0139 | Corriger les 156 warnings fixables du lint de snippets, puis durcir le gate | [PARTIAL_0139-corriger-les-warnings-fixables-du-lint-de-snippets.md](PARTIAL/PARTIAL_0139-corriger-les-warnings-fixables-du-lint-de-snippets.md) |
| 036 | Aucun outillage de lint/format en place malgré le mandat AGENTS.md | [PARTIAL_036-no-lint-tooling.md](PARTIAL/PARTIAL_036-no-lint-tooling.md) |
| 051 | `ProjectSetup` non rétrofité sur 3 articles qui créent plusieurs fichiers | [PARTIAL_051-projectsetup-underused-for-multi-file-creation.md](PARTIAL/PARTIAL_051-projectsetup-underused-for-multi-file-creation.md) |
| 059 | `StepsCard` sous-utilisé pour des listes d'étapes numérotées (2023-2024) | [PARTIAL_059-stepscard-retrofit-gap.md](PARTIAL/PARTIAL_059-stepscard-retrofit-gap.md) |
| 067 | Bugs de contenu divers nécessitant une décision de l'auteur | [PARTIAL_067-misc-content-bugs-needing-author-input.md](PARTIAL/PARTIAL_067-misc-content-bugs-needing-author-input.md) |
| 068 | Fonctionnalités natives Docusaurus 3.10 pertinentes pour le blog mais non activées | [PARTIAL_068-docusaurus-native-features-unused.md](PARTIAL/PARTIAL_068-docusaurus-native-features-unused.md) |
| 070 | Nouvelles séries à créer à partir des articles orphelins | [PARTIAL_070-nouvelles-series-articles-orphelins.md](PARTIAL/PARTIAL_070-nouvelles-series-articles-orphelins.md) |
| — | Reader review : outlook-vba-pdf | [PARTIAL_reader-outlook-vba-pdf.md](PARTIAL/PARTIAL_reader-outlook-vba-pdf.md) |
| — | Reader review : powerlevel10k_sandbox | [PARTIAL_reader-powerlevel10k_sandbox.md](PARTIAL/PARTIAL_reader-powerlevel10k_sandbox.md) |
| — | Reader review : vscode-jetbrains-font | [PARTIAL_reader-vscode-jetbrains-font.md](PARTIAL/PARTIAL_reader-vscode-jetbrains-font.md) |

## Anomalies

À corriger dans les fichiers TODO, puis relancer `/todos:plan`.

**Sans numéro, donc refusés par `/todos:run`** (ni `Priority`, ni `Files` ; seraient traités en Medium par défaut) :

- `freshness-docker-dive.md` : les chiffres de l'article `docker-dive` ne se reproduisent pas, verdict STALE.
- `freshness-docusaurus-ask-my-blog.md` : deux passages de l'article sont devenus faux, verdict STALE.
- `freshness-n8n-latest-ci-check.md` : l'article épingle n8n 2.x alors que la 3.x est stable ; à traiter avant le deuxième article de la série, selon le TODO.
- `reader-docusaurus-typo-report-component.md` : article à restructurer, verdict RESTRUCTURE.

**En-tête ou numéro à corriger :**

- `0129-translate-eisdir-images-folder.md` et `0130-questions-fr-verbes-canoniques.md` : métadonnées en front matter YAML au lieu du titre `# NNNN — titre` suivi de puces. Le parseur ne les lit pas ; priorité et batch ont été repris à la main dans ce plan.
- Numéros 0129 et 0130 déjà utilisés par `DONE/DONE_0129-blog-list-page-tag-filter.md` et `DONE/DONE_0130-drafts-preview-second-blog-plugin.md` : à renuméroter.
- `0111-run-ci-build-sanity-check.md` : `**Files**` cite `.devcontainer/scripts/interactive.sh`, mais `run_ci` se trouve désormais dans `.devcontainer/scripts/helpers/ci.sh`.
