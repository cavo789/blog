---
slug: devcontainer-tips
title: "Devcontainer - 20 astuces pour améliorer votre workflow quotidien"
description: "Vingt astuces devcontainer que j'utilise tous les jours : des noms stables, des volumes par utilisateur, des extensions mises en cache, votre propre identité Git et votre profil VS Code, le bon hook de cycle de vie, des images préconstruites, la CLI devcontainer et les paths de l'host pour Docker-outside-of-Docker."
authors: [christophe]
image: /img/v2/devcontainer-tips.webp
mainTag: devcontainer
tags: [devcontainer, docker, vscode]
date: 2026-12-07
ai_assisted: true
---

![Devcontainer - 20 astuces pour améliorer votre workflow quotidien](/img/v2/devcontainer-tips.webp)

<TLDR>
Un devcontainer, c'est un poste de travail décrit dans un fichier, et la plupart des gens n'utilisent qu'une fraction de ce fichier. Vingt astuces, groupées par ce qu'elles apportent : des containers et des volumes que vous retrouvez, un état qui survit à un rebuild, votre identité et vos goûts sans les imposer à l'équipe, des hooks qui ne ralentissent pas chaque réouverture, et un environnement construit une fois et partagé par tout le monde — CI comprise.
</TLDR>

Je travaille en devcontainer tous les jours, et pourtant je n'ai découvert qu'il y a un mois que deux lignes de `runArgs` donnent un vrai nom à mon container au lieu de, par exemple, `serene_ganguly` — voir <Link to="/blog/devcontainer-container-name">Devcontainer - Name Your Container and Group It in Docker Desktop</Link>. Si je suis passé à côté de celle-là pendant des années, j'en ai sûrement raté d'autres.

Les voici donc : les astuces qui font la plus grande différence dans mon quotidien.

<!-- truncate -->

## Le tout en un seul fichier {#the-whole-thing-in-one-file}

Voici un `devcontainer.json` qui utilise la plupart des astuces d'un coup. Chaque commentaire renvoie à une astuce plus bas :

<Snippet filename=".devcontainer/devcontainer.json" source="./files/devcontainer.json" />

Reconstruisez le container (**Dev Containers: Rebuild Container**) et vous obtenez : un container nommé `blog-devcontainer` avec son propre groupe dans Docker Desktop, Docker et `gh` disponibles sans une seule ligne `apt-get`, des fichiers qui vous appartiennent sur l'host, un historique de shell et des extensions qui survivent au rebuild, des commits à votre nom, le path host du projet dans le titre de la fenêtre et dans chaque nouveau terminal, `node_modules` installé et le navigateur qui s'ouvre sur le port 3000.

La configuration unique vit dans un petit script, appelé par `postCreateCommand` :

<Snippet filename=".devcontainer/scripts/post-create.sh" source="./files/post-create.sh" defaultOpen={false} />

## Nommez les choses pour les retrouver {#name-things-so-you-can-find-them}

### 1. Donnez un nom stable à votre container {#1-give-your-container-a-stable-name}

`runArgs` passe n'importe quel flag à `docker run`. `--name` donne au container un nom qui ne change jamais, donc un script peut le cibler : dans un dossier appelé `blog`, `docker exec -it blog-devcontainer bash` fonctionne après chaque rebuild. Le label `com.docker.compose.project` groupe le container dans Docker Desktop.

Comme le nom vient du dossier, une deuxième copie du même repository obtient son propre container, à condition qu'elle se trouve dans un dossier portant un autre nom :

- `/home/me/repositories/my-project` → `my-project-devcontainer`
- `/home/me/tmp/my-project-test` → `my-project-test-devcontainer`

Clonez-le dans un deuxième dossier appelé `my-project` et Docker refuse de créer le container : le nom est pris. C'est la seule règle à retenir : chaque copie supplémentaire (une installation de test, un `git worktree`, un second clone) va dans un dossier avec un autre nom. La même règle protège les volumes de l'astuce 2, qui portent eux aussi le nom du dossier. Et là, la collision est silencieuse : deux copies partageraient l'historique du shell, les extensions et les caches sans un mot.

