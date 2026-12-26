---
slug: docker-dive
title: "Docker Dive — Radiographiez vos images et éliminez le gaspillage"
description: "Utilisez dive pour inspecter chaque layer d'une image Docker, repérer les mégaoctets gaspillés et cachés par des fichiers supprimés, et passer pas à pas d'une image obèse de 1 Go à un build compact et efficace."
authors: [christophe]
image: /img/v2/docker_dive.webp
mainTag: docker
tags:
  - docker
  - linux
  - code-quality
date: 2026-09-24
updates:
  - date: 2026-12-26
    note: "Fixed the dive download link, the CI commands (dive never saw the CI variable and ignored the rules file) and the Go example, which did not compile."
---

<!-- cspell:ignore wagoodman pyc scikit -->

![Docker Dive — Radiographiez vos images et éliminez le gaspillage](/img/v2/docker_dive.webp)

<TLDR>
`dive` est un outil open-source en terminal qui affiche chaque layer d'une image Docker sous forme d'arborescence de fichiers interactive, en mettant en évidence exactement quels fichiers sont gaspillés — présents dans un layer mais supprimés dans un layer ultérieur, et pourtant toujours intégrés à l'image finale. Cet article part d'un Dockerfile volontairement catastrophique, montre comment dive expose le gaspillage, puis le corrige en trois étapes : nettoyer les caches apt dans le même layer, regrouper plusieurs instructions `RUN` en une seule, et passer à un build multi-stage qui réduit l'image de 80 %. En bonus, on pousse l'idée à son extrême logique avec `FROM scratch` — une image contenant un seul binaire et rien d'autre.
</TLDR>

Mince. Je viens de lancer `docker images` et voilà ce que j'ai vu : `myapp:latest — 1.19 GB`. Une application web Python avec cinq dépendances, et elle a gonflé jusqu'à dépasser le gigaoctet. Quelque chose cloche sérieusement dans ce Dockerfile.

Le problème du surpoids des images Docker, c'est qu'il est invisible tant qu'on ne le cherche pas. Vos containers démarrent, votre app tourne, tout semble normal — et pendant ce temps vous expédiez 400 Mo de cache apt et d'outils de build en production à chaque déploiement.

C'est là qu'intervient <Link to="https://github.com/wagoodman/dive">dive</Link>. C'est un inspecteur d'images en terminal qui vous permet de naviguer dans les layers de n'importe quelle image Docker, de voir exactement ce que chaque instruction `RUN`, `COPY` et `ADD` a ajouté ou supprimé, et d'obtenir un score d'efficacité sans pitié en bas de l'écran. Voyez ça comme un appareil à rayons X pour vos images.

<!-- truncate -->

## Qu'est-ce que Dive ? {#what-is-dive}

Fondamentalement, une image Docker est une pile de layers en lecture seule. Chaque instruction de votre Dockerfile qui touche au système de fichiers crée un nouveau layer. `apt-get install` — nouveau layer. `pip install` — nouveau layer. `COPY` — nouveau layer.

Et voici le piège : si vous installez un package dans le layer 3, puis supprimez son cache dans le layer 5, les données du cache sont *toujours dans l'image*. La suppression se contente de marquer les fichiers comme « opaques » dans le layer supérieur — les octets du layer 3 sont toujours là, téléchargés à chaque `docker pull`.

`dive` rend tout ça visible. Panneau de gauche : l'arborescence du layer sélectionné. Panneau de droite : la liste des layers avec leurs tailles. En bas : votre score d'efficacité et l'espace total gaspillé.

<AlertBox variant="tip" title="Raccourcis clavier dans dive">
Appuyez sur `Tab` pour basculer entre la liste des layers et l'arborescence des fichiers. Utilisez les flèches pour naviguer entre les layers. `Space` replie/déplie les répertoires de l'arborescence. Les fichiers affichés en jaune sont modifiés, ceux en rouge sont supprimés — ces derniers sont vos octets gaspillés.
</AlertBox>

## Lancer Dive — aucune installation nécessaire {#running-dive--no-installation-needed}

