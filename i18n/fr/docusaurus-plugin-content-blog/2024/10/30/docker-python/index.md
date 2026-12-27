---
slug: docker-python-devcontainer
title: Docker - Python devcontainer
date: 2024-10-30
description: Apprenez à mettre en place rapidement un devcontainer VSCode pour développer en Python avec Docker. Récupérez le Dockerfile, le compose.yaml et la configuration .docker.env au complet.
authors: [christophe]
image: /img/v2/devcontainer.webp
series: Coding using a devcontainer
mainTag: python
tags:
  - devcontainer
  - docker
  - python
language: fr
review_date: 2026-07-30
---
<!-- cspell:ignore PYTHONDONTWRITEBYTECODE,PYTHONUNBUFFERED,HISTFILE -->
<!-- cspell:ignore addgroup,adduser,keyscan,hadolint,gecos,endregion -->
<!-- cspell:ignore bashhistory,groupid,commandhistory,pylint,synchronised -->
![Docker - Python devcontainer](/img/v2/devcontainer.webp)

<TLDR>
Cet article construit un devcontainer Python réutilisable pour VSCode : un `Dockerfile`, un `compose.yaml`, un `.docker.env` (pour les réglages propres à chaque projet, comme la version de Python) et un `makefile` qui regroupe les commandes courantes (`make up`, `make bash`), puis un `.devcontainer/devcontainer.json` préconfiguré avec l'extension Python et les settings qui vont bien, pour que `make devcontainer` ouvre VSCode entièrement dans le container, avec les fichiers synchronisés avec l'host.
</TLDR>

Comme vous le savez, VSCode est un superbe éditeur qui vous permet de programmer dans à peu près n'importe quel langage. Un éditeur, pas un IDE, parce que VSCode est au fond un Notepad dans sa version ultime.

Si vous voulez programmer en Python, vous aurez besoin d'installer quelques extensions dans VSCode pour être vraiment à l'aise : coloration syntaxique, navigation dans le code, refactoring (comme renommer une variable ou une classe), etc.

Il existe des éditeurs « prêts à l'emploi » comme PyCharm, mais 1. ils sont payants et 2. ils sont spécifiques (vous ne pourrez pas programmer en PHP avec PyCharm, ni même travailler facilement avec des fichiers HTML/CSS).

Dans ce nouvel article, nous allons voir comment obtenir un environnement VSCode directement utilisable pour coder en Python et, comme c'est VSCode, c'est 1. gratuit, 2. polyvalent et 3. terriblement puissant.

<!-- truncate -->

## Voyons ça tourner {#lets-see-it-running}

Voici ce que vous obtenez, avant même d'avoir créé le moindre fichier : lancez `make up` dans votre console et vous verrez cet écran :

![Makefile](./images/make.webp)

Comme vous le voyez, nous avons beaucoup de commandes, comme `make up` pour démarrer notre container Docker. Essayons, et aïe, il nous manque un fichier appelé `/src/requirements.txt`.

![requirements.txt is missing](./images/requirements_txt.webp)

### src/requirements.txt {#srcrequirementstxt}

Créez un fichier vide appelé `src/requirements.txt`. Le fichier peut rester vide (vous y ajouterez vos propres dépendances plus tard).

En relançant `make up`, ça y est : cette fois, nous pouvons construire nos images et créer notre container :

![Docker up](./images/docker-up.webp)

Cette fois, si besoin, nous pouvons entrer dans notre container en lançant `make bash` et, par exemple, regarder ce que contient le dossier courant et quelle version de Python a été installée :

![Inside the container](./images/container-python.webp)

<AlertBox variant="note">
Comme vous le voyez, c'est Python 3.13 qui est utilisé. Pourquoi cette version-là ? Retournez simplement dans votre fichier `.docker.env` et regardez la variable `DOCKER_PYTHON_VERSION`. Si vous en voulez une autre, modifiez le fichier `.docker.env` et relancez `make up`.

</AlertBox>

## Créons notre premier script {#lets-start-creating-our-first-script}

Si vous êtes toujours dans votre container, tapez `exit` : votre prompt redeviendra celui de votre machine (votre *host*) et plus celui du container en cours d'exécution.

Créez votre premier script : un nouveau fichier dans le dossier `src`, appelé `hello.py`.

Soyez créatif et écrivez un simple `print` :

```python
print("I'm your Python code")
```

![Hello](./images/hello.webp)

Pour pouvoir exécuter le code, relancez `make bash` (pour sauter dans le container) et lancez `python hello.py`

![Run hello](./images/run-hello.webp)

<AlertBox variant="info">
Ça fonctionne parce que, dans le container, le répertoire de travail est `/app/src`. Si ce n'avait pas été le cas, il aurait fallu écrire par exemple `python /app/src/hello.py`, c'est-à-dire le chemin absolu du script.

</AlertBox>

Comme vous le voyez, les fichiers de votre machine sont synchronisés avec votre host. Si VSCode est toujours ouvert, vous pouvez modifier votre script, par exemple :

```python
print("Hey! It's synchronized; cool!")
```

