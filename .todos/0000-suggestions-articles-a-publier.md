# Suggestions d'articles à publier

Backlog d'idées d'articles, distinct des TODOs "code" habituels : ce fichier n'est **pas** traité
par `/todos:run` ni listé par `/todos:plan` (exclu comme les journaux `0000-*.md`). Il vit tant qu'il y a
des idées, et n'est jamais archivé dans `DONE/`/`PARTIAL/` — une idée quitte le fichier dès que son draft
existe.

**Maintenu par** [`/suggestions:add`](../.claude/commands/suggestions/add.md) (ajoute une idée),
[`/suggestions:write`](../.claude/commands/suggestions/write.md) (choisit une ou plusieurs idées,
rédige le draft dans `.unpublished/`, puis **supprime** l'idée de ce fichier) et
[`/suggestions:iterate`](../.claude/commands/suggestions/iterate.md) (même chose, en autonomie, pour
toutes les idées). Peut aussi être édité à la main.

Une idée rédigée est supprimée, pas cochée : le draft fait foi, et ce fichier ne contient donc que
des idées encore à écrire.

## Statut

Le pipeline `.unpublished/` contient déjà une cinquantaine de drafts — le goulot est la publication,
pas l'idéation. Les idées ci-dessous restent donc à l'état de **proposition**, sans contenu rédigé,
jusqu'à ce qu'une soit explicitement choisie via `/suggestions:write`.

## Idées

### Série « Automate your tasks with n8n » (suite de `n8n-latest-ci-check`)

Chaque article part du workflow *Latest CI* construit dans le n°1 et y ajoute une pièce.

- **n8n : l'alerte sur le téléphone** — brancher la branche `true` du *If* sur ntfy / Telegram / e-mail (credentials dans l'UI).
- **n8n : recevoir les webhooks GitHub et GitLab** — le workflow `CI alerts` (normalise GitHub + GitLab, déjà écrit : `.unpublished/n8n-everyday/files/ci-alerts.json`, retiré de l'article n°1 avec sa démo) branché pour de vrai ; exposition HTTPS, `WEBHOOK_URL`, authentification du nœud Webhook.
- **n8n + Ollama** — nœuds Ollama de n8n : résumé RSS matinal, tri de mails, explication d'un log en échec ; lien avec la série « Ollama daily use ».
- **n8n : surveiller sa machine** — Schedule + contrôle disque / conteneur, alerte.
- **n8n : workflows dans Git** — export/import JSON, `n8n import:workflow`, une instance reconstruite à l'identique.
- **n8n au quotidien** — la fonction shell `n8n` (up/stop/logs/status) retirée de l'article n°1, déjà écrite et testée bash + zsh : `.unpublished/n8n-everyday/files/n8n.sh`.

### n8n : être prévenu quand un workflow échoue

- Un seul workflow d'erreur (nœud *Error Trigger*) partagé par tous les autres : nom du workflow, nœud fautif, message, lien vers l'exécution. Le reste de l'article : relance automatique d'un nœud et choix « continuer malgré l'erreur ».
- Série « Automate your tasks with n8n ». L'article n°1 dit seulement que l'échec se lit après coup dans *Executions* ; ici, n8n vient le dire.
- À placer juste après « l'alerte sur le téléphone », dont il réutilise le canal. Libellés à vérifier sur n8n 3.x.

### n8n : lancer mes scripts de l'hôte via SSH

- Le nœud *SSH* exécute un script de la machine hôte depuis le conteneur n8n : sauvegarde, `ai-standup` chaque lundi matin, `yarn links:audit`. La planification et l'historique viennent de n8n, la logique reste dans le script.
- Clé dédiée et limitée à une commande (`command=` dans `authorized_keys`) plutôt qu'un accès complet au shell.
- Pont entre les séries n8n, SSH et « Ollama daily use » ; aucun article ne relie n8n aux scripts existants. Piège à tester : une session SSH non interactive ne charge pas `~/.zshrc`, donc pas les fonctions `~/.zsh/fns`.

### Ollama structured outputs — du JSON garanti plutôt que du texte à découper

- Le paramètre `format` de l'API reçoit un schéma JSON ; démonstration avant/après en `curl` + `jq`, puis en Python.
- Cas réels du dépôt : `scripts/suggest-tags.mjs`, `generate-questions.mjs` et `eli5-judge.mjs` l'utilisent déjà. À l'inverse, `ai-data` demande encore un format texte `COMMAND ||| description` : bon candidat à convertir dans l'article.
- Série « Ollama daily use ». Aucun article n'explique le mécanisme ; plus proche : `ollama-ai-data` (0,72). Préciser la limite : le schéma garantit la forme, pas la justesse.

### Benchmarker ses modèles Ollama sur ses propres tâches

- Construire un petit banc d'essai : prompts figés tirés du vrai travail, graines fixes, notation mécanique, historique daté. La matière existe : `~/tools/ollama/benchmarks/` (7 prompts, `RUBRICS.md`, `history.md`).
- Recouvrement partiel avec `ollama-modelfiles`, qui donne les scores et conseille de comparer « avec les mêmes questions » sans montrer comment. Cet article est ce « comment » ; lien réciproque à prévoir.
- Accroche : `inkling-2-mini` passe de 3/39 à 39/39 en moins de trois semaines, chiffre déjà publié.

### Ollama tool calling — un mini-agent Python qui interroge Docker

- Donner deux ou trois fonctions Python en lecture seule (`list_containers`, `get_logs`) à un modèle local, et montrer la boucle complète : le modèle demande, le script exécute, le modèle répond.
- Zéro mention de « tool calling » dans `blog/` ou `.unpublished/`. À distinguer du draft `mcp-python-server` (serveur pour Claude Code) : ici tout est local et la boucle est écrite à la main, ce qui aide à comprendre MCP ensuite.
- Plus proche : `python-ai-helper` (0,76), qui génère de la doc et des tests sans appel d'outil.

### Whisper — transcrire réunions et vidéos en local, dans Docker

- Audio ou vidéo → texte et sous-titres `.srt`, sur GPU, sans envoyer l'enregistrement à un tiers ; puis `ai-summarize` pour en tirer un compte rendu.
- Zéro mention de Whisper dans le corpus. Complète `docling` et `ollama-ai-docs` : après les documents, la voix. Même structure « image Docker prête à l'emploi ».
- À mesurer : VRAM disponible quand les modèles Ollama restent chargés (`OLLAMA_KEEP_ALIVE=-1`).
- **Testé le 2026-12-28** avec `ghcr.io/ggml-org/whisper.cpp:main` (contient `ffmpeg`), modèle `base` (148 Mo), conteneur en `--network none` : MP4 de 11 s → `.srt` correct en 0,6 s sur CPU. Reste à tester : français, vidéo longue, bruit, modèle plus grand sur GPU.

### zsh — la touche Tab pour ses propres fonctions

- Écrire une complétion avec `compdef` et `_arguments` : `n8n <Tab>` propose `up stop logs status`, puis une complétion dynamique (noms de conteneurs, hôtes SSH).
- Zéro mention de `compdef`, `_arguments` ou `compinit` dans `blog/` et `.unpublished/`, alors que plusieurs séries font installer des fonctions dans `~/.zsh/fns`.
- Série « Customize your shell with ZSH », suite naturelle de `modular-zsh-workflow`. Liens possibles depuis chaque article `ai-*`.

### zsh — un raccourci clavier qui réécrit la ligne en cours (widget ZLE)

- Taper « les 10 plus gros fichiers ici », presser un raccourci : la ligne devient la commande, prête à relire avant Entrée. Expliquer `zle -N`, `bindkey`, `BUFFER` et `CURSOR`, d'abord avec un widget sans IA (ajouter `sudo` devant).
- `bindkey` n'apparaît que dans `fzf-ripgrep`, sans explication des widgets.
- Dépend du draft `ollama-ai-ask`, dont il réutilise la fonction : à publier après lui.

### restic — sauvegarder ses volumes Docker, et surtout les restaurer

- Sauvegarde chiffrée et dédupliquée des volumes nommés (n8n, Portainer, Open WebUI), rétention, puis test de restauration sur une instance neuve : c'est la preuve de l'article.
- Pour une base de données : `pg_dump` / `mysqldump` d'abord, jamais une copie à chaud du volume.
- Manque le plus net du corpus : la série « Self-host your own services » installe 7 services sans dire comment les sauvegarder. Zéro mention de `restic`, `borg`, `pg_dump` ou `mysqldump`. Plus proche : `docker-volumes` (0,69), sans sauvegarde.

### Docker Compose watch — le code synchronisé sans bind mount

- La section `develop.watch` et ses actions `sync`, `rebuild`, `sync+restart`, sur un petit projet PHP ou Python : modifier un fichier, voir le conteneur réagir ; modifier `composer.json`, voir l'image se reconstruire.
- Quand le préférer à un bind mount (`node_modules`, `vendor`, droits de fichiers) et quand s'en passer.
- Zéro mention dans le corpus. Complète `docker-volume` et `docker-python-devcontainer` (0,73).

### Docker — pourquoi `docker stop` prend dix secondes

- Chronométrer l'arrêt, puis le corriger : PID 1, `SIGTERM` ignoré, `CMD` en forme shell ou exec, `exec` dans l'entrypoint, `init: true`. Article court, avec une preuve avant/après mesurable.
- Recouvrement partiel : `devcontainer-tips` explique `"init": true` en un paragraphe, pour les devcontainers seulement. Rien sur une image d'application.
- L'enjeu dépasse l'attente : un processus tué par `SIGKILL` ne termine pas ses écritures.

### Renovate — ne plus oublier les versions épinglées dans les Dockerfile

- Les articles conseillent d'épingler les versions ; celui-ci montre comment ne pas les laisser vieillir. Premier essai local en `--dry-run` avec l'image Docker, sans rien pousser.
- Cas réel : le `Dockerfile` du dépôt épingle `GH_VERSION` et `PLAYWRIGHT_VERSION` dans des `ARG`, et `.github/dependabot.yml` ne suit volontairement que les GitHub Actions. Un commentaire `# renovate:` fait suivre ces `ARG`.
- Fonctionne aussi sur GitLab. Zéro mention de Renovate ou Dependabot dans les articles.
- **Testé en local le 2026-12-28** (Renovate 45.57.0), sans GitHub ni GitLab. (1) `--platform=local` liste les mises à jour en quelques secondes, mais seulement dans les logs `LOG_LEVEL=debug`. (2) Avec Forgejo 15 dans Docker et `--platform=forgejo`, Renovate ouvre de vraies pull requests : c'est la démo à retenir.
- Forgejo reste ici un labo jetable, supprimé en fin d'article. Pas d'article dédié : GitHub gratuit couvre déjà le besoin (décision de l'auteur, 2026-12-28).
- Pièges vus : les fichiers doivent être suivis par Git, sinon « 0 package file » ; les `ARG` suivis via `github-releases` sont ignorés sans token GitHub (lecture seule) ; 2 PR créées au premier passage pour 3 images en retard.

### uv — un script Python autonome, dépendances comprises

- Les métadonnées en tête de fichier (PEP 723) et `uv run` : un seul `.py` à partager, sans `venv` ni `requirements.txt`. Puis le shebang `uv run --script` pour en faire une commande.
- `uv` n'apparaît que dans le draft `mcp-python-server` ; les articles Python utilisent encore `pip`.
- Lien avec `docker-python` et la règle maison « rien à installer sur l'hôte » : montrer aussi la version avec l'image Docker officielle de `uv`.

### Bash — le squelette de script que je recopie partout

- Un modèle commenté : options strictes, `getopts` et `--help`, `mktemp` avec nettoyage par `trap … EXIT`, verrou `flock` contre le double lancement. Chaque brique part d'un script qui casse sans elle.
- Série « Writing better Bash scripts ». Ces éléments figurent dans quelques fichiers d'exemple (`bash-logging/files/log.sh`), mais aucun article ne les explique ; plus proche : `bash-parallel-task` (0,67).
- Prolonge `bash-logging` et `bats-unit-tests`.

### PHPStan — démarrer sur un vieux projet grâce à la baseline

- Des centaines d'erreurs au premier lancement découragent. La baseline les met de côté : seul le nouveau code est contrôlé, puis on monte de niveau petit à petit.
- PHPStan est cité dans `git-precommit`, `vscode-devcontainer` et `php-jakzal-phpqa` (0,74) comme outil à lancer ; aucun ne traite l'adoption sur du code existant.
- Série « code quality », à côté de `php-rector` : PHPStan trouve, Rector corrige. Lien possible avec le draft `openhands-laravel-upgrade`.

### GitLab CI — un seul pipeline partagé par tous ses projets

- Un dépôt de modèles, `include:` et `extends:`, puis les *CI/CD components* avec paramètres et versions. Avant/après : un `.gitlab-ci.yml` de 100 lignes réduit à quelques-unes.
- Zéro mention de `include:` ou `extends:` pour GitLab dans le corpus. Complète les trois articles GitLab publiés et le draft `gitlab-ci-local-pipeline`, qui permet de tester le résultat en local.
- Dépend idéalement de la publication de ce draft.

### ntfy — être prévenu quand un script se termine

- Un `curl` à la fin d'une sauvegarde ou d'un long build, et la notification arrive dans le navigateur, sur le bureau ou dans l'application mobile. Ce ne sont pas des SMS : aucun coût par message, à dire dès l'introduction.
- Commencer par le navigateur (rien à installer), puis l'application, puis l'auto-hébergement avec Docker. Avertir que sur `ntfy.sh`, quiconque connaît le nom du sujet peut lire les messages : nom impossible à deviner, aucun secret dedans.
- `ntfy` n'est cité que dans la conclusion de `n8n-latest-ci-check`. Prépare l'idée « n8n : l'alerte sur le téléphone » et sert à restic.

### gum — des scripts Bash interactifs et agréables

- Menus, saisies, confirmations et indicateurs d'attente en une ligne chacun. Partir d'un script à base de `read -p` et le transformer étape par étape.
- Série « Writing better Bash scripts ». Aucun article ne cite cet outil ; plus proches : `bash-progression-bar` et `linux-fzf-introduction`. Dire quand `fzf` suffit.
- Prévoir le cas sans terminal (cron, CI), où un script interactif resterait bloqué.

### SOPS + age — versionner ses `.env` chiffrés dans Git

- Chiffrer les valeurs et laisser les noms de variables lisibles, pour que `git diff` reste utile ; déchiffrer au lancement de `docker compose`.
- Zéro mention de SOPS dans le corpus. Suite du draft `betterleaks-secret-scanning` : l'un détecte la fuite, l'autre l'évite. Plus proche : `docker_ssl_encrypt` (0,72), qui chiffre avec OpenSSL sans traiter Git.
- Liens avec `direnv` et `bash-load-env`. Insister sur la sauvegarde de la clé privée : sans elle, tout est perdu.

### Pest — des tests d'architecture pour son code PHP

- Interdire un `dd()` oublié, ou un contrôleur Laravel qui interroge la base directement : quelques lignes, sans exécuter l'application. Montrer d'abord le test qui échoue sur une vraie faute.
- Complète `pest_tips` (0,75) et `pest-functional-testing` (0,71) ; aucun des deux n'aborde les tests d'architecture.
- Série « code quality ». Distinguer de PHPStan : l'un vérifie les types, l'autre les règles de l'équipe.

### Testcontainers — tester contre une vraie base, créée puis détruite par le test

- Le test démarre lui-même un conteneur PostgreSQL ou MySQL, l'utilise, puis le supprime : plus de base partagée ni de SQLite qui se comporte autrement qu'en production. Démo en Python avec `pytest`.
- Zéro mention dans le corpus. Outil nouveau pour l'auteur : à essayer avant de rédiger.
- Commencer par un bug que SQLite laisse passer et que la vraie base détecte.

### Ollama et les images — lire une capture d'écran en local

- Donner une capture à un modèle de vision : extraire le message d'erreur en texte, puis proposer un texte `alt` pour les images du blog. Une fonction zsh `ai-*`, comme les autres.
- Série « Ollama daily use » ; aucun article n'envoie d'image à Ollama. Plus proche : `ollama-installation` (0,69). À distinguer de `docling`, qui convertit des documents entiers.
- Choisir et tester le modèle avant de rédiger, en français et en anglais ; vérifier la VRAM.

### Nuclei — trouver les failles déjà connues de ses services auto-hébergés

- Lancer Nuclei via Docker contre ses propres services (Traefik, n8n, Open WebUI, Portainer…) : CVE connues, panneaux d'administration exposés, mauvaises configurations. Montrer d'abord un vrai résultat sur un service volontairement ancien.
- Suite du draft `zap-api-security-scan` : ZAP attaque le code qu'on écrit, Nuclei vérifie ce qu'on héberge. À distinguer aussi du draft `trivy-docker-image-scan`, qui lit l'image sans interroger le service en marche.
- Aucun article sur Nuclei. Plus proches : `aesecure-quickscan` (0,69) et `docker_uptime_kuma` (0,68), sans recouvrement réel.
- Outil nouveau pour l'auteur : à essayer avant de rédiger. Uniquement sur ses propres machines ; vérifier ce que l'outil envoie sur Internet (mise à jour des modèles, service de rappel externe).

### Strix — un pentester IA 100 % local avec Ollama (à réévaluer vers juin 2027)

- [Strix](https://github.com/usestrix/strix) : un agent LLM pilote ZAP, Nuclei, SQLMap… dans un conteneur Kali et cherche à prouver chaque faille par un exploit. Ollama est pris en charge officiellement.
- **Attendre : la VRAM est le point faible.** La doc prévient que la plupart des modèles locaux, surtout sous 70B, peinent ; avec 24 Go, on tourne avec des modèles d'environ 30B. Revoir vers juin 2027 si Strix est devenu moins gourmand ou les modèles locaux plus efficaces. Rien n'a encore été testé.
- Protocole : réutiliser la mini-API du draft `zap-api-security-scan` (3 failles connues) et comparer avec ZAP. Question clé : Strix trouve-t-il la facture de Bob, que ZAP ne voit pas ? Mesurer aussi les fausses alertes et la durée.
- Pour rester 100 % local : `STRIX_TELEMETRY=0`, aucune clé Exa/Perplexity, puis essai avec Internet bloqué. Contexte d'au moins 16k à 32k.
- Aucun article sur Strix. Proches par Ollama seulement : `python-ai-helper` (0,72) et `ollama-test-generator` (0,72). Pas d'article si l'agent tourne en rond.

### Opengrep — trouver les failles dans son propre code, avec les règles de Semgrep

- Analyse statique de sécurité : suivre une donnée saisie par l'utilisateur jusqu'à une requête SQL ou une commande shell. Montrer d'abord une vraie faille PHP ou Python qui traverse deux fichiers, avec le chemin affiché par l'outil.
- [Opengrep](https://github.com/opengrep/opengrep) est un fork de Semgrep 1.100.0 (LGPL-2.1, consortium dont Aikido fait partie), lancé en janvier 2025 et actif (v2.2.0 du 2026-12-16). Il annonce le suivi entre fonctions et entre fichiers ; le README de Semgrep dit que son édition gratuite s'arrête à une seule fonction ou un seul fichier et renvoie vers sa plateforme pour le reste.
- **À prouver, pas à recopier** : lancer les deux outils sur le même petit projet avec les mêmes règles, et comparer failles trouvées, fausses alertes et durée. L'auteur utilise l'édition gratuite de Semgrep au bureau : c'est elle, et non la plateforme payante, qui sert de référence. Prévoir une section « vous venez de Semgrep ? » (règles annoncées compatibles, à vérifier sur ses propres règles). Vérifier aussi la licence des règles de Semgrep, distincte de celle du moteur.
- **Le lecteur doit voir la différence d'un coup d'œil** : tôt dans l'article, les deux sorties côte à côte sur le même code, puis un tableau Semgrep gratuit / Opengrep, fonctionnalité par fonctionnalité (suivi entre fonctions, entre fichiers, langages, formats de rapport, vitesse). N'y mettre que des lignes testées, y compris celles où Semgrep fait jeu égal ou mieux.
- Installation : le README propose `curl | bash` en premier ; préférer les binaires signés (Cosign), dans une image Docker.
- Aucune mention de Semgrep ni d'Opengrep dans le corpus. Plus proches, sans recouvrement réel : `python-qa` (0,65) et `php-jakzal-phpqa` (0,65), centrés sur la qualité. Complète les drafts `betterleaks-secret-scanning` (secrets), `trivy-docker-image-scan` (image) et `zap-api-security-scan` (application en marche) : ici, on lit le code source.

### lnav — lire les logs de production depuis son PC, sans rien installer sur les serveurs

- [lnav](https://github.com/tstack/lnav) tourne dans la console WSL ; les logs arrivent par SSH, à travers le `ProxyJump` de `~/.ssh/config`. Montrer d'abord le résultat : les logs de deux serveurs fusionnés par date dans un seul écran, puis les filtres et une requête SQL.
- Méthode à retenir, sans rien déposer sur le serveur : une option `-e` par source, `lnav -e "ssh web1 'tail -n 20000 -F /var/log/app.log'" -e "ssh web2 '…'"`. Marche aussi avec `docker logs`. En faire une petite fonction zsh (serveur + fichiers).
- À comparer avec l'accès distant intégré, `lnav web1:/var/log/app.log` : plus confortable (complétion des chemins avec Tab), mais lnav copie un programme temporaire, `tailer.bin.XXXXXX`, dans le home distant. À dire clairement pour la production.
- **Testé le 2026-12-28** (lnav 0.14.1, fichiers locaux, sans SSH) : deux `-e` sont bien fusionnés par date, et la colonne SQL `log_path` garde la commande d'origine. En revanche `tail -q a.log b.log | lnav` ne trie pas les lignes entre les fichiers. Reste à tester : SSH réel avec bastion, `tail -F`, gros volumes.
- Pièges à vérifier : un alias avec `RemoteCommand` refuse une seconde commande (`-o RemoteCommand=none`) ; clé dans l'agent et hôtes déjà connus ; droits de lecture (`sudo -n`) ; des extraits de logs de production restent sur le PC (`lnav -m piper clean`).
- Aucune mention de lnav dans `blog/` ni `.unpublished/`. Suite de la série SSH : `ssh-config-tips` (0,61) et `vscode-remote-ssh-proxyjump-devcontainer` (0,62). À distinguer du draft `dozzle-docker-logs` (logs Docker dans le navigateur).

### VHS — filmer un programme interactif du terminal à partir d'un script

- **Priorité basse, l'auteur hésite (2026-12-28)** : pour des commandes et leur sortie, le blog a déjà `<Terminal typewriter>`, préférable car le texte se copie. VHS produit une image ou une vidéo, dont rien ne se copie.
- Seul angle qui le justifie : ce que `<Terminal>` ne sait pas montrer, les interfaces plein écran où l'on navigue au clavier (navi, atuin, lazydocker, fzf). [VHS](https://github.com/charmbracelet/vhs) rejoue un fichier `.tape` : la démo se régénère à l'identique quand l'outil change.
- Sorties possibles : GIF, MP4, WebM, PNG ; la commande `Screenshot` capture une image fixe, peut-être le vrai gain pour le blog. Image Docker officielle `ghcr.io/charmbracelet/vhs`, rien à installer sur l'hôte ; mais l'outil filmé doit être présent dans le conteneur, donc une image dérivée est à prévoir.
- À essayer d'abord sur navi : si le résultat n'apporte rien de plus qu'une capture, supprimer cette idée. Rien n'a encore été testé. Comparer le poids GIF / WebM, et avertir que `vhs publish` met la démo en ligne sur `vhs.charm.sh`.
- Aucune mention de VHS ni d'asciinema dans `blog/` ou `.unpublished/`. Plus proche : `terminal-typewriter-animation` (0,69), à citer comme premier choix pour tout ce qui doit être copié.

### dust — voir d'un coup d'œil ce qui remplit le disque

- [dust](https://github.com/bootandy/dust) remplace `du -h . | sort -rh | head` : une seule commande, les plus gros dossiers en arborescence, avec barres et pourcentages. Montrer d'abord les deux sorties côte à côte sur le même dossier.
- **Testé le 2026-12-28** (dust 1.2.8) sur le dépôt du blog, 5,3 Gio : on voit aussitôt que `node_modules/.cache/webpack` en occupe 2,9, soit 54 %. Bonne accroche, vraie et inattendue. Ne pas annoncer de gain de vitesse : non mesuré correctement, `du` partait avec le cache déjà chaud.
- Options utiles : `-n` (nombre de lignes), `-d` (profondeur), `-X` (exclure un dossier), `-x` (rester sur le même système de fichiers ; à tester sous WSL pour ne pas parcourir `/mnt/c`), `-f` (compter les fichiers).
- Installation : paquet `.deb` et binaire autonome dans les releases GitHub ; le paquet s'appelle `du-dust`, la commande `dust`. Essai possible dans un conteneur jetable. Dire que dust montre mais ne supprime rien ; citer `gdu` ou `ncdu` pour naviguer et supprimer.
- Aucun article sur dust, ncdu ou gdu. Complète `wsl-docker-vhdx-cleanup` (0,67), qui traite l'espace pris par Docker et le disque virtuel WSL : ici, les dossiers ordinaires. Même famille que `linux-eza` et `ripgrep` (0,65). Article court.

### Devcontainer — pourquoi je remplace mes Makefile par une cheatsheet

- Retour d'expérience : un vrai Makefile converti en fonctions Bash versionnées dans `.devcontainer/scripts/`, listées à l'ouverture du terminal par `welcome`. Montrer d'abord l'avant/après : l'écran `make help`, puis celui de `welcome`.
- Ce qu'on gagne : de vrais paramètres Bash, pas de tabulation obligatoire ni de `.PHONY`, une aide visible sans rien taper. Ce qu'on perd : les commandes ne sont plus disponibles hors du devcontainer (CI, collègue sans VS Code), ni la reconstruction selon la date des fichiers.
- **Cas concret : ce dépôt.** Le `makefile`, plus utilisé, a été supprimé le 2026-12-28 ; dernière version, à montrer comme exemple « avant » : commit `de5e26f69`. À expliquer honnêtement : ce qui construit ou démarre le conteneur se lance depuis l'hôte, avant que la cheatsheet existe. Ici, VS Code (*Reopen in Container*) s'en charge pour le développement, et GitHub Actions construit le site puis l'envoie par SSH : aucune cible à remplacer pour la production.
- Recouvrement partiel avec `devcontainer-tips` (0,75), dont l'astuce 15 présente `welcome` et `# @cmd` : y renvoyer pour le mécanisme, et se concentrer ici sur la migration et le choix.
- Fait évoluer `makefile-help` (0,71) et `makefile-using-make` (0,70), de 2023 : y ajouter un lien vers cet article. `just` a été écarté (décision de l'auteur, 2026-12-28) : un outil de plus à installer, sans gain dans un devcontainer ; une phrase suffit.

### Watchtower — savoir quand ses conteneurs auto-hébergés sont en retard

- [Watchtower](https://watchtower.nickfedor.com/latest/) surveille les conteneurs en cours d'exécution, télécharge la nouvelle image et recrée le conteneur avec les mêmes options. Commencer par la preuve sans risque : `--run-once` avec `--monitor-only`, qui signale les mises à jour sans rien remplacer. Ensuite seulement, la mise à jour automatique.
- **Piège à dire dès l'introduction** : le projet d'origine, `containrrr/watchtower`, est archivé depuis le 17 décembre 2025, alors que beaucoup de tutoriels le citent encore. L'image à utiliser est `nickfedor/watchtower` (v1.27.0 affichée par la documentation au 2027-01-01).
- Angle proposé : notifier par défaut, automatiser par exception. `--label-enable` limite Watchtower aux conteneurs choisis, `--schedule` fixe l'heure, `--cleanup` supprime les anciennes images. Laisser les bases de données en dehors : une version majeure peut demander une migration.
- Limites à annoncer : le README le réserve aux homelabs et au développement local, pas à la production ; il a besoin du socket Docker, donc d'un contrôle étendu sur l'hôte ; avec `--rolling-restart`, un conteneur `unhealthy` après mise à jour garde la nouvelle image, sans retour arrière.
- À vérifier, rien n'a été testé : le comportement avec un tag précis (`postgres:17.2`) ou un digest, et la configuration des notifications (Shoutrrr), idéalement vers ntfy.
- Zéro mention de Watchtower dans `blog/` ou `.unpublished/`. Complète `docker_uptime_kuma` (0,74 : le service répond-il ?), `docker-healthy` (0,71) et `portainer` (0,70). À distinguer de l'idée Renovate : Renovate propose de changer les versions écrites dans Git, Watchtower agit sur les conteneurs qui tournent. Lien possible avec l'idée ntfy.
