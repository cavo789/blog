---
slug: docker-dive
title: "Docker Dive — radiographiez vos images et éliminez le gaspillage"
description: "Utilisez dive pour inspecter chaque layer d'une image Docker, repérer les mégaoctets gaspillés cachés par des fichiers supprimés, et passer pas à pas d'une image gonflée de 1 Go à un build compact et efficace."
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
  - date: 2026-12-27
    note: "Rebuilt every image and replaced all sizes and dive scores with measured ones; the starting Dockerfile now contains real waste, and the CI thresholds match the final image."
  - date: 2026-12-27
    note: "Updated the Python packages (Flask 3.1, requests 2.34, NumPy 2.5, pandas 3.1, scikit-learn 1.10) and measured the multi-stage image again."
  - date: 2026-12-28
    note: "Added the source of the `/docker-dive-optimization` command and of the skill it loads."
---

<!-- cspell:ignore wagoodman pyc scikit -->

![Docker Dive — radiographiez vos images et éliminez le gaspillage](/img/v2/docker_dive.webp)

<TLDR>
`dive` est un outil open source en terminal qui affiche chaque layer d'une image Docker sous forme d'arborescence de fichiers interactive, en mettant en évidence les fichiers gaspillés — présents dans un layer mais supprimés dans un layer ultérieur, et pourtant toujours inclus dans l'image finale. Cet article part d'un Dockerfile volontairement raté, montre comment dive expose le gaspillage, puis le corrige en trois étapes : nettoyage des caches apt dans le même layer, fusion de plusieurs instructions `RUN` en une seule, et passage à un build multi-stage qui réduit l'image de plus de moitié. En bonus, on pousse l'idée à l'extrême avec `FROM scratch` — une image qui contient un seul binaire et rien d'autre.
</TLDR>

Zut. Je viens de lancer `docker images` et voilà ce que j'ai vu : `myapp:latest — 1.06 GB`. Une application web Python avec cinq dépendances, et elle a gonflé au-delà du gigaoctet. Quelque chose cloche sérieusement dans ce Dockerfile.

Le problème avec les images Docker obèses, c'est qu'il est invisible tant qu'on ne le cherche pas. Vos containers démarrent, votre app tourne, tout semble normal — et pendant ce temps vous envoyez des centaines de mégaoctets de listes de packages et d'outils de build en production à chaque déploiement.

C'est là qu'intervient <Link to="https://github.com/wagoodman/dive">dive</Link>. C'est un inspecteur d'images en terminal qui permet de naviguer dans les layers de n'importe quelle image Docker, de voir exactement ce que chaque instruction `RUN`, `COPY` et `ADD` a ajouté ou supprimé, et d'obtenir un score d'efficacité sans pitié en bas de l'écran. Voyez ça comme une machine à rayons X pour vos images.

<!-- truncate -->

## Qu'est-ce que Dive ? {#what-is-dive}

Au fond, une image Docker est une pile de layers en lecture seule. Chaque instruction de votre Dockerfile qui touche au système de fichiers crée un nouveau layer. `apt-get install` — nouveau layer. `pip install` — nouveau layer. `COPY` — nouveau layer.

Voilà le piège : si vous installez un package au layer 3, puis que vous supprimez son cache au layer 5, les données du cache sont *toujours dans l'image*. La suppression ne fait que marquer les fichiers comme « opaques » dans le layer supérieur — les octets du layer 3 sont toujours là, téléchargés à chaque `docker pull`.

`dive` rend tout ça visible. Panneau de gauche : l'arborescence de fichiers du layer sélectionné. Panneau de droite : la liste des layers avec leurs tailles. En bas : votre score d'efficacité et l'espace total gaspillé.

<AlertBox variant="tip" title="Raccourcis clavier dans dive">
Appuyez sur `Tab` pour basculer entre la liste des layers et l'arborescence de fichiers. Les flèches permettent de naviguer entre les layers. `Space` plie/déplie les répertoires de l'arborescence. Les fichiers en jaune sont modifiés, ceux en rouge sont supprimés — ces derniers sont vos octets gaspillés.
</AlertBox>