![It's synchronized](./images/it-is-synchronized.webp)

Les fichiers derrière tout ça — `Dockerfile`, `compose.yaml`, `.docker.env` et le `makefile` — sont présentés juste après.

## Créons les fichiers de notre environnement Docker {#lets-create-the-files-for-our-docker-environment}

Dans cet article, nous allons créer le devcontainer, c'est-à-dire l'environnement de développement basé sur Docker que vous venez de voir tourner. La création du devcontainer prendra quelques minutes, mais c'est juste une question de copier/coller depuis cet article vers votre système.

Une fois les fichiers créés, vous pourrez réutiliser le devcontainer pour tous vos projets Python.

*Deux prolongements naturels : ajoutez les outils de <Link to="/blog/python-qa">Python - Code Quality tools</Link> à l'image pour que chaque projet en hérite, et lisez <Link to="/blog/docker-prod-devcontainer">One Docker Image for Production and Devcontainers - The Clean Way</Link> pour garder cet outillage hors de l'image que vous déployez.*

Comme toujours, nous allons créer un nouveau dossier et y créer des fichiers. Il nous en faut quatre :

<Vars name="app_python" labels={{ name: "Nom du container" }} />

<ProjectSetup folderName="/tmp/python">
  <Snippet filename="Dockerfile" source="./files/Dockerfile" />
  <Snippet filename="compose.yaml" source="./files/compose.yaml" />
  <Snippet filename=".docker.env" source="./files/.docker.env" />
  <Snippet filename="makefile" source="./files/makefile" />
</ProjectSetup>

Démarrez VSCode depuis là, c'est-à-dire lancez `code .` dans la console quand vous êtes dans le dossier `/tmp/python`. Cela ouvrira VSCode et vous pourrez créer autant de fichiers que vous voulez.

### Dockerfile {#dockerfile}

Ce fichier servira à construire notre image Docker.

### compose.yaml {#composeyaml}

À côté du `Dockerfile`, celui-ci indique à Docker comment utiliser notre image.

### .docker.env {#dockerenv}

C'est ici que nous initialisons quelques valeurs.

<AlertBox variant="info">
Il vous suffit de dupliquer les autres fichiers que nous avons créés pour chacun de vos projets, et les réglages de votre projet se feront ici, dans le fichier `.docker.env`.

</AlertBox>

### makefile {#makefile}

Pour se simplifier la vie, nous regroupons un ensemble de commandes dans un fichier appelé `makefile`.

<AlertBox variant="caution">
Si vous ne savez pas si vous avez déjà `GNU make`, lancez simplement `which make` dans la console. Si vous voyez `make not found`, lancez `sudo apt-get update && sudo apt-get install make` pour procéder à l'installation.

</AlertBox>

## Qu'avons-nous fait jusqu'ici ? {#what-have-we-done-so-far}

Nous avons créé la structure minimale de nos futurs projets Python. Nous avons défini notre image Docker (grâce au fichier `Dockerfile`) et la manière de l'utiliser (fichier `compose.yaml`).

Nous avons aussi configuré notre projet (fichier `.docker.env`) et mis en place un certain nombre de commandes utiles (fichier `makefile`).

Tous ces fichiers peuvent être utilisés dans l'ensemble de vos projets Python.

## Créons maintenant notre environnement devcontainer {#now-lets-create-our-devcontainer-environment}

Nous devons créer un fichier supplémentaire, appelé `devcontainer.json`, dans un nouveau dossier appelé `.devcontainer` :

<ProjectSetup folderName="/tmp/python">
  <Snippet filename=".devcontainer/devcontainer.json" source="./files/devcontainer.json" />
</ProjectSetup>

Ce fichier est très long ; il pourrait être plus court, mais l'idée est de configurer VSCode. Nous avons donc listé toutes les extensions voulues dans notre environnement de développement, ainsi qu'un paquet de réglages.

Notre mise en place est terminée. Voici la structure finale de notre projet :

![Our final project's structure](./images/final-structure.webp)

## Démarrer le projet dans un devcontainer {#start-the-project-in-a-devcontainer}

Si VSCode est toujours ouvert, fermez-le. Si vous êtes encore dans la console du container, tapez `exit` pour revenir à la console de votre host.

Maintenant, lancez `make devcontainer` (donc sur votre machine hôte), l'une des commandes que nous avons déjà dans notre `makefile`.

VSCode va démarrer et ouvrir le projet directement *dans* le container :

![VSCode - Devcontainer](./images/vscode_devcontainer.webp)

VSCode va demander (en bas à droite) d'installer l'extension Python de Microsoft ; acceptez et cliquez sur `Install`.

VSCode va aussi demander si vous voulez installer les extensions recommandées ; faites-le.

![Install recommended extensions](./images/vscode_install_extensions.webp)

## Conclusion {#conclusion}

Vous disposez maintenant d'un environnement de développement Python pleinement fonctionnel. Grâce à notre image Docker, Python a été installé et configuré pour tourner dans un container Docker (comprenez : rien n'a été installé sur votre machine) et, grâce au devcontainer, vous êtes sûr que VSCode est correctement configuré avec toutes les extensions nécessaires pour travailler sereinement.

Vous êtes sous Windows et vous voulez exactement les mêmes fichiers adaptés ? Voyez <Link to="/blog/docker-python-devcontainer-windows">Docker - Easy setup of Python under Windows</Link>. Vous préférez éviter complètement de créer les fichiers à la main ? <Link to="/blog/docker-python-devcontainer-microsoft">Docker - Even easier setup of Python</Link> utilise plutôt l'assistant intégré de VSCode.