`devcontainer.json` ne sait pas éditer une chaîne et n'a aucune variable pour le dossier parent : le nom du dossier est donc le seul levier. Un devcontainer ouvert depuis un sous-dossier au nom générique (`documentation/developer_guide`) reçoit le même nom dans tous les repositories : là, écrivez un nom fixe comme `my-project-guide-devcontainer`, et acceptez que deux copies de ce repository entrent en collision. Changer `runArgs` demande un **Rebuild Container**, et l'ancien container doit être supprimé à la main (`docker rm <old-name>`) : le rebuild ne connaît que le nouveau nom. Les volumes nommés sont conservés.

Les deux sont construits à partir de `${localWorkspaceFolderBasename}`, et les deux se terminent par `-devcontainer` : sur un vrai projet, le groupe `blog` contient les containers qui font tourner des services (une base de données, un reverse proxy, ...), `blog-devcontainer` contient les environnements dans lesquels vous codez, et arrêter l'un n'arrête jamais l'autre. L'histoire complète dans <Link to="/blog/devcontainer-container-name">Devcontainer - Name Your Container and Group It in Docker Desktop</Link>.

### 2. Nommez les volumes d'après le projet et l'utilisateur {#2-name-volumes-after-the-project-and-the-user}

Un volume nommé est partagé par tous les containers de l'host Docker qui le montent. Sur votre portable, c'est sans conséquence. Sur un serveur partagé atteint avec <Link to="/blog/vscode-remote-ssh">VS Code Remote SSH</Link>, non : deux collègues qui ouvrent le même projet montent le même volume, et l'historique de shell de l'un atterrit chez l'autre.

Construisez chaque nom de volume à partir du projet et de l'utilisateur :

```json title=".devcontainer/devcontainer.json"
"mounts": [
  "source=${localWorkspaceFolderBasename}-${localEnv:USER}${localEnv:USERNAME}-history,target=/commandhistory,type=volume"
]
```

`${localWorkspaceFolderBasename}` est le dossier du projet (`blog`), `${localEnv:USER}` le compte qui exécute Docker (`christophe`) : le volume devient `blog-christophe-history`. Sous Remote SSH, *local* désigne le serveur distant, donc c'est votre compte sur ce serveur — un volume par personne, par projet, sans aucune configuration chez qui que ce soit.

`USER` existe sous Linux et macOS, `USERNAME` sous Windows ; l'autre est vide, donc écrire les deux donne le bon nom sur n'importe quel host.

`docker volume ls --filter name=-christophe-` liste ensuite tout ce qui vous appartient.

## Survivre à un rebuild {#survive-a-rebuild}

### 3. Conservez votre historique de shell {#3-keep-your-shell-history}

Un rebuild jette tout ce qui n'est pas dans l'image, y compris votre `~/.bash_history`. Montez un volume nommé (astuce 2) sur `/commandhistory` et demandez à bash d'y écrire :

<Snippet filename=".devcontainer/Dockerfile" source="./files/Dockerfile.history" />

`history -a` ajoute chaque commande dès qu'elle est exécutée, donc même un terminal qui plante ne perd rien. La même astuce marche pour n'importe quel cache que vous ne voulez pas retélécharger (`~/.cache/pip`, `~/.composer/cache`, ...). Et si vous voulez aller plus loin, <Link to="/blog/atuin-bash-history">Atuin</Link> rend cet historique cherchable.

### 4. Mettez les extensions VS Code en cache {#4-cache-the-vs-code-extensions}

À chaque rebuild, VS Code télécharge et réinstalle toutes les extensions du container — une longue minute sur un projet qui en compte une douzaine. Elles vivent dans `~/.vscode-server/extensions` : placez ce dossier sur un volume nommé et le prochain rebuild les retrouve déjà là.

```json title=".devcontainer/devcontainer.json"
"mounts": [
  "source=${localWorkspaceFolderBasename}-${localEnv:USER}${localEnv:USERNAME}-vscode-extensions,target=/home/node/.vscode-server/extensions,type=volume"
]
```

Le nom d'utilisateur compte encore plus ici que pour l'historique : sans lui, deux collègues sur un host partagé écriraient dans le même dossier, et hériteraient mutuellement de leurs extensions personnelles (astuce 9).

Un volume tout neuf monté sur un dossier qui n'existe pas dans l'image appartient à `root`, et VS Code, qui tourne en tant que `node`, ne peut pas y écrire. Créez d'abord le dossier dans l'image : Docker copie alors son propriétaire dans le volume vide.