## Lancer Dive — aucune installation nécessaire {#running-dive--no-installation-needed}

Vous me connaissez bien maintenant ; j'aime containeriser les choses. Et `dive` dispose d'une image Docker officielle, donc aucune raison d'installer quoi que ce soit sur votre host :

<Terminal title="user@machine: ~/myapp" wrap={true}>
$ docker run --rm -it -v /var/run/docker.sock:/var/run/docker.sock wagoodman/dive:latest myapp:latest
</Terminal>

Le montage `-v /var/run/docker.sock:/var/run/docker.sock` est obligatoire : c'est par là que le container `dive` accède au daemon Docker de votre host pour inspecter les images. Si ça vous met mal à l'aise — et c'est une inquiétude légitime — consultez l'<Link to="/blog/docker-out-of-docker-dood">article sur Docker-out-of-Docker</Link> pour le contexte sécurité autour du montage du socket.

Si vous préférez un binaire local, `dive` est disponible sur Linux, macOS et Windows :

<Terminal title="user@machine: ~" wrap={true}>
$ wget -q https://github.com/wagoodman/dive/releases/download/v0.13.1/dive_0.13.1_linux_amd64.tar.gz -O - | tar xz dive && sudo mv dive /usr/local/bin/
</Terminal>

Dans les deux cas, l'usage est identique : `dive <image-name>`.

## Le patient : un Dockerfile volontairement catastrophique {#the-patient-a-deliberately-terrible-dockerfile}

Construisons quelque chose de vraiment mauvais, histoire d'avoir de la matière à analyser. Notre app est une minuscule API Flask — rien d'extraordinaire, juste assez pour tirer de vraies dépendances :

<Snippet
  filename="app.py"
  source="./files/app.py"
  defaultOpen={true}
/>

Et le Dockerfile — écrit sans la moindre considération pour la taille de l'image :

<Snippet
  filename="Dockerfile.bad"
  source="./files/Dockerfile.bad"
  defaultOpen={true}
/>

Construisons-le pour voir à quoi on a affaire :

<Terminal title="user@machine: ~/myapp" wrap={true} source="./files/terminal_build_bad.txt" />

1,06 Go. Pour une app Flask d'un seul fichier. Voyons exactement pourquoi.

## Le diagnostic : ce que dive révèle {#the-diagnosis-what-dive-reveals}

<Terminal title="user@machine: ~/myapp" wrap={true}>
$ docker run --rm -it -v /var/run/docker.sock:/var/run/docker.sock wagoodman/dive:latest myapp:bad
</Terminal>

Dans la TUI interactive, le panneau de droite (la liste des layers) ressemblera à ceci :

```plaintext
Cmp   Size  Command
      78 MB  FROM ubuntu:24.04
      57 MB  RUN apt-get update
     495 MB  RUN apt-get install -y curl wget git python3...
     425 MB  RUN pip3 install flask requests numpy pandas...
       0 B   RUN rm -rf /var/lib/apt/lists/*
       0 B   RUN mkdir /app
     259 B   COPY app.py /app/
```

Le panneau de gauche affiche l'arborescence du layer sélectionné. Quand vous sélectionnez le layer `apt-get update`, vous verrez `/var/lib/apt/lists/` rempli de 57 Mo de fichiers d'index de packages. Le layer `rm -rf` qui suit pèse 0 B : il masque ces fichiers, il ne rend pas l'espace.

Pour un résultat non interactif et scriptable, utilisez le mode CI :

<Terminal title="user@machine: ~/myapp" wrap={true} source="./files/terminal_dive_bad.txt" />

**130 Mo gaspillés, et la vérification échoue.** La première ligne de la liste désigne le coupable principal : les listes de packages, supprimées un layer trop tard. Elles représentent 57 Mo.

Les 72 Mo restants viennent des fichiers système (`libcrypto`, `perl`, `libc`) : `apt-get install` met à jour des packages que `ubuntu:24.04` contient déjà, donc l'image embarque les deux versions.

