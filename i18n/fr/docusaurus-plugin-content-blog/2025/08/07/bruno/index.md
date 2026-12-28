---
slug: bruno
title: Bruno - A postman-like tool - GUI and CLI
date: 2025-08-07
description: Découvrez Bruno, un outil de test d'API façon Postman, puissant, avec interface graphique et CLI.
authors: [christophe]
image: /img/v2/api.webp
series: Building and testing REST APIs
mainTag: api
tags:
  - api
  - docker
  - tests
language: fr
updates:
  - date: 2026-12-28
    note: "Replaced the custom Docker image by the official `usebruno/cli` one (tested with version 4.4.0)."
  - date: 2026-07-30
    note: "Bruno v3 released January 2026; official Docker image is now usebruno/cli (the AlertBox custom-image workaround may no longer be needed)."
blueskyRecordKey: 3lvs336stus2j
---
<!-- cspell:ignore fastapi,uvicorn,hobbyte,keyserver,usebruno,ECONNREFUSED -->
![Bruno - A postman-like tool - GUI and CLI](/img/v2/api.webp)

<TLDR>
Cet article présente Bruno, une alternative gratuite et open source à Postman pour tester vos API. Il vous guide dans la mise en place d'une API Python FastAPI d'exemple, puis dans son test via l'interface graphique et la CLI de Bruno. Vous allez apprendre à créer des requêtes, gérer des environnements et lancer vos tests en ligne de commande avec Docker, y compris comment régler les problèmes réseau classiques. L'article aborde aussi l'ajout d'assertions pour valider vos tests.
</TLDR>

[Bruno](https://www.usebruno.com/) est un outil comme Postman, utilisable gratuitement. Tout est stocké sur votre machine : vous pouvez donc ranger les fichiers dans votre code source et les envoyer vers votre outil de versioning par exemple.

*Comme ces fichiers vivent dans votre repository, la partie CLI de Bruno se transforme naturellement en job de CI — voir <Link to="/blog/gitlab-docker-out-of-docker">GitLab - Running Docker-out-of-Docker in your CI</Link>. Et pour vérifier le contrat de l'API plutôt que ses réponses, il y a <Link to="/blog/belgif-api-linter">Validate your OpenAPI schema against the Belgif REST standards</Link>.*

<!-- truncate -->

## Lancer Bruno {#run-bruno}

Une fois installé, démarrez simplement `bruno` en ligne de commande pour afficher l'interface :

![Bruno homepage](./images/homepage.webp)

Commençons par créer une collection :

![Creating a collection](./images/create_collection.webp)

Et, parce qu'on est malin, créons aussi un environnement (pour définir l'URL racine de notre site une bonne fois pour toutes) :

![Create the root environment variable](./images/environment.webp)

Nous voilà prêts, créons une nouvelle requête :

![Create a request](./images/new_request.webp)

Pour récupérer une blague au hasard :

![Getting a random joke](./images/random_joke.webp)

Une fois la requête créée, appuyez sur <kbd>CTRL</kbd>+<kbd>ENTER</kbd> ou cliquez sur la flèche de droite :

![Running a request](./images/run_request.webp)

## Pourquoi ça marche {#why-it-works}

- Tout — collection, environnements, requêtes — est stocké sous forme de simples fichiers texte `.bru` dans votre repo : une requête se diff et se relit comme du code.
- La même collection s'exécute de deux manières : en mode exploration dans l'interface graphique, ou en vérifications scriptées depuis la CLI — pas d'outil séparé à garder synchronisé.
- Une collection correspond à un dossier unique et propre (voir la section *Ouvrir le projet dans VSCode* ci-dessous) ; rien ne traîne dans une base de données ou un compte cloud que vous ne contrôlez pas.

## Installation {#installation}

Pour installer l'interface graphique de Bruno sur ma distribution Ubuntu, je lance ces commandes :

<Terminal typewriter source="./files/terminal-2.txt" />