<Snippet filename=".devcontainer/Dockerfile" source="./files/Dockerfile.extensions" />

Pour forcer une réinstallation propre, supprimez le volume : `docker volume rm blog-christophe-vscode-extensions`. Avec VS Code Insiders, le dossier est `~/.vscode-server-insiders/extensions`.

## Soyez vous-même dans le container {#be-yourself-in-the-container}

### 5. Faites correspondre votre UID avec l'host {#5-match-your-uid-with-the-host}

Lancez le container en root et chaque fichier qu'il crée sur un dossier bind-monté appartient à root sur votre host : un `sudo chown` en embuscade. Mettez `remoteUser` sur un utilisateur non-root et gardez `updateRemoteUserUID` à `true` (la valeur par défaut sous Linux) : VS Code change l'UID/GID de cet utilisateur pour le vôtre au démarrage.

### 6. Utilisez vos clés SSH sans les copier {#6-use-your-ssh-keys-without-copying-them}

VS Code transmet votre agent SSH dans le container quand il y en a un qui tourne sur l'host : `ssh` et `git push` utilisent vos clés, et les clés privées elles-mêmes n'entrent jamais dans le container.

Gardez-le comme ça. Monter tout le dossier `~/.ssh` rend vos clés privées lisibles par chaque extension et chaque script qui tourne à l'intérieur — et sur un serveur partagé, `${localEnv:HOME}/.ssh` est le dossier du serveur, pas le vôtre. Ce que l'agent ne transporte pas, c'est votre `~/.ssh/config` (<Link to="/blog/ssh-config-tips">alias, hosts `ProxyJump`</Link>) : montez ce seul fichier, en lecture seule.

```json title=".devcontainer/devcontainer.json"
"mounts": [
  "source=${localEnv:HOME}${localEnv:USERPROFILE}/.ssh/config,target=/home/node/.ssh/config,type=bind,readonly"
]
```

Même astuce que le `USER`/`USERNAME` de l'astuce 2 : `HOME` existe sous Linux et macOS, `USERPROFILE` sous Windows, et celui qui est vide disparaît. Comme pour le dossier d'extensions de l'astuce 4, créez `~/.ssh` dans l'image (c'est dans le snippet Dockerfile de l'astuce 4) : sinon Docker le crée en tant que `root` pour accueillir le fichier monté, et `ssh` ne peut plus enregistrer un nouvel host dans `~/.ssh/known_hosts`.

<AlertBox variant="caution" title="Le fichier doit exister sur l'host">
Quand la source d'un bind mount n'existe pas, Docker crée un **dossier** vide portant ce nom, et SSH échoue ensuite sur un `config` qui est un répertoire. Lancez `touch ~/.ssh/config` une fois sur l'host. Et utilisez `${localEnv:...}`, pas `~` : le tilde n'est pas développé dans `mounts`.
</AlertBox>

### 7. Committez en votre nom {#7-commit-as-yourself}

`git commit` dans un container tout neuf répond *Please tell me who you are*, sauf si le container connaît votre nom et votre email. VS Code s'en charge généralement : quand il crée le container, il y copie le <Link to="/blog/git-config">`~/.gitconfig`</Link> de votre host (le réglage `dev.containers.copyGitConfig`, activé par défaut) et transmet votre credential helper Git.

Deux situations échappent à cette copie : la CLI `devcontainer` (astuce 19), et un host Docker qui n'est pas votre machine (astuce 2) — le `~/.gitconfig` copié est alors celui du serveur. Pour ces cas-là, exportez votre identité une fois dans le `~/.bashrc` de l'host :

```bash title="~/.bashrc (host)"
export GIT_AUTHOR_NAME="Christophe Avonture"
export GIT_AUTHOR_EMAIL="no-reply@gmail.com"
```

`remoteEnv` passe les deux valeurs au container sous les noms `HOST_GIT_NAME` et `HOST_GIT_EMAIL`, et `post-create.sh` les transforme en `git config --global` — **uniquement quand elles ne sont pas vides**. Un collègue qui n'a jamais rien exporté garde le `~/.gitconfig` copié, intact.

