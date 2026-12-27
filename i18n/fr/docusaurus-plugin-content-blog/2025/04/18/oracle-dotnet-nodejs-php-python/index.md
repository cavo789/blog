---
slug: oracle-dotnet-nodejs-php-python
title: Accéder à une base de données Oracle avec .Net, NodeJS, PHP et Python
date: 2025-04-18
description: Guide pas à pas pour accéder à un container de base de données Oracle avec .Net, Node.js, PHP et Python. Inclut le Dockerfile et des exemples de code complets pour chaque langage.
authors: [christophe]
image: /img/v2/oracle.webp
series: Running Oracle Database Server as a Docker container
mainTag: oracle
tags:
  - docker
  - oracle
language: fr
review_date: 2026-07-30
blueskyRecordKey: 3lvnjmthgj22v
---
![Accéder à une base de données Oracle avec .Net, NodeJS, PHP et Python](/img/v2/oracle.webp)

<TLDR>
Ce guide pas à pas montre comment se connecter à une base de données Oracle depuis .Net, Node.js, PHP et Python. Pour chaque langage, vous trouverez un exemple complet et prêt à l'emploi, avec le `Dockerfile` pour construire un container contenant toutes les dépendances nécessaires, et un script d'exemple pour interroger la base. Cet article fournit un template de démarrage rapide pour qui doit intégrer une base Oracle dans son application, quel que soit le langage de programmation.
</TLDR>

Dans un article précédent (<Link to="/blog/docker-oracle-database-server">Running Oracle Database Server as a Docker container</Link>), nous avons créé un container Docker appelé `oracle-db` dans lequel tourne une base de données « Human Resources ».

Cette fois, amusons-nous avec .Net, NodeJS, PHP et Python pour y accéder et afficher des enregistrements.

Pour chaque langage, nous allons construire une image Docker avec tout le nécessaire, comme Oracle Instant Client, puis nous écrirons un petit script pour se connecter à la table `employees` et afficher les enregistrements.

L'idée est de fournir un squelette très rapide pour démarrer un projet dans ces langages, quand vous devez vous connecter directement à une base Oracle.

*Si vous préférez ne pas écrire de connecteur du tout, <Link to="/blog/docker-oracle-ords">Transform an Oracle DB as OpenData using Oracle REST Data Services</Link> expose les mêmes tables sous forme d'API REST, que n'importe quel langage peut consommer avec un simple appel HTTP.*

<!-- truncate -->

Voici le résultat, quel que soit le langage choisi ci-dessous : un petit container Docker qui se connecte et affiche la table employees.

![Utiliser .Net pour accéder à la liste des employés](./images/using_dotnet.webp)

Dans l'article <Link to="/blog/docker-oracle-database-server">Running Oracle Database Server as a Docker container</Link>, nous avons créé un container Docker appelé `oracle-db` dans lequel tourne une base de données « Human Resources ».

Lisez cet article et suivez les étapes : avant de continuer ici, vous devez avoir un container Docker qui tourne, tel que décrit ci-dessous.

## Quelques prérequis {#some-prerequisites}

<StepsCard
  title="Avant de commencer, assurez-vous que..."
  variant="prerequisites"
  steps={[
    "Vous avez un container Docker appelé `oracle-db` qui tourne,",
    "Le container tourne donc sur votre `localhost`,",
    "Le numéro de port pour accéder à votre base est `1521`,",
    "Les identifiants à utiliser sont `SYS` (ou `SYSTEM`) et `admin` comme mot de passe,",
    "Le container contient une base appelée `ORCLPDB1` (aussi appelée nom de service) qui est l'exemple Human Resources d'Oracle (voyez l'article mentionné) et",
    "Notre base `oracle-db` tourne sur un réseau appelé `oracle`.",
  ]}
/>

## Les exemples de code ont été largement créés avec l'IA {#the-code-samples-were-largely-created-using-ai}

Parce que c'est rapide à faire et aussi parce que je ne connais pas .Net et très peu NodeJS, j'ai utilisé Google Gemini pour construire mes exemples ci-dessous. Parfois, comme pour .Net, c'était presque prêt à l'emploi. Parfois, comme pour PHP, c'était plus compliqué et il m'a fallu pas mal de bricolage pour trouver la bonne configuration.

L'objectif de cet article restait de fournir le minimum de fichiers nécessaires pour se connecter à une base Oracle, lancer une requête SELECT et afficher les résultats ; pas d'avoir une base de code exemplaire.

## Accéder à notre container Oracle DB avec .Net {#access-our-oracle-db-container-using-net}

Premier langage par ordre alphabétique ; jouons avec un container .Net.

Il nous faut un `Dockerfile` et, pour la partie DotNet, deux fichiers : `OracleConnector/OracleConnector.csproj` et `OracleConnector/main.cs`.