Consultez la documentation officielle [Download & Install](https://docs.usebruno.com/get-started/bruno-basics/download) pour plus d'informations.

<Details label="Optionnel - Monter une API de test pour essayer Bruno (cliquez pour les détails)">

Bruno a besoin de quelque chose à interroger. Si vous n'avez pas d'API sous la main, voici une API de test FastAPI montée en une minute, empruntée à <Link to="/blog/python-fastapi">« Python - Fast API - Créez votre API JSON en Python en une minute »</Link> :

<StepsCard
  variant="steps"
  steps={[
    "Créez les deux fichiers ci-dessous dans un dossier temporaire : le bouton `Generate install script` vous donne les commandes à coller dans votre console",
    "Depuis ce dossier `/tmp/fastapi`, lancez la commande `docker build -t python-fastapi . && docker run --detach -v .:/app -p 82:82 python-fastapi` pour démarrer le serveur",
    "Ouvrez un navigateur sur `http://127.0.0.1:82/jokes` pour voir une première blague (appuyez sur F5 pour en obtenir une nouvelle ; au hasard)"
  ]}
/>

<ProjectSetup folderName="/tmp/fastapi">
  <Snippet filename="Dockerfile" source="./files/Dockerfile" />
  <Snippet filename="main.py" source="./files/main.py" />
</ProjectSetup>

</Details>

## Ouvrir le projet dans VSCode {#opening-the-project-with-vscode}

En ouvrant le projet dans VSCode, on voit un nouveau dossier appelé `Jokes` (notre collection) avec très peu de fichiers : `environments/dev.bru` où se trouvent les variables de notre environnement, un fichier générique `bruno.json`, puis notre requête dans `Get a random joke.bru`.

Structure bien propre, non ?

![The project in VSCode](./images/vscode.webp)

## Lancer des requêtes en ligne de commande {#running-requests-from-the-command-line}

Bruno dispose d'une image Docker officielle, [usebruno/cli](https://hub.docker.com/r/usebruno/cli) : rien à installer, et elle nous permet d'automatiser l'exécution de nos requêtes en ligne de commande.

Comme on vient de le voir, notre collection est stockée dans le dossier `Jokes` et notre environnement dans `environments/dev.bru`. Mais un container ne peut pas joindre `127.0.0.1` sur votre host : créez donc un second fichier d'environnement, `environments/dev-docker.bru`, qui pointe vers `host.docker.internal` :

```none
vars {
  root: http://host.docker.internal:82
}
```

Lancez maintenant la collection avec cet environnement :

<Terminal source="./files/terminal_run.txt" />

### Sous le capot (passez votre chemin si vous voulez juste l'utiliser) {#under-the-hood-skip-this-if-you-just-want-to-use-it}

Pourquoi ne pas simplement réutiliser `environments/dev.bru`, celui que l'interface graphique utilise déjà ? Parce que, tel quel, il échoue depuis la CLI :

<Terminal source="./files/terminal_connection_refused.txt" />

Regardez le message d'erreur `connect ECONNREFUSED 127.0.0.1:82` : le container de la CLI Bruno essaie de joindre le serveur web `127.0.0.1`, mais cette adresse désigne le container lui-même, pas votre host. `environments/dev.bru` ressemble à ceci :

```none
vars {
  root: http://127.0.0.1:82
}
```

Ça fonctionne depuis l'interface graphique, parce que celle-ci tourne directement sur votre host — `127.0.0.1`, là, *c'est* votre machine. Un `curl -v http://127.0.0.1:82/jokes` depuis la ligne de commande de votre host fonctionne aussi :

<!-- cspell:disable -->

<Terminal typewriter source="./files/terminal-1.txt" />

<!-- cspell:enable -->

Un container a son propre namespace réseau : `127.0.0.1` à l'intérieur n'atteint jamais l'host. C'est exactement ce que corrigent `environments/dev-docker.bru` et `host.docker.internal` ci-dessus. Un effet de bord : ce nouveau fichier d'environnement ne fonctionnera pas depuis l'interface graphique de Bruno — on peut sélectionner `dev` et tout tourne bien, mais pas `dev-docker` :

![Having a second configuration file](./images/second_environment.webp)

## Ajouter quelques assertions {#adding-some-assertions}

Évidemment, l'intérêt de l'outil CLI est de pouvoir exécuter des assertions en ligne de commande et de vérifier que l'API fonctionne toujours.

Mettons à jour le fichier `Get a random joke.bru` comme ceci :

<Snippet filename="Get a random joke.bru" source="./files/Get a random joke.bru" />

Relancez la même commande. Les assertions sont désormais vérifiées, et la commande renvoie un code d'erreur dès que l'une d'elles échoue :

<Terminal source="./files/terminal_assertions.txt" />

## Conclusion {#conclusion}

Bruno vous offre un workflow à la Postman — collections, environnements, assertions — sans quitter votre repository : chaque requête est un fichier `.bru` que vous pouvez differ, relire et versionner comme le reste de votre code. L'interface graphique sert à explorer et construire une collection ; la CLI, avec son image Docker officielle, transforme cette même collection en vérification reproductible.

Cette reproductibilité, c'est précisément ce qu'attend un pipeline de CI. Voir <Link to="/blog/gitlab-docker-out-of-docker">GitLab - Running Docker-out-of-Docker in your CI</Link> pour exécuter cette image CLI comme un job, et <Link to="/blog/belgif-api-linter">Validate your OpenAPI schema against the Belgif REST standards</Link> pour contrôler le contrat de l'API, pas seulement ses réponses.

Et si vous préférez vous passer complètement d'interface graphique, <Link to="/blog/hurl">Hurl</Link> écrit les mêmes appels chaînés et assertés dans un unique fichier texte.