Le même script exécute `git config --replace-all safe.directory`, pour que Git fasse confiance au workspace même quand ses fichiers appartiennent à un autre UID. `--replace-all` garde une seule ligne, quel que soit le nombre d'exécutions du script.

## Un éditeur confortable, sans l'imposer {#a-comfortable-editor-without-imposing-it}

### 8. Livrez ce dont l'équipe a besoin {#8-ship-what-the-team-needs}

`customizations.vscode.extensions` installe les extensions **dans** le container, et `customizations.vscode.settings` définit des valeurs par défaut pour ce projet uniquement. Un nouveau venu clone le repository, rouvre dans le container, et obtient le même linter, le même formateur et le même format-on-save que le reste de l'équipe — pas de page « quelles extensions me faut-il ? » dans le README. Pour lister ce que vous utilisez actuellement, voyez <Link to="/blog/vscode-export-list-of-extensions">VSCode - Exporter la liste des extensions</Link>.

La règle du pouce pour ce qui va là-dedans : si le supprimer casserait le projet pour quelqu'un, ça a sa place dans `devcontainer.json`. Tout le reste relève de l'astuce 9.

### 9. Gardez vos goûts personnels dans un profil VS Code {#9-keep-your-personal-taste-in-a-vs-code-profile}

Votre thème clair, votre taille de police ou l'extension qui colore les parenthèses comme vous aimez, ce sont **vos** goûts, et vos collègues ne veulent pas se les faire imposer par `devcontainer.json`. Leur place est dans un profil VS Code : un ensemble nommé de réglages, d'extensions, de raccourcis et de disposition, stocké sur votre machine.

1. Palette de commandes, **Profiles: New Profile...**, nommez-le `Devcontainer`.
2. Dans ce profil, choisissez votre thème, votre police, vos extensions de confort.
3. Ouvrez un projet dans son devcontainer, puis **Profiles: Switch Profile...** → `Devcontainer`. VS Code retient le choix pour ce workspace.

Le résultat : un thème sombre dans WSL, un clair dès que vous êtes dans un container — vous savez donc toujours d'un coup d'œil où tourne votre terminal — pendant que votre collègue, en ouvrant exactement le même projet, retrouve sa propre configuration.

Un marqueur, par contre, aide tout le monde et n'impose aucun goût : le titre de la fenêtre. Mettez-le dans `devcontainer.json`, pour que chaque fenêtre ouverte dans le container l'annonce dans la barre des tâches et dans <kbd>Alt</kbd>+<kbd>Tab</kbd> :

```json title=".devcontainer/devcontainer.json"
"customizations": {
  "vscode": {
    "settings": {
      "window.title": "${dirty}${rootName} ${separator} [DevContainer]"
    }
  }
}
```

Avec plusieurs copies du même repository (astuce 1), le titre doit aussi dire **laquelle** vous regardez : dans le container, le dossier ouvert est `/workspaces/<folder>`, ce qui ne dit rien de l'endroit où vit cette copie sur l'host (`~/repositories` ou `~/tmp`). Mettez-y le path de l'host :

```json title=".devcontainer/devcontainer.json"
"customizations": {
  "vscode": {
    "settings": {
      "window.title": "My project — ${localWorkspaceFolder}${separator}${dirty}${activeEditorShort}"
    }
  }
}
```

Deux mécanismes s'enchaînent. Quand le container démarre, le devcontainer remplace `${localWorkspaceFolder}` par le vrai path sur l'host. `${separator}`, `${dirty}` et `${activeEditorShort}` sont laissés tels quels, et VS Code les remplit ensuite.

Le terminal peut afficher le même path, via une variable d'environnement — exactement celle dont Docker a besoin dans l'astuce 20 :

```json title=".devcontainer/devcontainer.json"
"containerEnv": {
  "HOST_PROJECT_DIR": "${localWorkspaceFolder}",
  "HOST_HOME": "${localEnv:HOME}"
}
```

Un message d'accueil (dans `.bashrc` ou un script de bienvenue, voir astuce 15) l'affiche une fois, avec le home de l'host raccourci en `~` :

```bash
path="${HOST_PROJECT_DIR}"
[[ -n "${HOST_HOME}" && ( "${path}" == "${HOST_HOME}" || "${path}" == "${HOST_HOME}/"* ) ]] \
    && path="~${path#"${HOST_HOME}"}"
printf 'Host: %s\n' "${path}"
```