Vous me connaissez bien maintenant ; j'aime tout mettre en container. Et `dive` dispose d'une image Docker officielle, donc aucune raison d'installer quoi que ce soit sur votre host :

<Terminal title="user@machine: ~/myapp" wrap={true}>
$ docker run --rm -it -v /var/run/docker.sock:/var/run/docker.sock wagoodman/dive:latest myapp:latest
</Terminal>

Le montage `-v /var/run/docker.sock:/var/run/docker.sock` est obligatoire : c'est par là que le container `dive` accède au daemon Docker de votre host pour inspecter les images. Si ça vous met mal à l'aise — et c'est une inquiétude légitime — consultez l'<Link to="/blog/docker-out-of-docker-dood">article sur le Docker-out-of-Docker</Link> pour le contexte sécurité autour du montage de la socket.

Si vous préférez malgré tout un binaire local, `dive` est disponible sur Linux, macOS et Windows :

<Terminal title="user@machine: ~" wrap={true}>
$ wget -q https://github.com/wagoodman/dive/releases/download/v0.13.1/dive_0.13.1_linux_amd64.tar.gz -O - | tar xz dive && sudo mv dive /usr/local/bin/
</Terminal>

Dans les deux cas, l'utilisation est identique : `dive <image-name>`.

## Le patient : un Dockerfile volontairement désastreux {#the-patient-a-deliberately-terrible-dockerfile}

Construisons quelque chose de vraiment mauvais pour avoir de la matière à analyser. Notre app est une petite API Flask — rien d'extraordinaire, juste assez pour tirer de vraies dépendances :

<Snippet
  filename="app.py"
  source="./files/app.py"
  defaultOpen={true}
/>

Et le Dockerfile — écrit sans le moindre égard pour la taille de l'image :

<Snippet
  filename="Dockerfile.bad"
  source="./files/Dockerfile.bad"
  defaultOpen={true}
/>

Construisons-le et voyons à quoi nous avons affaire :

<Terminal title="user@machine: ~/myapp" wrap={true}>
$ docker build -t myapp:bad -f Dockerfile.bad .

[+] Building 142.3s (9/9) FINISHED

$ docker images myapp:bad

REPOSITORY   TAG    IMAGE ID       SIZE
myapp        bad    3f8c1a9e2b71   1.19GB
</Terminal>

1,19 Go. Pour une app Flask de cinq fichiers. Voyons exactement pourquoi.

## Le diagnostic : ce que Dive révèle {#the-diagnosis-what-dive-reveals}

<Terminal title="user@machine: ~/myapp" wrap={true}>
$ docker run --rm -it -v /var/run/docker.sock:/var/run/docker.sock wagoodman/dive:latest myapp:bad
</Terminal>

Ce que vous verrez dans la TUI interactive ressemble à ceci dans le panneau de droite (la liste des layers) :

```plaintext
Cmp   Size  Command
     212 MB  FROM ubuntu:24.04
      38 MB  RUN apt-get update
     368 MB  RUN apt-get install -y curl wget git python3...
     184 MB  RUN pip3 install flask requests numpy pandas...
    0.0 B   RUN mkdir /app
    1.2 KB  COPY app.py /app/
```

Le panneau de gauche affiche l'arborescence du layer sélectionné. Quand vous sélectionnez le layer `apt-get update`, vous verrez `/var/lib/apt/lists/` rempli de centaines de mégaoctets de fichiers d'index de packages — et ils sont *toujours là* dans tous les layers suivants.

Pour un résultat non interactif et scriptable, utilisez le mode CI :

<Terminal title="user@machine: ~/myapp" wrap={true} source="./files/terminal_dive_bad.txt" />

**61,89 % d'efficacité. 438 Mo gaspillés.** C'est violent, et c'est entièrement auto-infligé.

<AlertBox variant="coreConcept" title="Que signifie exactement « octets gaspillés » ?">
Dive compte un fichier comme « gaspillé » quand il existe dans un layer inférieur mais qu'il est supprimé ou écrasé dans un layer supérieur. Les octets d'origine du layer inférieur sont toujours physiquement présents dans l'image — ils sont juste invisibles dans le container en cours d'exécution. Chaque `docker pull` les télécharge quand même.
</AlertBox>

