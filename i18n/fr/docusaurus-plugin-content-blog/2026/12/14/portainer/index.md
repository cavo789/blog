---
slug: portainer
title: "Portainer : un dashboard web pour Docker, à un fichier Compose de distance"
authors: [christophe, claude]
image: /img/v2/portainer.webp
mainTag: docker
tags: [docker, self-hosted]
date: 2026-12-14
description: "Portainer est un dashboard web pour Docker : containers, images, volumes, réseaux et stacks, accessibles depuis n'importe quel appareil du LAN. Cet article l'installe avec l'image officielle Community Edition et le compare à lazydocker, vu dans l'article précédent — mêmes informations, pièce différente."
language: fr
ai_assisted: true
updates:
  - date: 2026-12-26
    note: "Added a note: [Portainer announced](https://www.portainer.io/blog/portainer-3-0-is-coming) that version 3 will have no separate Community Edition build; the Community Edition stays on 2.x and is still maintained."
---

![Portainer : un dashboard web pour Docker, à un fichier Compose de distance](/img/v2/portainer.webp)

<!-- cspell:ignoreCase portainer -->

<TLDR>
[Portainer](https://www.portainer.io/) Community Edition est un dashboard web auto-hébergé pour Docker — containers, images, volumes, réseaux, et stacks complètes déployées directement depuis un `compose.yaml` collé dans l'interface. Il tourne à partir d'une seule image officielle, ne demande aucun build, et reste accessible depuis n'importe quel navigateur du LAN plutôt que depuis le seul terminal actuellement ouvert. Cet article l'installe et trace la frontière avec <Link to="/blog/lazydocker">lazydocker</Link> : les mêmes informations sous-jacentes, mais l'un vit dans un panneau de terminal et l'autre vit à une URL.
</TLDR>

<Link to="/blog/lazydocker">lazydocker</Link> a réglé le réflexe « laisse-moi juste tout regarder » — mais uniquement depuis un terminal déjà ouvert, sur la machine devant laquelle je suis assis. Deux situations qu'il ne couvre pas : montrer un container à un collègue sans le faire entrer en SSH sur ma machine et lui expliquer quel panneau est quoi, ou vérifier depuis mon téléphone, dans le canapé, loin de tout terminal, qu'un container est toujours en bonne santé (un travail que <Link to="/blog/docker_uptime_kuma">Uptime Kuma</Link> fait aussi, mais seulement pour les services que vous y enregistrez, pas pour l'host Docker entier). Ces deux cas réclament une URL, pas un raccourci clavier.

<!-- truncate -->

## Ce que Portainer voit {#seeing-what-portainer-sees}

La page **Containers** dans le navigateur est un rendu exactement des mêmes données que celles renvoyées par l'API de Portainer — voici cette API, interrogée directement, juste après avoir pointé Portainer sur la socket Docker locale :

<Terminal source="./files/terminal_containers.txt" typewriter />

Les vrais containers de cette machine — `ollama`, `open-webui`, Portainer lui-même — tous découverts automatiquement, sans autre configuration que le montage de la socket.

<AlertBox variant="note" title="Sortie de l'API, pas une capture d'écran du navigateur">
Ce sont les mêmes données que la page Containers affiche dans le navigateur — récupérées via l'API REST de Portainer plutôt qu'en capture d'écran (`-k` parce que le certificat est auto-signé, `$JWT` étant le token renvoyé par `POST /api/auth` avec vos identifiants admin). Connectez-vous à l'interface web sur `https://localhost:9443` et le tableau Containers affiche exactement cette liste, avec les icônes de statut et un accès direct aux logs en direct.
</AlertBox>

## Ce qu'est réellement Portainer {#what-portainer-actually-is}

Portainer CE appartient à la même catégorie d'outil que lazydocker — un dashboard au-dessus des containers, images, volumes et réseaux, avec logs et stats en direct — mais construit comme une application web plutôt qu'une interface terminal. Il détecte automatiquement l'environnement Docker « local » via la même socket que celle utilisée par lazydocker, et ajoute une chose que lazydocker ne tente pas : les **Stacks**, une page où vous collez un `compose.yaml` et où Portainer le déploie pour vous, sans `docker compose up` au clavier.

<AlertBox variant="info" title="La Community Edition reste sur Portainer 2.x">
Portainer 3 est construit autour de Kubernetes et [n'aura pas de Community Edition](https://www.portainer.io/blog/portainer-3-0-is-coming) : il n'existe qu'en Business Edition, gratuite jusqu'à trois nœuds. La Community Edition utilisée ici reste sur la 2.45 LTS, qui reçoit toujours les correctifs de bugs et de sécurité. Le [cycle de vie publié](https://docs.portainer.io/start/lifecycle) prévoit la fin du support pour mars 2028. Pour un host Docker unique, rien ne change aujourd'hui.
</AlertBox>

## L'installation {#setting-it-up}

Pas de `Dockerfile` maison cette fois — Portainer fournit une image officielle prête à l'emploi, donc un `compose.yaml` suffit.

Donnez-lui un emplacement permanent, `~/tools/portainer/` :

<ProjectSetup folderName="~/tools/portainer">
  <Guideline>
    Lancez `docker compose up --detach`, récupérez le token d'installation avec `docker logs portainer 2>&1 | grep setup_token`, puis rendez-vous sur https://localhost:9443 et créez le compte admin dans les quelques minutes qui suivent.
  </Guideline>
  <Snippet filename="compose.yaml" source="./files/compose.yaml" defaultOpen={true} />
</ProjectSetup>

<AlertBox variant="highlyImportant" title="Même principe de partage de socket, aucune image à construire">
`/var/run/docker.sock` est monté ici pour la raison exacte expliquée dans <Link to="/blog/docker-out-of-docker-dood">mon article sur Docker-out-of-Docker</Link> — Portainer doit atteindre le démon Docker de l'host pour afficher ou gérer quoi que ce soit. La différence avec la démarche de cet article (et avec le `Dockerfile` de <Link to="/blog/lazydocker">lazydocker</Link>), c'est qu'il n'y a ici aucune image à construire ; l'image officielle `portainer-ce` embarque déjà tout ce qu'il lui faut.
</AlertBox>

Ensuite, lancez-le depuis ce dossier : `docker compose up --detach`.

## Premier démarrage {#first-run}

Rendez-vous sur `https://localhost:9443`. Depuis un autre appareil de votre réseau (votre téléphone, le portable d'un collègue), remplacez `localhost` par l'adresse IP de la machine qui fait tourner Docker ; <Link to="/blog/accessing-ollama-across-your-local-network">mon article sur Ollama à travers le réseau</Link> montre comment la trouver. Le navigateur va râler à propos d'un certificat auto-signé ; c'est normal, Portainer génère le sien au premier démarrage. Acceptez l'avertissement et continuez (<Link to="/blog/traefik">mettre Traefik devant Portainer</Link> fera disparaître ça, plus tard).

L'écran d'installation demande trois choses : un nom d'utilisateur admin, son mot de passe, et un **setup token**. Ce token prouve que vous êtes bien celui qui a démarré le container, et Portainer l'affiche dans ses propres logs au premier démarrage :

<Terminal source="./files/terminal_setup_token.txt" wrap={true} typewriter />

Collez la valeur qui suit `setup_token=` dans l'écran d'installation.

<AlertBox variant="caution" title="Définissez vite le mot de passe admin">
Portainer vous laisse une courte fenêtre (quelques minutes) pour créer le compte admin initial, token compris, avant de verrouiller cet endpoint pour des raisons de sécurité. Si vous êtes distrait et que vous la manquez, la solution est un redémarrage du container (`docker compose restart`), pas une réinstallation — mais ça reste un désagrément évitable.
</AlertBox>

Une fois connecté, Portainer s'est déjà branché sur l'environnement « local » — la même socket Docker que vous venez de monter. L'*Environment Wizard* vous demande simplement de le confirmer : cliquez sur **Get Started**, pas sur *Add Environments* (cette carte sert pour d'*autres* machines, voir [Gérer une autre machine](#managing-another-machine) plus bas).

<BrowserWindow url="https://localhost:9443">
  ![L'Environment Wizard de Portainer juste après la première connexion, avec les cartes Get Started et Add Environments](./images/environment_wizard.webp)
</BrowserWindow>

## Visite guidée : containers, stacks et un vrai déploiement {#a-tour-containers-stacks-and-a-real-deploy}

### Home : vos environnements {#home-your-environments}

**Get Started** vous amène sur la page **Home**, qui liste un environnement, `local` : il est *Up*, atteint via `unix:///var/run/docker.sock`, et sa ligne résume déjà la machine : containers actifs/total (`7 / 14` ici), version de Docker, cœurs CPU et mémoire.

<BrowserWindow url="https://localhost:9443">
  ![La page Home de Portainer listant l'environnement local, Up, avec 7 containers sur 14 en cours d'exécution, 16 cœurs et 50,5 Go de mémoire](./images/home_local_environment.webp)
</BrowserWindow>

Cliquez dessus : le menu de gauche se complète d'un bloc `local` avec tout ce que Portainer sait faire sur cet host Docker : **Dashboard**, **Templates**, **Stacks**, **Containers**, **Images**, **Networks**, **Volumes**, **Events** et **Host**.

### Containers : logs, stats et un shell {#containers-logs-stats-and-a-shell}

La liste **Containers** reproduit le panneau containers de lazydocker : nom, état (*running*, *healthy*, *exited - code 255*…), la stack à laquelle il appartient, son image. Chaque ligne porte de petites icônes *Quick Actions* :

<BrowserWindow url="https://localhost:9443">
  ![La liste des containers de Portainer avec l'état de chacun, les icônes Quick Actions, la stack et l'image](./images/containers_list.webp)
</BrowserWindow>

- **Logs** : la sortie du container, en direct, avec un champ de recherche et un bouton *Auto-refresh*. C'est `docker logs --follow`, sans terminal.
- **Stats** : graphiques CPU, mémoire et réseau, rafraîchis toutes les quelques secondes. Pratique pour voir quel modèle Ollama est en train de charger.
- **Console** (`>_`) : choisissez un shell (`/bin/bash` ou `/bin/sh`), cliquez sur **Connect**, et vous voilà dans le container depuis votre navigateur. C'est `docker exec -it`, et ça marche aussi depuis votre téléphone.
- **Inspect** (`i`) : le JSON complet de `docker inspect`, sous forme d'arbre repliable.
- **Attach** (le trombone) : se connecte au terminal du processus principal, comme `docker attach`, au lieu d'ouvrir un nouveau shell.

Cochez une ou plusieurs cases, et les boutons au-dessus de la liste (*Start*, *Stop*, *Kill*, *Restart*, *Pause*, *Resume*, *Remove*) s'appliquent à tous d'un coup. Un container *exited* ne garde que *Logs* et *Inspect* : il n'y a plus de processus à mesurer ni dans lequel ouvrir un shell.

Les pages **Images**, **Volumes** et **Networks** font la même chose pour leurs propres ressources. **Images** vaut le détour : chaque image qu'aucun container n'utilise porte un badge orange *Unused*, donc vous savez ce qu'il est sûr de supprimer avant de supprimer quoi que ce soit. Tapez quelques lettres dans la recherche (ici, mes propres images `cavo789/`), cochez les inutilisées, **Remove** ; ou utilisez **Prune** pour tout nettoyer d'un coup (`docker image prune`, depuis le navigateur). Le formulaire *Pull image* en haut, c'est `docker pull` sans terminal.

<BrowserWindow url="https://localhost:9443">
  ![La liste des images de Portainer filtrée sur cavo, trois images marquées Unused, avec le formulaire Pull image au-dessus](./images/images_list.webp)
</BrowserWindow>

### Stacks : déployer un compose.yaml depuis le navigateur {#stacks-deploy-a-composeyaml-from-the-browser}

La seule page pour laquelle lazydocker n'a pas d'équivalent, c'est **Stacks**. Cliquez sur **Add stack**, donnez-lui un nom, gardez l'option **Web editor**, et collez-y le `compose.yaml` exact de <Link to="/blog/ollama-installation">mon article sur l'installation d'Ollama</Link>. Cliquez sur **Deploy the stack** : Portainer l'exécute comme si vous aviez tapé `docker compose up --detach` vous-même, et à partir de là cette stack apparaît comme une unité à part entière, avec ses containers, ses logs et un onglet *Editor* pour modifier le YAML et redéployer.

<AlertBox variant="tip" title="Bien pour démarrer, pas comme source de vérité">
Déployer via un YAML collé est pratique pour monter quelque chose vite fait, mais les vrais fichiers `compose.yaml` restent sur le disque dans `~/tools/*`, versionnés comme je l'ai toujours fait. Traitez l'éditeur de Stacks de Portainer comme un lanceur et un inspecteur, pas comme l'endroit où ces fichiers vivent durablement.
</AlertBox>

## Docker Desktop, lazydocker, Portainer : qui fait quoi {#docker-desktop-lazydocker-portainer-who-does-what}

Sur Windows, Docker arrive généralement via <Link to="/blog/install-docker">Docker Desktop</Link>, et il doit rester installé et démarré : c'est lui qui fournit le moteur Docker lui-même, à l'intérieur de sa machine virtuelle WSL2. Portainer tourne *sur* ce moteur, il ne le remplace pas. Ce que vous pouvez oublier, c'est la **fenêtre** de Docker Desktop : tout ce pour quoi vous l'ouvriez au quotidien (la liste des containers, les logs, un redémarrage, un shell, la suppression des vieilles images) se trouve dans Portainer, dans un onglet de navigateur.

| Besoin | Docker Desktop | <Link to="/blog/lazydocker">lazydocker</Link> | Portainer |
| --- | --- | --- | --- |
| Fournit le moteur Docker | ✅ | ❌ | ❌ |
| Limites de la VM WSL2 (CPU, mémoire, disque) | ✅ | ❌ | ❌ |
| Containers, images, volumes, réseaux | ✅ | ✅ | ✅ |
| Logs, stats, shell dans un container | ✅ | ✅ | ✅ |
| Déployer un `compose.yaml` depuis l'interface | ❌ | ❌ | ✅ Stacks |
| Accessible depuis un autre appareil (téléphone, collègue) | ❌ | ❌ | ✅ |
| Plusieurs hosts Docker au même endroit | ❌ | ❌ | ✅ |
| Plusieurs utilisateurs, chacun avec un login | ❌ | ❌ | ✅ |

Au quotidien, la répartition ressemble donc à ceci :

- **Docker Desktop** : démarré avec Windows, puis laissé tranquille. Je n'ouvre sa fenêtre que pour changer une limite de ressources, ou pour <Link to="/blog/wsl-docker-vhdx-cleanup">récupérer l'espace disque que son cache de build engloutit</Link>.
- **lazydocker** : quand je suis déjà dans un terminal et que je veux un coup d'œil de deux secondes.
- **Portainer** : un onglet épinglé dans le navigateur, pour tout le reste. C'est celui que je donne à un collègue, que j'ouvre depuis mon téléphone, ou que j'utilise pour déployer une stack sans clavier.

<AlertBox variant="info" title="Pas de Docker Desktop du tout ? Portainer fonctionne pareil">
Docker Desktop n'est pas la seule façon de faire tourner Docker sur Windows : Docker Engine peut s'installer directement dans une distribution WSL2, ce qui est la réponse habituelle quand [les conditions de licence de Docker pour les grandes organisations](https://www.docker.com/pricing/) excluent Desktop. Dans ce cas, il n'y a plus aucune interface graphique Docker, et Portainer comble exactement ce vide, avec le même `compose.yaml` que ci-dessus.
</AlertBox>

## Sous le capot (passez votre chemin si vous voulez juste l'utiliser) {#under-the-hood-skip-this-if-you-just-want-to-use-it}

### Un mot sur l'exposition {#a-word-on-exposure}

L'écran de connexion de Portainer est une vraie authentification — contrairement à l'API nue d'Ollama, dont <Link to="/blog/anythingllm-chat-with-your-docs">j'ai déjà signalé</Link> qu'elle n'en a aucune. Cela dit, un `9443` accessible seulement depuis votre LAN, c'est une exposition très différente d'un `9443` accessible depuis Internet. Si vous voulez un jour surveiller vos containers depuis l'extérieur, placez-le derrière le même VPN maillé (Tailscale, WireGuard) plutôt que d'ouvrir le port sur votre routeur.

### Gérer une autre machine {#managing-another-machine}

La carte **Add Environments** de l'assistant de premier démarrage (également disponible sous *Environment-related > Environments* dans le menu de gauche) connecte Portainer à un *autre* host Docker : un serveur domestique, un NAS, un second PC. Votre propre machine y est déjà sous le nom `local` ; l'ajouter une seconde fois ne vous donnerait que deux tuiles pour le même Docker.

<BrowserWindow url="https://localhost:9443">
  ![L'Environment Wizard listant les types d'environnement : Docker Standalone, Docker Swarm, Podman, Kubernetes et ACI](./images/environment_types.webp)
</BrowserWindow>

Pour un host Docker classique, cochez **Docker Standalone** et cliquez sur **Start Wizard**. Descendez jusqu'au champ **Name** et donnez à la machine un nom que vous reconnaîtrez sur la page Home (`computer-christophe`, par exemple). La **Portainer API server URL** est l'adresse que l'agent installé sur cette machine utilisera pour rappeler votre Portainer.

Le bouton **Test connectivity** vous donne une commande `docker run` d'une ligne pour vérifier ça avant d'aller plus loin :

<BrowserWindow url="https://localhost:9443">
  ![La boîte de dialogue Test connectivity avec la commande docker run pour portainer/agent](./images/test_connectivity.webp)
</BrowserWindow>

<AlertBox variant="caution" title="localhost dans un container, c'est le container lui-même">
Exécutez cette commande telle quelle, avec `https://localhost:9443`, et elle échoue avec `connection refused` : à l'intérieur du container `portainer/agent`, `localhost` désigne le container, pas votre PC. Pour tester contre le Portainer qui tourne sur la même machine, pointez-la sur `host.docker.internal`, que `--add-host=host.docker.internal:host-gateway` fait correspondre à votre host :

<Terminal source="./files/terminal_connectivity_check.txt" wrap={true} />

Sur une vraie machine distante, utilisez plutôt l'IP LAN du PC qui fait tourner Portainer, à la fois dans cette commande et dans le champ **Portainer API server URL**.
</AlertBox>

## À retenir {#key-takeaways}

<StepsCard
  variant="remember"
  title="Portainer en bref"
  steps={[
    { content: "**Image officielle, aucun build** — `portainer/portainer-ce:lts` plus la socket Docker, et c'est toute l'installation" },
    { content: "**Créez le compte admin sans traîner** — la fenêtre de configuration initiale est courte ; si vous la ratez, un redémarrage suffit" },
    { content: "**Les Stacks déploient un compose.yaml depuis le navigateur** — pratique pour un lancement rapide, mais les fichiers sur disque restent la source de vérité" },
    { content: "**Get Started, pas Add Environments** — votre propre Docker est déjà connecté sous le nom `local` ; Add Environments sert pour d'autres machines" },
    { content: "**Docker Desktop reste, sa fenêtre non** — il fournit le moteur ; Portainer remplace l'interface que vous ouvriez tous les jours" },
    { content: "**Choisissez selon le public** — lazydocker pour vous dans un terminal, Portainer pour les autres, ou pour vous depuis un téléphone" },
    { content: "**Gardez-le sur le LAN ou derrière un VPN** — son login est une vraie authentification, mais ce n'est pas une raison pour l'exposer directement à Internet" }
  ]}
/>

## Conclusion {#conclusion}

Entre <Link to="/blog/lazydocker">lazydocker</Link> et Portainer, j'ai désormais la même visibilité sur Docker depuis deux pièces différentes — un panneau de terminal quand je suis seul, un onglet de navigateur quand je ne le suis pas. Ce qui manque encore, c'est un nom pour l'un comme pour l'autre : pour l'instant, les deux se cachent derrière un port brut sur une IP brute que je dois retenir ou rechercher. C'est le chaînon que le prochain article referme : <Link to="/blog/traefik">Traefik</Link> donne à chaque service son propre hostname, comme `https://portainer.localhost`.