<AlertBox variant="coreConcept" title="Que signifie exactement « octets gaspillés » ?">
Dive compte un fichier comme « gaspillé » quand il existe dans un layer inférieur mais est supprimé ou écrasé dans un layer supérieur. Les octets d'origine du layer inférieur sont toujours physiquement présents dans l'image — ils sont simplement invisibles dans le container en cours d'exécution. Chaque `docker pull` les télécharge quand même.

Un outil dont vous n'avez jamais eu besoin ne compte pas : `dive` voit un fichier toujours présent, pas un fichier inutile. Un bon score ne signifie pas une petite image.
</AlertBox>

## Correctif n°1 — nettoyer le bazar d'apt dans le même layer {#fix-1--clean-up-the-apt-mess-in-the-same-layer}

La première erreur, et la plus fréquente : nettoyer dans un `RUN` postérieur à celui qui a créé les fichiers. La règle est simple — **tout ce que vous voulez faire disparaître doit être supprimé dans la même instruction `RUN`**.

<Snippet
  filename="Dockerfile.v2"
  source="./files/Dockerfile.v2"
  defaultOpen={true}
/>

Le changement clé, c'est la place du nettoyage : `apt-get clean && rm -rf /var/lib/apt/lists/* /tmp/* /var/tmp/*` termine désormais le bloc `RUN` d'installation apt. Ça s'exécute *dans le même layer*, donc les fichiers de cache ne sont jamais committés dans l'image.

<Terminal title="user@machine: ~/myapp" wrap={true} source="./files/terminal_build_v2.txt" />

999 Mo au lieu de 1,06 Go : les 57 Mo de listes de packages ont disparu. Confirmons avec dive :

<Terminal title="user@machine: ~/myapp" wrap={true} source="./files/terminal_dive_v2.txt" />

La vérification passe, avec 96,34 % d'efficacité. Il ne reste que les 72 Mo de fichiers système mis à jour. Mais on est toujours à 999 Mo pour une petite app Flask. Il y a encore du travail.

## Correctif n°2 — moins de layers, moins de surcharge {#fix-2--fewer-layers-less-overhead}

Reprenez la liste des layers de `Dockerfile.bad`. Chaque instruction `RUN` distincte crée son propre layer. Même si un layer n'ajoute « que » un répertoire ou quelques kilo-octets, chaque layer a un surcoût de métadonnées — et surtout, séparer l'installation du nettoyage rend *impossible* de les garder dans le même layer.

La solution : fusionner les opérations liées en une seule chaîne `RUN` avec `&&` :

<Snippet
  filename="Dockerfile.v3"
  source="./files/Dockerfile.v3"
  defaultOpen={true}
/>

Au-delà du nombre réduit de layers, remarquez les commandes `find` à la fin : elles suppriment tous les fichiers compilés `.pyc` et les répertoires `__pycache__` créés par pip pendant l'installation. Python peut les recréer quand il en a besoin.

<Terminal title="user@machine: ~/myapp" wrap={true} source="./files/terminal_build_v3.txt" />

v3 fait 118 Mo de moins que v2, et c'est le poids des fichiers `.pyc`. Les supprimer dans un `RUN` séparé n'aurait rien économisé. `dive` signale toujours les mêmes 72 Mo de gaspillage : à ses yeux, les fichiers `.pyc` n'ont jamais été du gaspillage, juste des fichiers dont vous pouvez vous passer.

<AlertBox variant="important" title="Mais 881 Mo, ça reste énorme pour une app Flask">
On a toujours `build-essential`, `python3-dev`, `libssl-dev`, `pkg-config`, `wget` et `git` dans l'image de production. Ce sont des outils de build — ils étaient nécessaires pour compiler certains packages pip, mais ils n'ont rien à faire dans l'image qui tourne en production. C'est là que l'approche single-stage atteint sa limite.
</AlertBox>

## Correctif n°3 — le build multi-stage {#fix-3--the-multi-stage-build}

L'idée centrale d'un build multi-stage est simple : un `FROM` pour construire, un autre `FROM` pour exécuter. Le stage builder peut être aussi gros qu'il veut — outils, caches, compilateurs — parce que seul le stage final est livré.