<ProjectSetup folderName="/tmp/oracle/dotnet">
  <Guideline>
    Maintenant, lancez 'docker build -t oracle-dotnet . && docker run --rm -it --network oracle oracle-dotnet'.
  </Guideline>
  <Snippet filename="Dockerfile" source="./files/Dockerfile" />
  <Snippet filename="OracleConnector/OracleConnector.csproj" source="./files/OracleConnector.csproj" />
  <Snippet filename="OracleConnector/main.cs" source="./files/main.cs" />
</ProjectSetup>

Voici à quoi ressemble votre projet dans VSCode :

![Projet .Net dans VSCode](./images/vscode_dotnet.webp)

Toujours dans la console, dans le dossier `/tmp/oracle/dotnet`, créez l'image Docker et lancez le container (et donc le script) : `clear ; docker build -t oracle-dotnet . && docker run --rm -it --network oracle oracle-dotnet`.

Et voilà — le même résultat que celui déjà montré en haut de cet article, notre code .Net a accédé à la liste.

## Accéder à notre container Oracle DB avec NodeJS {#access-our-oracle-db-container-using-nodejs}

Deuxième dans l'ordre alphabétique, jouons avec un container NodeJS.

Il nous faut un `Dockerfile`, un `package.json` et notre script `main.js` :

<ProjectSetup folderName="/tmp/oracle/nodejs">
  <Guideline>
    Maintenant, lancez 'docker build -t oracle-nodejs . && docker run --rm -it --network oracle oracle-nodejs'.
  </Guideline>
  <Snippet filename="Dockerfile" source="./files/Dockerfile.part2" />
  <Snippet filename="package.json" source="./files/package.json" />
  <Snippet filename="main.js" source="./files/main.js" />
</ProjectSetup>

Toujours dans la console, dans le dossier `/tmp/oracle/nodejs`, créez l'image Docker et lancez le container (et donc le script) : `clear ; docker build -t oracle-nodejs . && docker run --rm -it --network oracle oracle-nodejs`.

![Utiliser NodeJS pour accéder à la liste des employés](./images/using_nodejs.webp)

Sympa ! Comme vous le voyez, on accède assez facilement à notre base Oracle avec NodeJS.

## Accéder à notre container Oracle DB avec PHP {#access-our-oracle-db-container-using-php}

Et, dernier dans l'ordre alphabétique ; terminons avec un container PHP.

Il nous faut un `Dockerfile` et un script PHP (*généré avec l'IA*) :

<!-- cspell:disable -->

<ProjectSetup folderName="/tmp/oracle/php">
  <Guideline>
    Maintenant, lancez 'docker build -t oracle-php . && docker run --rm -it --network oracle oracle-php'.
  </Guideline>
  <Snippet filename="Dockerfile" source="./files/Dockerfile.part3" />
  <Snippet filename="main.php" source="./files/main.php" />
</ProjectSetup>

Toujours dans la console, dans le dossier `/tmp/oracle/php`, créez l'image Docker et lancez le container (et donc le script) : `clear ; docker build -t oracle-php . && docker run --rm -it --network oracle oracle-php`.

![Utiliser PHP pour accéder à la liste des employés](./images/using_php.webp)

## Accéder à notre container Oracle DB avec Python {#access-our-oracle-db-container-using-python}

Créons maintenant un script Python (*généré avec l'IA*) et son `Dockerfile` ; la seule chose dont nous avons besoin (à part Python) est d'installer la dépendance `oracledb`. Plutôt direct.

<!-- cspell:disable -->

<ProjectSetup folderName="/tmp/oracle/python">
  <Guideline>
    Maintenant, lancez 'docker build -t oracle-python . && docker run --rm -it --network oracle oracle-python'.
  </Guideline>
  <Snippet filename="Dockerfile" source="./files/Dockerfile.part4" />
  <Snippet filename="main.py" source="./files/main.py" />
</ProjectSetup>

Toujours dans la console, dans le dossier `/tmp/oracle/python`, créez l'image Docker et lancez le container (et donc le script) : `clear ; docker build -t oracle-python . && docker run --rm -it --network oracle oracle-python`.

![Utiliser Python pour accéder à la liste des employés](./images/using_python.webp)

Sympa ! Comme vous le voyez, on accède assez facilement à notre base Oracle avec Python.

## Conclusion {#conclusion}

Vous savez quoi ? J'ai plus de 15 ans d'expérience en PHP et seulement 6 mois en Python et, si on regarde le Dockerfile des deux langages, il n'y a aucun doute : celui de Python est tellement plus facile à lire et à configurer. J'ai galéré pour faire fonctionner celui de PHP, et pas du tout pour Python puisqu'il n'y a qu'une dépendance à installer, point.

Et si on compare le code PHP et le code Python, ils sont assez similaires mais, je dois l'admettre, celui de Python a ma préférence : pas besoin de vérifier les erreurs à plusieurs endroits, on peut définir plus facilement les types des variables, l'instruction echo est plus lisible, ...