## Correctif n°1 — nettoyer le bazar apt dans le même layer {#fix-1--clean-up-the-apt-mess-in-the-same-layer}

La première erreur, et la plus fréquente : séparer `apt-get update` du nettoyage. La règle est simple — **tout ce que vous voulez faire disparaître doit être supprimé dans la même instruction `RUN`**.

<Snippet
  filename="Dockerfile.v2"
  source="./files/Dockerfile.v2"
  defaultOpen={true}
/>

Le changement clé est l'ajout de `apt-get clean && rm -rf /var/lib/apt/lists/* /tmp/* /var/tmp/*` à la fin du bloc `RUN` d'installation apt. Ça s'exécute *dans le même layer*, donc les fichiers de cache ne sont jamais committés dans l'image.

<Terminal title="user@machine: ~/myapp" wrap={true}>
$ docker build -t myapp:v2 -f Dockerfile.v2 .

$ docker images myapp:v2

REPOSITORY   TAG    IMAGE ID       SIZE
myapp        v2     7a4e0f1c9d83   712MB
</Terminal>

712 Mo au lieu de 1,19 Go. Presque 500 Mo évaporés. Confirmons l'amélioration avec dive :

<Terminal title="user@machine: ~/myapp" wrap={true} source="./files/terminal_dive_v2.txt" />

98,23 % d'efficacité — un bond énorme. Mais on est toujours à 712 Mo pour une petite app Flask. Il reste du travail.

## Correctif n°2 — moins de layers, moins de surcharge {#fix-2--fewer-layers-less-overhead}

Regardez à nouveau la liste des layers de `Dockerfile.bad`. Chaque instruction `RUN` distincte crée son propre layer. Même si un layer n'ajoute « que » un répertoire ou quelques kilo-octets, chaque layer a un surcoût de métadonnées — et surtout, séparer l'installation du nettoyage rend *impossible* de les garder dans le même layer.

La solution : regrouper les opérations liées dans une seule chaîne `RUN` avec `&&` :

<Snippet
  filename="Dockerfile.v3"
  source="./files/Dockerfile.v3"
  defaultOpen={true}
/>

Au-delà du nombre réduit de layers, notez les commandes `find` à la fin : elles suppriment tous les fichiers compilés `.pyc` et les répertoires `__pycache__` que pip crée pendant l'installation. Du gaspillage pur dans une image de production.

<Terminal title="user@machine: ~/myapp" wrap={true}>
$ docker build -t myapp:v3 -f Dockerfile.v3 .

$ docker images myapp

REPOSITORY   TAG    IMAGE ID       SIZE
myapp        bad    3f8c1a9e2b71   1.19GB
myapp        v2     7a4e0f1c9d83    712MB
myapp        v3     2b9d4e7f1c05    689MB
</Terminal>

L'écart entre v2 et v3 est modeste ici — environ 23 Mo. La vraie valeur du regroupement des instructions `RUN` est la clarté et la justesse : vous ne pouvez plus placer accidentellement le nettoyage dans un layer différent.

<AlertBox variant="important" title="Mais 689 Mo, c'est encore énorme pour une app Flask">
On a toujours `build-essential`, `python3-dev`, `libssl-dev`, `pkg-config`, `wget` et `git` dans l'image de production. Ce sont des outils de build — ils étaient nécessaires pour compiler certains packages pip, mais ils n'ont rien à faire dans l'image qui tourne en production. C'est là que l'approche single-stage atteint son plafond.
</AlertBox>

## Correctif n°3 — le build multi-stage {#fix-3--the-multi-stage-build}

L'idée centrale d'un build multi-stage est simple : utiliser un `FROM` pour construire, un autre `FROM` pour exécuter. L'étape builder peut être aussi grosse qu'elle veut — outils, caches, compilateurs — parce que seule l'étape finale est expédiée.

<Snippet
  filename="Dockerfile.multistage"
  source="./files/Dockerfile.multistage"
  defaultOpen={true}
/>

Ce qui se passe ici :