Le test sur `"${HOST_HOME}/"*` évite qu'un home valant `/home/me` raccourcisse à tort `/home/meX/…`. Le `~` ne peut pas aller dans `window.title` : `devcontainer.json` sait insérer une valeur, pas la transformer, donc le titre affiche le path complet. Gardez le path hors du prompt du shell : répété à chaque ligne de commande, c'est du bruit. Une fois dans le titre et une fois à l'ouverture du terminal suffit. Les deux réglages ne s'appliquent qu'après un **Rebuild Container**. Sous Windows sans WSL, `HOME` peut être vide sur l'host (c'est `USERPROFILE` là-bas) : le script affiche alors le path complet, ce qui reste correct.

Les extensions qui tournent côté UI (thèmes, packs d'icônes, keymaps) fonctionnent tout de suite. Pour celles qui doivent tourner **dans** le container, listez-les dans les réglages utilisateur du profil : elles sont installées dans chaque container que vous ouvrez, et seulement dans les vôtres.

```json title="settings.json (User, Devcontainer profile)"
{
  "workbench.colorTheme": "Default Light Modern",
  "dev.containers.defaultExtensions": ["eamodio.gitlens", "usernamehw.errorlens"]
}
```

### 10. Emportez vos dotfiles partout {#10-bring-your-dotfiles-everywhere}

Vos goûts côté shell — alias, prompt, `.inputrc` — restent eux aussi hors du projet, dans vos réglages VS Code **utilisateur** :

```json title="settings.json (User)"
{
  "dotfiles.repository": "your-github-account/dotfiles",
  "dotfiles.installCommand": "install.sh",
  "dotfiles.targetPath": "~/dotfiles"
}
```

À chaque création de container, VS Code clone le repository et exécute `install.sh`, dans chaque devcontainer que vous ouvrirez un jour.

### 11. Ouvrez les terminaux dans la zone d'édition {#11-open-terminals-in-the-editor-area}

Le panneau terminal en bas de la fenêtre vole de la hauteur à votre code, et deux terminaux côte à côte deviennent vite illisibles. Un réglage déplace chaque nouveau terminal dans la zone d'édition, comme un onglet normal que vous pouvez scinder, glisser à côté d'un fichier ou épingler :

```json title="settings.json (User)"
{
  "terminal.integrated.defaultLocation": "editor"
}
```

Maintenant **Terminal: Create New Terminal** (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>`</kbd>, <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>ù</kbd> sur un clavier AZERTY) ouvre un onglet à côté de vos fichiers. C'est une préférence personnelle, donc ça va dans vos réglages utilisateur — ou dans le profil de l'astuce 9 — et ça s'applique partout, devcontainer ou pas.

## Le cycle de vie du container {#the-containers-lifecycle}

### 12. Utilisez le bon hook de cycle de vie {#12-use-the-right-lifecycle-hook}

Six hooks existent, et quatre couvrent les besoins quotidiens — mettre une commande dans le mauvais est la raison habituelle d'un devcontainer lent à ouvrir :

| Hook | S'exécute | À utiliser pour |
| --- | --- | --- |
| `initializeCommand` | **sur l'host**, avant le build | créer un `.env` manquant, vérifier un prérequis |
| `postCreateCommand` | une fois, après la création du container | `yarn install`, `composer install`, un `git config` unique |
| `postStartCommand` | à chaque démarrage du container | démarrer un service en arrière-plan |
| `postAttachCommand` | à chaque attachement de VS Code | une notification, une vérification que VS Code doit afficher |

Les deux autres, `onCreateCommand` et `updateContentCommand`, s'exécutent juste avant `postCreateCommand` et concernent surtout les environnements préconstruits comme GitHub Codespaces.

Un `yarn install` dans `postStartCommand` vous coûte des secondes à chaque réouverture ; dans `postCreateCommand`, seulement après un rebuild. Dès qu'un hook demande plus d'une commande, déplacez-le dans un script sous `.devcontainer/scripts/`, comme le `post-create.sh` plus haut : lisible, versionné, et testable tout seul.

`initializeCommand` s'exécute dans le shell de l'host : `sh` sous Linux, macOS et WSL, mais `cmd.exe` sur un host Windows sans WSL, où le `test -f` du fichier ci-dessus n'existe pas. Si de tels hosts sont dans votre équipe, limitez-vous aux commandes disponibles partout, comme `docker`.

### 13. Nommez vos ports et ouvrez le navigateur automatiquement {#13-name-your-ports-and-open-the-browser-automatically}

`forwardPorts` est bien connu ; `portsAttributes` beaucoup moins. Donnez à chaque port un `label` (il apparaît dans le panneau **Ports** au lieu d'un simple numéro) et choisissez ce qui se passe à l'auto-forward : `openBrowser`, `notify`, `silent` ou `ignore`. `ignore` est parfait pour les ports internes d'une base de données que vous ne voulez jamais voir dans la liste.

Deux attributs de plus valent la peine d'être ajoutés au port que vous ouvrez tous les jours :

```json title=".devcontainer/devcontainer.json"
"portsAttributes": {
  "3000": {
    "label": "Docusaurus",
    "onAutoForward": "openBrowser",
    "protocol": "https",
    "requireLocalPort": true
  }
}
```

`protocol` fait ouvrir `https://` au navigateur quand le serveur interne utilise TLS. `requireLocalPort` compte plus qu'il n'en a l'air : quand le port 3000 est déjà pris sur votre machine, VS Code redirige silencieusement vers 3001 — et votre favori, votre `.env` et votre callback OAuth pointent tous vers un serveur qui n'est pas celui que vous croyez. Avec `requireLocalPort`, VS Code vous dit que le port est occupé à la place.

### 14. Laissez le container survivre à la fenêtre, proprement {#14-let-the-container-outlive-the-window-cleanly}

Deux clés, deux désagréments du quotidien.

**`"init": true`** place un minuscule processus init (`tini`) en PID 1 du container. Son boulot : récolter les processus que vos outils laissent derrière eux et transmettre le signal d'arrêt. Avec une `image` ou un `build`, VS Code remplace la commande de l'image par une petite boucle shell qui fait déjà les deux. Dès que c'est la commande de votre image qui tourne en PID 1 à la place — `"overrideCommand": false`, ou le classique `command: sleep infinity` d'un devcontainer Docker Compose — plus personne ne le fait :

- `ps aux` dans un container qui tourne depuis une semaine liste des lignes `<defunct>` : des processus terminés que personne n'a récoltés ;
- arrêter ou reconstruire le container prend des secondes au lieu d'une fraction de seconde : `sleep` ignore le signal d'arrêt, donc Docker attend, puis tue.

Avec `init`, les deux disparaissent. Là où la boucle de VS Code faisait déjà le travail, ça ne coûte rien, et c'est pourquoi ça reste dans le fichier plus haut : le jour où quelqu'un bascule le projet sur Docker Compose, le container se comporte toujours bien.

**`"shutdownAction": "none"`** garde le container en vie quand vous fermez la fenêtre VS Code (par défaut, fermer la fenêtre l'arrête). Concrètement :

- vous lancez un long job — un build complet, une suite de tests, un import de base de données, un agent IA au travail sur une tâche — vous fermez VS Code à 18 h, et vous trouvez le résultat le lendemain matin au lieu d'un container arrêté ;
- `docker exec -it blog-devcontainer bash` (astuce 1) fonctionne depuis n'importe quel terminal, même sans VS Code ouvert ;
- le serveur de dev reste joignable, par exemple depuis votre téléphone sur le réseau local ;
- rouvrir le projet est instantané : pas de démarrage de container, pas de `postStartCommand`.

Le prix, c'est un container qui continue d'utiliser de la mémoire jusqu'à ce que vous l'arrêtiez. C'est là que l'astuce 1 paie une deuxième fois : chaque devcontainer est dans son groupe `-devcontainer` dans Docker Desktop, un clic pour l'arrêter.

### 15. Accueillez les nouveaux avec un pense-bête {#15-greet-newcomers-with-a-cheatsheet}

Un nouveau collègue ouvre le projet. Quelles commandes existent ? Comment démarrer le serveur ? Où est la base de données ? Plutôt qu'une section de README que personne ne lit, laissez le terminal répondre : chaque nouveau terminal affiche un message d'accueil et la liste des commandes du projet.

<Terminal source="./files/terminal_welcome.txt" />

Un script Bash, versionné avec le projet, définit les commandes et affiche la liste. Chaque commande porte un commentaire `# @cmd`, et la fonction `welcome` transforme ces commentaires en pense-bête — ajoutez une fonction avec son commentaire et elle apparaît toute seule :

<Snippet filename=".devcontainer/scripts/welcome.sh" source="./files/welcome.sh" defaultOpen={false} />

`post-create.sh` ajoute une ligne `source` à `~/.bashrc`, pour que le script soit chargé dans **chaque** terminal — c'est pour ça qu'il n'a pas sa place dans `postAttachCommand`, dont la sortie n'atterrit que dans le log de VS Code. Et comme le script est sourcé depuis le repository plutôt que copié dans l'image, une commande poussée par un collègue est là à votre prochain terminal, sans aucun rebuild. Ce blog-ci fonctionne comme ça : son devcontainer m'accueille avec plus de vingt commandes, groupées par catégorie.

Pour être sûr que le nouveau venu le voie vraiment, ouvrez un terminal dès l'ouverture de la fenêtre, au lieu de la page *Welcome* : `"workbench.startupEditor": "terminal"` dans le `customizations.vscode.settings` de `devcontainer.json`.

## Construisez une fois, partagez avec l'équipe {#build-once-share-with-the-team}

### 16. Utilisez les features plutôt que `RUN apt-get` {#16-use-features-instead-of-run-apt-get}

Une *feature* est un installeur packagé et versionné : une ligne dans `features` et l'outil est là, déjà configuré pour l'utilisateur du container. Le catalogue sur [containers.dev/features](https://containers.dev/features) couvre <Link to="/blog/docker-out-of-docker-dood">Docker-outside-of-Docker</Link>, la CLI GitHub, Node, Python, PHP, les CLI AWS/Azure et bien plus. Votre `Dockerfile` reste court et concentré sur ce qui est vraiment spécifique à votre projet.

### 17. Figez vos features avec un lockfile {#17-pin-your-features-with-a-lockfile}

`ghcr.io/devcontainers/features/github-cli:1` signifie « la dernière 1.x » : un collègue qui reconstruit le mois prochain peut obtenir une version différente de la vôtre. Un `devcontainer-lock.json`, à côté de `devcontainer.json` et committé avec lui, enregistre la version et le digest exacts de chaque feature. Voici celui de ce blog :

```json title=".devcontainer/devcontainer-lock.json"
{
  "features": {
    "ghcr.io/devcontainers/features/docker-outside-of-docker:1": {
      "version": "1.10.0",
      "resolved": "ghcr.io/devcontainers/features/docker-outside-of-docker@sha256:c2c2cf829505ead8e4892c88c31b6594ae94a2bbb209e16e1fac456c1a3a624e",
      "integrity": "sha256:c2c2cf829505ead8e4892c88c31b6594ae94a2bbb209e16e1fac456c1a3a624e"
    }
  }
}
```

À partir de là, chaque rebuild — le vôtre, celui de vos collègues, celui de la CI — installe exactement ces versions, et un changement de version devient un diff relisible dans une pull request. Pour avancer volontairement, lancez `devcontainer upgrade --workspace-folder .` (astuce 19) et committez le nouveau lockfile.

### 18. Construisez l'image une fois, pullez-la partout {#18-build-the-image-once-pull-it-everywhere}

Chaque collègue qui reconstruit le même `Dockerfile` avec les mêmes features, ce sont les mêmes quelques minutes dépensées encore et encore. Construisez-la une fois, poussez-la dans un registry, et laissez les autres la pull :

```bash
docker login ghcr.io
devcontainer build --workspace-folder . \
  --image-name ghcr.io/cavo789/blog-devcontainer:latest \
  --push
```

L'image part vers le registry nommé dans `--image-name` : `ghcr.io/…` pour GitHub, `registry.gitlab.com/…` pour GitLab, ou le registry de votre entreprise. Les features sont intégrées, avec leurs métadonnées, donc les collègues remplacent tout le bloc `build` — et celui des `features`, qui les installerait une deuxième fois — par une seule ligne :

```json title=".devcontainer/devcontainer.json"
"image": "ghcr.io/cavo789/blog-devcontainer:latest"
```

« Rebuild Container » devient un `docker pull`. En pratique, un job de CI exécute ce `devcontainer build --push` dès que `.devcontainer/` change, pour que personne ne la construise à la main.

### 19. Lancez le même container hors de VS Code {#19-run-the-same-container-outside-vs-code}

La CLI `devcontainer` lit exactement le même `devcontainer.json`. L'extension Dev Containers l'embarque déjà : exécutez **Dev Containers: Install devcontainer CLI** depuis la palette de commandes et VS Code place une commande `devcontainer` dans votre `PATH` — rien d'autre à installer, pas de Node.js sur votre machine.

L'environnement exact dans lequel vous développez peut alors exécuter votre build depuis un simple terminal :

<Terminal source="./files/terminal_cli.txt" />

« Ça marche sur ma machine » devient « ça marche dans mon container ». `devcontainer up` respecte `runArgs`, les features et tous les hooks ci-dessus — et `devcontainer build` est la commande derrière l'astuce 18. Dans un pipeline CI, où VS Code est absent, la CLI arrive avec le runner à la place : l'action `devcontainers/ci` sur GitHub, ou le package npm `@devcontainers/cli` dans une image qui a déjà Node.js.

### 20. Donnez à Docker le path host du projet {#20-give-docker-the-host-path-of-the-project}

Avec Docker-outside-of-Docker (astuce 16), la commande `docker` dans le container parle au démon Docker de l'**host**. Ce démon résout chaque path `-v` sur l'host, pas dans le container — donc ceci, tapé dans le devcontainer, monte un dossier vide :

```bash
docker run --rm -v "$PWD/files:/data" alpine ls /data
```

`$PWD` vaut `/workspaces/blog`, un path qui n'existe que dans le container. Le démon le crée, vide, sur l'host, et la commande tourne sur rien, sans la moindre erreur.

La solution : dire au container où vit le projet sur l'host :

```json title=".devcontainer/devcontainer.json"
"containerEnv": {
  "HOST_PROJECT_DIR": "${localWorkspaceFolder}"
}
```

et construire le path à partir de là :

```bash
docker run --rm -v "${HOST_PROJECT_DIR}/files:/data" alpine ls /data
```

Chaque script du projet qui démarre un container avec un bind mount — un linter, une base de données de test remplie depuis un fichier, un build de documentation — fonctionne alors de la même façon dans le devcontainer et sur l'host, tant qu'il écrit `"${HOST_PROJECT_DIR:-$PWD}"` : la variable dans le container, le dossier courant partout ailleurs.

## Conclusion {#conclusion}

Un devcontainer, ce n'est pas juste « mon projet dans Docker » : c'est un poste de travail décrit dans un fichier. Nommez les containers et les volumes pour les retrouver, gardez ce qu'un rebuild jetterait, emportez votre identité et vos goûts sans les imposer, mettez chaque commande dans le bon hook, construisez l'image une fois pour toute l'équipe, et donnez à Docker les paths qu'il voit réellement. Commencez par les astuces 1 et 3 — deux minutes, et vous sentirez la différence au prochain rebuild. Si votre projet livre aussi une image de production, <Link to="/blog/docker-prod-devcontainer">partager un seul Dockerfile entre la production et le devcontainer</Link> est la suite naturelle.

## Annexe : fins de ligne venant d'un checkout Windows {#appendix-line-endings-from-a-windows-checkout}

Ce n'est pas un réglage de devcontainer, mais c'est dans un devcontainer que ça se voit. Un repository cloné côté Windows (pas dans WSL) avec `core.autocrlf=true` reçoit des fins de ligne CRLF ; monté dans le container Linux, `post-create.sh` échoue alors avec `/usr/bin/env: 'bash\r': No such file or directory`. Un fichier à la racine du repository règle ça pour tout le monde, quels que soient leurs réglages Git :

```text title=".gitattributes"
* text=auto eol=lf
*.cmd text eol=crlf
*.bat text eol=crlf
*.ps1 text eol=crlf
```

`"files.eol": "\n"` dans le `customizations.vscode.settings` de `devcontainer.json` le complète : les nouveaux fichiers créés dans VS Code reçoivent des LF dès la toute première sauvegarde.