<Snippet
  filename="Dockerfile.multistage"
  source="./files/Dockerfile.multistage"
  defaultOpen={true}
/>

Ce qui se passe ici :

1. `FROM python:3.12 AS builder` — image Python complète, utilisée uniquement pour installer les packages
2. `pip install --target ./packages` — installe tout dans un répertoire local (pas à l'échelle du système)
3. `FROM python:3.12-slim AS production` — l'image de base slim, environ 130 Mo
4. `COPY --from=builder /build/packages ./packages` — seuls les packages installés franchissent la frontière ; pas d'outils de build, pas de cache pip, pas de listes apt

<Terminal title="user@machine: ~/myapp" wrap={true} source="./files/terminal_build_multistage.txt" />

475 Mo — moins de la moitié de notre point de départ. Les packages Python en représentent à eux seuls 347 Mo (numpy, pandas et scikit-learn sont volumineux), donc il reste peu à gagner. Et le score dive :

<Terminal title="user@machine: ~/myapp" wrap={true} source="./files/terminal_dive_multistage.txt" />

97,46 % d'efficacité. Les 22 Mo restants sont des fichiers système mis à jour à l'intérieur même de l'image de base `python:3.12-slim` : rien dans notre Dockerfile ne les provoque.

<AlertBox variant="tip" title="Choisir la bonne base slim">
`python:3.12-slim` est le bon compromis pour la plupart des apps Python. `python:3.12-alpine` est encore plus petite (environ 20 Mo) mais utilise `musl libc` au lieu de `glibc`, ce qui peut causer des problèmes de compatibilité avec des wheels binaires comme `numpy` ou `pandas`. Testez avant de vous engager sur Alpine pour une stack orientée données.
</AlertBox>

Les builds multi-stage sont aussi la bonne approche pour les langages compilés. Si vous construisez une app Go, Rust ou C, le stage builder contient toute la toolchain du compilateur, et seul le binaire final atterrit dans le stage de production. Ce qui nous amène à la section bonus.

## Bonus — FROM scratch : le minimum absolu {#bonus--from-scratch-the-absolute-minimum}

`FROM scratch` est un mot-clé spécial de Docker — ce n'est pas un nom d'image, c'est un signal au builder Docker indiquant que la nouvelle image doit démarrer complètement vide. Pas de shell, pas de gestionnaire de packages, pas de libc, rien du tout. Juste les fichiers que vous y copiez explicitement avec `COPY`.

Ça ne fonctionne que si votre application est un binaire autonome sans aucune dépendance externe. Le Go compilé statiquement en est l'exemple type :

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

Les flags `-ldflags '-w -s'` suppriment les informations de debug et la table des symboles, ce qui retire quelques Mo de plus au binaire.

<Terminal title="user@machine: ~/myserver" wrap={true} source="./files/terminal_build_scratch.txt" />

5,8 Mo. Moins de 6 Mo pour un serveur HTTP. Et dive ?

<Terminal title="user@machine: ~/myserver" wrap={true} source="./files/terminal_dive_scratch.txt" />

100,00 % d'efficacité. 0 octet gaspillé. Il n'y a littéralement plus rien à améliorer.

<AlertBox variant="note" title="FROM scratch n'est pas toujours pratique">
Une image scratch n'a aucun shell — `docker exec mycontainer sh` échouera. Pas de shell signifie pas de scripts shell dans votre entrypoint, pas de `ping`, pas de `curl` pour les health checks depuis l'intérieur du container. Pour le debug, envisagez plutôt `gcr.io/distroless/static` : presque aussi petite que scratch, elle ajoute les certificats CA et les données de fuseaux horaires, et elle est maintenue par Google pour les correctifs de sécurité. Elle n'a pas de shell non plus, mais son tag `:debug` en embarque un (busybox).
</AlertBox>

## Dive comme garde-fou qualité en CI {#dive-as-a-ci-quality-gate}

Lancer dive manuellement est utile pendant le développement, mais la vraie puissance est dans le mode `--ci` — il lit un fichier de configuration et échoue avec un code de sortie non nul si votre image ne respecte pas les seuils. Branchez-le directement dans votre pipeline.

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

Si l'efficacité de l'image descend sous 95 %, ou si les octets gaspillés dépassent 30 Mo ou 10 % de ce que vous avez ajouté à l'image de base, l'étape échoue et le déploiement n'a jamais lieu. Avec ces règles, `bad`, `v2` et `v3` sont rejetées et `multistage` passe. Plutôt cool, non ?

<AlertBox variant="tip" title="Quels seuils ont du sens ?">
`lowestEfficiency: 0.95` et `highestWastedBytes: "30mb"` sont des valeurs par défaut raisonnables pour un premier passage : l'image de base à elle seule peut apporter quelque 20 Mo de gaspillage. Augmentez `highestWastedBytes` si votre image inclut légitimement de gros assets statiques (polices, modèles, jeux de données) qu'on ne peut pas séparer proprement.
</AlertBox>

## Claude Code — automatiser toute la boucle {#claude-code--automate-the-entire-loop}

Tout ce qu'on a fait à la main — lancer dive, lire le JSON, repérer les layers gaspilleurs, décider quoi corriger, éditer le Dockerfile, reconstruire, relancer — est une boucle répétable. Si vous utilisez <Link to="https://claude.ai/code">Claude Code</Link>, vous pouvez piloter l'ensemble avec une seule commande slash :

```text
/docker-dive-optimization
```

Elle découvre automatiquement le Dockerfile principal du projet (ou accepte un chemin ou un tag d'image en argument), construit l'image, lance dive en mode JSON, et classe chaque constat dans trois catégories — qui correspondent directement aux patterns qu'on a appliqués à la main dans cet article.

**Catégorie A — corriger tout de suite** : gaspillage mécanique, sans ambiguïté. Un `apt-get clean` placé dans un `RUN` séparé de l'installation, un `--no-cache` manquant sur un `apk add`, un répertoire de cache non nettoyé dans le layer qui l'a créé. Claude applique la modification du Dockerfile, reconstruit et relance dive pour vérifier le gain avant d'annoncer le succès.

**Catégorie B — proposer et attendre** : les constats dont la bonne réponse demande un jugement. Passer de `python:3.12` à `python:3.12-slim` dans un stage de production. Introduire un build multi-stage là où il n'y en a pas. Remplacer un runtime de 300 Mo présent uniquement pour un seul appel CLI par un binaire autonome. Claude présente les preuves au niveau des layers et le compromis, puis attend votre décision avant de toucher à quoi que ce soit.

**Catégorie C — TODOs** : tout ce qui nécessite des recherches avant d'y toucher. Consigné sous forme d'éléments numérotés dans `.todos/` pour ne pas se perdre entre deux sessions.

<AlertBox variant="tip" title="Cibler n'importe quelle image ou Dockerfile">
Par défaut, la commande vise le Dockerfile du projet, mais elle accepte directement un chemin ou un tag d'image :

```text
/docker-dive-optimization myapp:latest
/docker-dive-optimization ./services/api/Dockerfile
```

Vous pouvez copier les deux fichiers ci-dessous dans le répertoire `.claude/` de n'importe quel projet — la commande détecte automatiquement s'il faut utiliser `docker compose build` ou un simple `docker build`, donc aucun câblage spécifique au projet n'est nécessaire.
</AlertBox>

Le premier fichier est la commande elle-même, à enregistrer sous `.claude/commands/docker-dive-optimization.md` :

<Snippet
  filename=".claude/commands/docker-dive-optimization.md"
  source="./files/docker-dive-optimization.md"
  defaultOpen={false}
/>

La commande commence par charger un skill, qui explique comment lancer dive et comment classer ses constats dans les trois catégories. À enregistrer sous `.claude/skills/docker-image-slimming/SKILL.md` :

<Snippet
  filename=".claude/skills/docker-image-slimming/SKILL.md"
  source=".claude/skills/docker-image-slimming/SKILL.md"
  defaultOpen={false}
/>

Le découpage en trois catégories reflète les arbitrages de cet article. Nettoyer le cache apt dans le même layer, c'est la catégorie A — aucune discussion, on merge et on vérifie. Passer à un build multi-stage, c'est la catégorie B — de vrais compromis à examiner d'abord. Remplacer un binaire de niche que vous n'avez jamais audité, c'est la catégorie C — recherche avant de toucher. La même analyse qu'on a faite manuellement, automatisée.

Pour la preuve : j'ai lancé `/docker-dive-optimization` sur le blog même que vous êtes en train de lire. L'image du devcontainer avait gonflé à **2,5 Go**, affichait 89,95 % d'efficacité et portait 433 Mo d'octets gaspillés — hérités pour l'essentiel d'une base `mcr.microsoft.com/devcontainers/javascript-node:20-bookworm` lourde qui embarquait silencieusement oh-my-zsh, subversion et une toolchain C/C++ complète que personne n'avait demandée. La catégorie A a repéré un `chown -R` redondant qui forçait l'overlay FS de Docker à copier 1 410 fichiers dans un layer inutile de 21 Mo. La catégorie B a signalé l'image de base et 996 Mo de `node_modules` intégrés à chaque build.

![résultat dive avant et après optimisation sur ce blog](./images/final_result.png)

**De 2,5 Go à 735 Mo — une réduction de 70 %, efficacité passée de 89,95 % à 98,75 %.** Le simple remplacement de l'image de base spécifique au devcontainer par `node:20-bookworm-slim` a économisé plus d'un gigaoctet. Déplacer `node_modules` vers un volume Docker nommé à l'exécution a récupéré 996 Mo de plus. Toute la session — y compris le rebuild et la relance de dive pour vérifier — a pris moins de quinze minutes.

## Récapitulons {#putting-it-all-together}

Voici la progression qu'on a suivie :

<StepsCard
  variant="remember"
  title="Le parcours en quatre étapes"
  steps={[
    { content: "**Départ (Dockerfile.bad) — 1,06 Go, 130 Mo gaspillés** : listes de packages supprimées dans un layer ultérieur, outils de build dans l'image finale." },
    { content: "**v2 — 999 Mo, 72 Mo gaspillés** : nettoyer le cache et les listes `apt` dans la même instruction `RUN` que celle qui les installe." },
    { content: "**v3 — 881 Mo, 72 Mo gaspillés** : fusionner toutes les étapes d'installation en une seule chaîne `RUN`, y supprimer les fichiers `.pyc`." },
    { content: "**Multi-stage — 475 Mo, 22 Mo gaspillés** : utiliser un stage builder séparé ; seuls les packages installés passent dans l'image de production slim." },
    { content: "**Bonus (FROM scratch) — 5,8 Mo, rien de gaspillé** : binaire compilé statiquement, aucune image de base." },
  ]}
/>

## Conclusion {#conclusion}

Il existe une version de cette histoire où vous envoyez une image de 1 Go en production parce que ça marche — et vous ne vous retournez jamais. J'y suis passé. L'app tourne, l'équipe livre, personne ne se plaint. Jusqu'au jour où vous regardez la facture de stockage de votre registry, ou votre temps de démarrage à froid sur une plateforme serverless, ou le temps de pull sur un runner CI avec un cache vide.

`dive` rend l'invisible visible. Une fois que vous avez vu 130 Mo d'octets gaspillés avec le nom des fichiers à côté, impossible de l'oublier. Les correctifs n'ont rien d'exotique — nettoyer dans le même layer, combiner les instructions `RUN`, utiliser des builds multi-stage. Ce sont des choses que tout praticien Docker devrait connaître par cœur, et vous avez maintenant un outil qui vous dira immédiatement si vous en avez oublié une.

Pour plus de contexte sur l'écriture de Dockerfiles de niveau production, <Link to="/blog/docker-prod-devcontainer">One Docker Image for Production and Devcontainers</Link> couvre l'approche source unique de vérité où un seul Dockerfile gère proprement les deux environnements. Et si vous cherchez un autre outil Docker orienté terminal, il y a un article compagnon sur <Link to="/blog/lazydocker">lazydocker</Link> — un dashboard TUI complet pour gérer vos containers et vos logs sans quitter le terminal.