1. `FROM python:3.12 AS builder` — image Python complète, utilisée uniquement pour installer les packages
2. `pip install --target ./packages` — installe tout dans un répertoire local (pas à l'échelle système)
3. `FROM python:3.12-slim AS production` — l'image de base slim, environ 130 Mo
4. `COPY --from=builder /build/packages ./packages` — seuls les packages installés franchissent la frontière ; pas d'outils de build, pas de cache pip, pas de listes apt

<Terminal title="user@machine: ~/myapp" wrap={true}>
$ docker build -t myapp:multistage -f Dockerfile.multistage .

$ docker images myapp

REPOSITORY   TAG          IMAGE ID       SIZE
myapp        bad          3f8c1a9e2b71   1.19GB
myapp        v2           7a4e0f1c9d83    712MB
myapp        v3           2b9d4e7f1c05    689MB
myapp        multistage   9c3a1f8e4b22    247MB
</Terminal>

247 Mo — une réduction de 80 % par rapport à notre point de départ. Et le score dive :

<Terminal title="user@machine: ~/myapp" wrap={true} source="./files/terminal_dive_multistage.txt" />

99,71 % d'efficacité. Les 4 Ko d'octets « gaspillés » restants sont du bruit de fond — des métadonnées de layers Docker inévitables.

<AlertBox variant="tip" title="Choisir la bonne base slim">
`python:3.12-slim` est le bon compromis pour la plupart des apps Python. `python:3.12-alpine` est encore plus petite (environ 20 Mo) mais utilise `musl libc` au lieu de `glibc`, ce qui peut causer des problèmes de compatibilité avec des wheels binaires comme `numpy` ou `pandas`. Testez avant de vous engager sur Alpine pour une stack orientée données.
</AlertBox>

Les builds multi-stage sont aussi la bonne approche pour les langages compilés. Si vous construisez une app Go, Rust ou C, l'étape builder contient toute la chaîne d'outils du compilateur, et seul le binaire final atterrit dans l'étape de production. Ce qui nous amène à la section bonus.

## Bonus — FROM scratch : le minimum absolu {#bonus--from-scratch-the-absolute-minimum}

`FROM scratch` est un mot-clé Docker spécial — ce n'est pas un nom d'image, c'est un signal indiquant au builder Docker que la nouvelle image doit démarrer complètement vide. Pas de shell, pas de gestionnaire de packages, pas de libc, rien du tout. Juste les fichiers que vous `COPY` explicitement dedans.

Ça ne fonctionne que si votre application est un binaire autonome sans aucune dépendance externe. Du Go compilé statiquement en est l'exemple parfait :

<Snippet
  filename="Dockerfile.scratch"
  source="./files/Dockerfile.scratch"
  defaultOpen={true}
/>

<Snippet
  filename="main.go"
  source="./files/main.go"
  defaultOpen={false}
/>

Les flags `-ldflags '-w -s'` suppriment les informations de debug et la table des symboles, ce qui retire encore quelques Mo au binaire.

<Terminal title="user@machine: ~/myserver" wrap={true}>
$ docker build -t myserver:scratch -f Dockerfile.scratch .

$ docker images myserver:scratch

REPOSITORY   TAG       IMAGE ID       SIZE
myserver     scratch   1a2b3c4d5e6f    6.88MB
</Terminal>

6,88 Mo. Moins de 7 Mo pour un serveur HTTP de production. Et dive ?

<Terminal title="user@machine: ~/myserver" wrap={true} source="./files/terminal_dive_scratch.txt" />

100,00 % d'efficacité. 0 octet gaspillé. Il n'y a littéralement plus rien à améliorer.

<AlertBox variant="note" title="FROM scratch n'est pas toujours pratique">
Une image scratch n'a aucun shell — `docker exec mycontainer sh` échouera. Pas de shell signifie pas de scripts shell dans votre entrypoint, pas de `ping`, pas de `curl` pour des health checks depuis l'intérieur du container. Pour le debug, envisagez plutôt `gcr.io/distroless/static` : presque aussi petite que scratch, elle ajoute les certificats CA et les données de fuseaux horaires, et elle est maintenue par Google pour les correctifs de sécurité. Elle n'a pas non plus de shell, mais son tag `:debug` en embarque un (busybox).
</AlertBox>

## Dive comme garde-fou qualité en CI {#dive-as-a-ci-quality-gate}

Lancer dive manuellement est utile pendant le développement, mais la vraie puissance est dans le mode `--ci` — il lit un fichier de configuration et échoue avec un code de sortie non nul si votre image ne respecte pas les seuils. Branchez ça directement dans votre pipeline.

Créez un `.dive-ci.yaml` à la racine de votre projet :

<Snippet
  filename=".dive-ci.yaml"
  source="./files/dive-ci-config.yaml"
  defaultOpen={true}
/>

Puis ajoutez une étape dans votre pipeline CI :

<Terminal title="CI pipeline step" wrap={true}>
$ docker run --rm -e CI=true \
    -v /var/run/docker.sock:/var/run/docker.sock \
    -v "$(pwd)/.dive-ci.yaml:/.dive-ci.yaml" \
    wagoodman/dive:latest --ci-config /.dive-ci.yaml myapp:latest
</Terminal>

Si l'efficacité de l'image descend sous 95 % ou si les octets gaspillés dépassent 20 Mo, l'étape échoue et le déploiement n'a jamais lieu. Plutôt cool, non ?

<AlertBox variant="tip" title="Quels seuils ont du sens ?">
`lowestEfficiency: 0.95` et `highestWastedBytes: "20mb"` sont des valeurs par défaut raisonnables pour un premier passage. Augmentez `highestWastedBytes` si votre image inclut légitimement de gros assets statiques (polices, modèles, jeux de données) qu'on ne peut pas isoler proprement.
</AlertBox>

## Claude Code — automatiser toute la boucle {#claude-code--automate-the-entire-loop}

Tout ce qu'on a fait manuellement — lancer dive, lire le JSON, repérer les layers gaspilleurs, décider quoi corriger, éditer le Dockerfile, reconstruire, relancer — est une boucle répétable. Si vous utilisez <Link to="https://claude.ai/code">Claude Code</Link>, vous pouvez piloter le tout avec une seule slash command :

```text
/docker-dive-optimization
```

Elle découvre automatiquement le Dockerfile principal du projet (ou accepte un chemin ou un tag d'image en argument), construit l'image, lance dive en mode JSON et classe chaque constat dans trois catégories — qui correspondent directement aux patterns qu'on a appliqués à la main dans cet article.

**Catégorie A — à corriger tout de suite** : du gaspillage mécanique, incontestablement faux. Un `apt-get clean` dans un `RUN` séparé de l'installation, un `--no-cache` manquant sur un `apk add`, un répertoire de cache non nettoyé dans le layer qui l'a créé. Claude applique la modification du Dockerfile, reconstruit, et relance dive pour vérifier le gain avant d'annoncer le succès.

**Catégorie B — proposer et attendre** : les constats où la bonne réponse demande un jugement. Passer de `python:3.12` à `python:3.12-slim` dans une étape de production. Introduire un build multi-stage là où il n'y en a pas. Remplacer un runtime de 300 Mo présent uniquement pour un seul appel CLI par un binaire autonome. Claude présente les preuves au niveau des layers et le compromis, puis attend votre décision avant de toucher à quoi que ce soit.

**Catégorie C — TODOs** : tout ce qui demande des recherches avant d'y toucher. Consigné sous forme d'éléments numérotés dans `.todos/` pour ne rien perdre entre deux sessions.

<AlertBox variant="tip" title="Ciblez n'importe quelle image ou Dockerfile">
La commande utilise par défaut le Dockerfile du projet, mais elle accepte directement un chemin ou un tag d'image :

```text
/docker-dive-optimization myapp:latest
/docker-dive-optimization ./services/api/Dockerfile
```

Vous pouvez copier le fichier de commande dans le répertoire `.claude/commands/` de n'importe quel projet — elle détermine automatiquement s'il faut utiliser `docker compose build` ou un simple `docker build`, donc aucun câblage spécifique au projet n'est nécessaire.
</AlertBox>

Le découpage en trois catégories reflète les arbitrages de cet article. Nettoyer le cache apt dans le même layer, c'est de la catégorie A — aucune discussion, on merge et on vérifie. Passer à un build multi-stage, c'est de la catégorie B — de vrais compromis à examiner d'abord. Remplacer un binaire de niche que vous n'avez jamais audité, c'est de la catégorie C — on se renseigne avant de toucher. La même analyse qu'on a faite à la main, automatisée.

Pour le prouver : j'ai lancé `/docker-dive-optimization` sur le blog même que vous êtes en train de lire. L'image du devcontainer avait gonflé à **2,5 Go**, affichait 89,95 % d'efficacité et transportait 433 Mo d'octets gaspillés — essentiellement hérités d'une base lourde `mcr.microsoft.com/devcontainers/javascript-node:20-bookworm` qui embarquait silencieusement oh-my-zsh, subversion et toute une chaîne d'outils de build C/C++ que personne n'avait demandée. La catégorie A a repéré un `chown -R` redondant qui forçait l'overlay FS de Docker à copier 1 410 fichiers dans un layer inutile de 21 Mo. La catégorie B a signalé l'image de base et 996 Mo de `node_modules` intégrés à chaque build.

![dive result before and after optimization on this blog](./images/final_result.png)

**De 2,5 Go à 735 Mo — une réduction de 70 %, avec une efficacité qui passe de 89,95 % à 98,75 %.** Le simple remplacement de l'image de base spécifique au devcontainer par `node:20-bookworm-slim` a économisé plus d'un gigaoctet. Déplacer `node_modules` vers un volume Docker nommé à l'exécution a récupéré 996 Mo de plus. Toute la session — reconstruction et relance de dive pour vérifier comprises — a pris moins de quinze minutes.

## Récapitulons {#putting-it-all-together}

Voici la progression qu'on a suivie :

<StepsCard
  variant="remember"
  title="Le parcours en quatre étapes"
  steps={[
    { content: "**Départ (Dockerfile.bad) — 1,19 Go, 61 % d'efficacité** : `RUN apt-get update` séparé, aucun nettoyage de cache, outils de build dans l'image finale." },
    { content: "**v2 — 712 Mo, 98 % d'efficacité** : nettoyer le cache et les listes `apt` dans la même instruction `RUN` que celle qui les installe." },
    { content: "**v3 — 689 Mo, 98 % d'efficacité** : regrouper toutes les étapes d'installation dans une seule chaîne `RUN`, supprimer les fichiers `.pyc`." },
    { content: "**Multi-stage — 247 Mo, 99,7 % d'efficacité** : utiliser une étape builder distincte ; seuls les packages installés passent dans l'image de production slim." },
    { content: "**Bonus (FROM scratch) — 6,88 Mo, 100 % d'efficacité** : binaire compilé statiquement, aucune image de base." },
  ]}
/>

## Conclusion {#conclusion}

Il existe une version de cette histoire où vous expédiez une image de 1,2 Go en production parce que ça marche — et vous ne regardez jamais en arrière. J'y suis passé. L'app tourne, l'équipe livre, personne ne se plaint. Jusqu'au jour où vous regardez la facture de stockage de votre registry, ou votre temps de cold start sur une plateforme serverless, ou le temps de pull sur un runner CI avec un cache tout neuf.

`dive` rend visible l'invisible. Une fois que vous avez vu 438 Mo d'octets gaspillés affichés en rouge, impossible de l'oublier. Les correctifs n'ont rien d'exotique — nettoyer dans le même layer, combiner vos instructions `RUN`, utiliser des builds multi-stage. Ce sont des choses que tout praticien Docker devrait connaître par cœur, et vous avez maintenant un outil qui vous dira immédiatement si vous en avez oublié une.

Pour plus de contexte sur l'écriture de Dockerfiles dignes de la production, <Link to="/blog/docker-prod-devcontainer">One Docker Image for Production and Devcontainers</Link> couvre l'approche source unique de vérité, où un seul Dockerfile gère proprement les deux environnements. Et si vous cherchez un autre outil Docker orienté terminal, il y a un article compagnon sur <Link to="/blog/lazydocker">lazydocker</Link> — un dashboard TUI complet pour gérer vos containers et vos logs sans quitter le terminal.
