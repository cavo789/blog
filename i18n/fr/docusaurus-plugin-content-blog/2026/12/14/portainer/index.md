---
slug: portainer
title: "Portainer : un dashboard web pour Docker, à un fichier Compose d'ici"
authors: [christophe, claude]
image: /img/v2/portainer.webp
mainTag: docker
tags: [docker, self-hosted]
date: 2026-12-14
description: "Portainer est un dashboard web pour Docker : containers, images, volumes, réseaux et stacks, accessibles depuis n'importe quel appareil du réseau local. Cet article l'installe avec l'image officielle Community Edition et le compare à lazydocker, l'outil terminal de l'article précédent — mêmes informations, pièce différente."
language: fr
ai_assisted: true
---

![Portainer : un dashboard web pour Docker, à un fichier Compose d'ici](/img/v2/portainer.webp)

<!-- cspell:ignoreCase portainer -->

<TLDR>
[Portainer](https://www.portainer.io/) Community Edition est un dashboard web auto-hébergé pour Docker — containers, images, volumes, réseaux et stacks complètes déployées directement depuis un `compose.yaml` collé dans l'interface. Il tourne à partir d'une seule image officielle, ne demande aucun build, et reste accessible depuis n'importe quel navigateur du réseau local plutôt que depuis le seul terminal ouvert. Cet article l'installe et trace la frontière avec <Link to="/blog/lazydocker">lazydocker</Link> : les mêmes informations de fond, mais l'un vit dans un panneau de terminal et l'autre à une URL.
</TLDR>

<Link to="/blog/lazydocker">lazydocker</Link> a réglé le réflexe « laisse-moi juste tout regarder » — mais uniquement depuis un terminal déjà ouvert, sur la machine devant laquelle je suis assis. Deux situations qu'il ne couvre pas : montrer un container à un collègue sans le faire entrer en SSH sur ma machine et lui expliquer quel panneau est lequel, ou vérifier qu'un container est toujours en bonne santé depuis mon téléphone, dans le canapé, loin de tout terminal (un rôle que <Link to="/blog/docker_uptime_kuma">Uptime Kuma</Link> joue aussi, mais seulement pour les services que vous enregistrez, pas pour tout l'host Docker). Dans les deux cas, il faut une URL, pas un raccourci clavier.

<!-- truncate -->

## Ce que Portainer voit {#seeing-what-portainer-sees}

La page **Containers** dans le navigateur est un rendu exactement des mêmes données que celles renvoyées par l'API de Portainer — voici cette API, interrogée directement, juste après avoir pointé Portainer sur le socket Docker local :

<Terminal source="./files/terminal_containers.txt" typewriter />

Les vrais containers de cette machine — `ollama`, `open-webui`, Portainer lui-même — tous découverts automatiquement, sans autre configuration que le montage du socket.

<AlertBox variant="note" title="Sortie de l'API ici, pas une capture d'écran du navigateur">
Ce sont les mêmes données que la page Containers affiche dans le navigateur — récupérées via l'API REST de Portainer plutôt que par une capture d'écran (`-k` parce que le certificat est auto-signé, `$JWT` étant le token renvoyé par `POST /api/auth` avec vos identifiants admin). Connectez-vous à la vraie interface web sur `https://localhost:9443` et le tableau Containers affiche exactement cette liste, avec les icônes de statut et un clic vers les logs en direct.
</AlertBox>

## Ce qu'est réellement Portainer {#what-portainer-actually-is}

Portainer CE appartient à la même catégorie d'outils que lazydocker — un dashboard sur les containers, images, volumes et réseaux, avec logs et stats en direct — mais construit comme une application web au lieu d'une interface terminal. Il détecte automatiquement l'environnement Docker « local » via le même socket que lazydocker, et ajoute une chose que lazydocker ne tente pas : les **Stacks**, une page où vous collez un `compose.yaml` et où Portainer le déploie pour vous, sans `docker compose up` au clavier.

## L'installation {#setting-it-up}

Pas de `Dockerfile` sur mesure cette fois — Portainer fournit une image officielle prête à l'emploi, donc un `compose.yaml` suffit.

Donnez-lui un emplacement permanent, `~/tools/portainer/` :

<ProjectSetup folderName="~/tools/portainer">
  <Guideline>
    Lancez `docker compose up --detach`, récupérez le token d'installation avec `docker logs portainer 2>&1 | grep setup_token`, puis rendez-vous sur https://localhost:9443 et créez le compte admin dans les quelques minutes qui suivent.
  </Guideline>
  <Snippet filename="compose.yaml" source="./files/compose.yaml" defaultOpen={true} />
</ProjectSetup>

<AlertBox variant="highlyImportant" title="Même principe de partage du socket, aucune image à builder">
`/var/run/docker.sock` est monté ici pour la raison exacte expliquée dans <Link to="/blog/docker-out-of-docker-dood">mon article sur Docker-out-of-Docker</Link> — Portainer doit atteindre le démon Docker de l'host pour afficher ou gérer quoi que ce soit. La différence avec cet article (et avec le `Dockerfile` de <Link to="/blog/lazydocker">lazydocker</Link>), c'est qu'il n'y a aucune image à builder ici ; l'image officielle `portainer-ce` embarque déjà tout ce qu'il lui faut.
</AlertBox>

Ensuite, démarrez-le depuis ce dossier : `docker compose up --detach`.

## Premier démarrage {#first-run}

Rendez-vous sur `https://localhost:9443`. Depuis un autre appareil du réseau (votre téléphone, le portable d'un collègue), remplacez `localhost` par l'adresse IP de la machine qui fait tourner Docker ; <Link to="/blog/accessing-ollama-across-your-local-network">mon article sur Ollama à travers le réseau</Link> explique comment la trouver. Le navigateur va râler à propos d'un certificat auto-signé ; c'est normal, Portainer génère le sien au premier démarrage. Acceptez l'avertissement et continuez.

L'écran d'installation demande trois choses : un nom d'utilisateur admin, son mot de passe, et un **setup token**. Ce token prouve que c'est bien vous qui avez démarré le container, et Portainer l'affiche dans ses propres logs au premier démarrage :

<Terminal source="./files/terminal_setup_token.txt" wrap={true} typewriter />

Collez la valeur qui suit `setup_token=` dans l'écran d'installation.

<AlertBox variant="caution" title="Définissez vite le mot de passe admin">
Portainer vous laisse une courte fenêtre (quelques minutes) pour créer le compte admin initial, token compris, avant de verrouiller cet endpoint pour des raisons de sécurité. Si vous êtes distrait et la ratez, la solution est un redémarrage du container (`docker compose restart`), pas une réinstallation — mais c'est une contrariété évitable.
</AlertBox>

Une fois connecté, Portainer est déjà relié à l'environnement « local » — le socket Docker que vous venez de monter. L'*Environment Wizard* vous demande juste de le confirmer : cliquez sur **Get Started**, pas sur *Add Environments* (cette carte sert à d'*autres* machines, voir [Gérer une autre machine](#managing-another-machine) plus bas).

<BrowserWindow url="https://localhost:9443">
  ![L'Environment Wizard de Portainer juste après la première connexion, avec les cartes Get Started et Add Environments](./images/environment_wizard.webp)
</BrowserWindow>

## Visite guidée : containers, stacks et un vrai déploiement {#a-tour-containers-stacks-and-a-real-deploy}

### Home : vos environnements {#home-your-environments}

**Get Started** amène sur la page **Home**, qui liste un seul environnement, `local` : il est *Up*, joint via `unix:///var/run/docker.sock`, et sa ligne résume déjà la machine : containers actifs/total (`7 / 14` ici), version de Docker, cœurs CPU et mémoire.

<BrowserWindow url="https://localhost:9443">
  ![La page Home de Portainer listant l'environnement local, Up, avec 7 containers sur 14 en cours d'exécution, 16 cœurs et 50,5 Go de mémoire](./images/home_local_environment.webp)
</BrowserWindow>

Cliquez dessus : le menu de gauche gagne un bloc `local` avec tout ce que Portainer peut faire sur cet host Docker : **Dashboard**, **Templates**, **Stacks**, **Containers**, **Images**, **Networks**, **Volumes**, **Events** et **Host**.

### Containers : logs, stats et un shell {#containers-logs-stats-and-a-shell}

La liste **Containers** reproduit le panneau containers de lazydocker : nom, état (*running*, *healthy*, *exited - code 255*…), la stack à laquelle il appartient, son image. Chaque ligne porte de petites icônes *Quick Actions* :

<BrowserWindow url="https://localhost:9443">
  ![La liste des containers de Portainer avec l'état de chacun, les icônes Quick Actions, la stack et l'image](./images/containers_list.webp)
</BrowserWindow>

- **Logs** : la sortie du container, en direct, avec un champ de recherche et un bouton *Auto-refresh*. C'est `docker logs --follow`, sans terminal.
- **Stats** : graphiques CPU, mémoire et réseau, rafraîchis toutes les quelques secondes. Pratique pour voir quel modèle Ollama est en train de charger.
- **Console** (`>_`) : choisissez un shell (`/bin/bash` ou `/bin/sh`), cliquez sur **Connect**, et vous êtes dans le container depuis votre navigateur. C'est `docker exec -it`, et ça marche aussi depuis votre téléphone.
- **Inspect** (`i`) : le JSON complet de `docker inspect`, sous forme d'arbre repliable.
- **Attach** (le trombone) : se connecte au terminal du processus principal, comme `docker attach`, plutôt que d'ouvrir un nouveau shell.

Cochez une ou plusieurs cases, et les boutons au-dessus de la liste (*Start*, *Stop*, *Kill*, *Restart*, *Pause*, *Resume*, *Remove*) s'appliquent à toutes d'un coup. Un container *exited* ne garde que *Logs* et *Inspect* : il n'y a plus de processus à mesurer ni dans lequel ouvrir un shell.

Les pages **Images**, **Volumes** et **Networks** font la même chose pour leurs propres ressources. **Images** mérite un détour : chaque image qu'aucun container n'utilise porte un badge orange *Unused*, donc vous savez ce qui peut être supprimé sans risque avant de supprimer quoi que ce soit. Tapez quelques lettres dans le champ de recherche (ici, mes propres images `cavo789/`), cochez les inutilisées, **Remove** ; ou utilisez **Prune** pour tout nettoyer d'un coup (`docker image prune`, depuis le navigateur). Le formulaire *Pull image* en haut, c'est `docker pull` sans terminal.

<BrowserWindow url="https://localhost:9443">
  ![La liste des images de Portainer filtrée sur cavo, trois images marquées Unused, avec le formulaire Pull image au-dessus](./images/images_list.webp)
</BrowserWindow>

### Stacks : déployer un compose.yaml depuis le navigateur {#stacks-deploy-a-composeyaml-from-the-browser}

La seule page pour laquelle lazydocker n'a pas d'équivalent, c'est **Stacks**. Cliquez sur **Add stack**, donnez-lui un nom, gardez l'option **Web editor**, et collez le `compose.yaml` exact de <Link to="/blog/ollama-installation">mon article sur l'installation d'Ollama</Link>. Cliquez sur **Deploy the stack** : Portainer l'exécute comme si vous aviez tapé `docker compose up --detach` vous-même, et à partir de là cette stack apparaît comme une unité unique, avec ses propres containers, ses logs et un onglet *Editor* pour modifier le YAML et redéployer.

<AlertBox variant="tip" title="Bien pour démarrer, pas comme source de vérité">
Déployer via du YAML collé est pratique pour lancer quelque chose vite, mais les vrais fichiers `compose.yaml` vivent toujours dans `~/tools/*` sur le disque, suivis comme je les ai toujours suivis. Voyez l'éditeur de Stacks de Portainer comme un lanceur et un inspecteur, pas comme l'endroit où ces fichiers résident durablement.
</AlertBox>

## Docker Desktop, lazydocker, Portainer : qui fait quoi {#docker-desktop-lazydocker-portainer-who-does-what}

Sous Windows, Docker arrive généralement via <Link to="/blog/install-docker">Docker Desktop</Link>, et il doit rester installé et démarré : c'est lui qui fournit le moteur Docker lui-même, dans sa machine virtuelle WSL2. Portainer tourne *sur* ce moteur, il ne le remplace pas. Ce que vous pouvez oublier, c'est la **fenêtre** de Docker Desktop : tout ce pour quoi vous l'ouvriez au quotidien (la liste des containers, les logs, un redémarrage, un shell, la suppression de vieilles images) se trouve dans Portainer, dans un onglet de navigateur.

| Besoin | Docker Desktop | <Link to="/blog/lazydocker">lazydocker</Link> | Portainer |
| --- | --- | --- | --- |
| Fournit le moteur Docker | ✅ | ❌ | ❌ |
| Limites de la VM WSL2 (CPU, mémoire, disque) | ✅ | ❌ | ❌ |
| Containers, images, volumes, réseaux | ✅ | ✅ | ✅ |
| Logs, stats, shell dans un container | ✅ | ✅ | ✅ |
| Déployer un `compose.yaml` depuis l'interface | ❌ | ❌ | ✅ Stacks |
| Accessible depuis un autre appareil (téléphone, collègue) | ❌ | ❌ | ✅ |
| Plusieurs hosts Docker au même endroit | ❌ | ❌ | ✅ |
| Plusieurs utilisateurs, chacun avec son login | ❌ | ❌ | ✅ |

Donc sur une journée normale, la répartition ressemble à ceci :

- **Docker Desktop** : démarré avec Windows, puis laissé tranquille. Je n'ouvre sa fenêtre que pour changer une limite de ressources, ou pour <Link to="/blog/wsl-docker-vhdx-cleanup">récupérer l'espace disque que son cache de build dévore</Link>.
- **lazydocker** : quand je suis déjà dans un terminal et que je veux un coup d'œil de deux secondes.
- **Portainer** : un onglet de navigateur épinglé, pour tout le reste. C'est celui que je donne à un collègue, que j'ouvre depuis mon téléphone, ou que j'utilise pour déployer une stack sans clavier.

<AlertBox variant="info" title="Pas de Docker Desktop du tout ? Portainer fonctionne pareil">
Docker Desktop n'est pas la seule façon de faire tourner Docker sous Windows : Docker Engine peut s'installer directement dans une distribution WSL2, ce qui est la réponse habituelle quand [les conditions de licence de Docker pour les grandes organisations](https://www.docker.com/pricing/) excluent Desktop. Dans ce cas il n'y a aucune interface graphique Docker, et Portainer comble exactement ce vide, avec le même `compose.yaml` que ci-dessus.
</AlertBox>

## Sous le capot (sautez ceci si vous voulez juste l'utiliser) {#under-the-hood-skip-this-if-you-just-want-to-use-it}

### Un mot sur l'exposition {#a-word-on-exposure}

L'écran de connexion de Portainer est une vraie authentification — contrairement à l'API nue d'Ollama, dont <Link to="/blog/anythingllm-chat-with-your-docs">j'ai déjà signalé</Link> qu'elle n'en a aucune. Cela dit, un `9443` accessible uniquement depuis votre réseau local, c'est une exposition très différente d'un `9443` accessible depuis Internet. Si vous voulez un jour surveiller vos containers depuis l'extérieur, placez-le derrière le même VPN maillé (Tailscale, WireGuard) plutôt que de rediriger le port sur votre routeur.

### Gérer une autre machine {#managing-another-machine}

La carte **Add Environments** de l'assistant de premier démarrage (également sous *Environment-related > Environments* dans le menu de gauche) connecte Portainer à un *autre* host Docker : un serveur domestique, un NAS, un second PC. Votre propre machine y est déjà en tant que `local` ; l'ajouter une seconde fois ne vous donne que deux tuiles pour le même Docker.

<BrowserWindow url="https://localhost:9443">
  ![L'Environment Wizard listant les types d'environnements : Docker Standalone, Docker Swarm, Podman, Kubernetes et ACI](./images/environment_types.webp)
</BrowserWindow>

Pour un host Docker classique, cochez **Docker Standalone** et cliquez sur **Start Wizard**. Descendez jusqu'au champ **Name** et donnez à la machine un nom que vous reconnaîtrez sur la page Home (`computer-christophe`, par exemple). Le champ **Portainer API server URL** est l'adresse que l'agent installé sur cette machine utilisera pour rappeler votre Portainer.

Le bouton **Test connectivity** vous donne un `docker run` d'une ligne pour vérifier cela avant d'aller plus loin :

<BrowserWindow url="https://localhost:9443">
  ![La boîte de dialogue Test connectivity avec la commande docker run pour portainer/agent](./images/test_connectivity.webp)
</BrowserWindow>

<AlertBox variant="caution" title="localhost dans un container, c'est le container lui-même">
Lancez cette commande telle quelle, avec `https://localhost:9443`, et elle échoue avec `connection refused` : à l'intérieur du container `portainer/agent`, `localhost` désigne le container, pas votre PC. Pour tester contre le Portainer qui tourne sur la même machine, pointez vers `host.docker.internal`, que `--add-host=host.docker.internal:host-gateway` fait correspondre à votre host :

<Terminal source="./files/terminal_connectivity_check.txt" wrap={true} />

Sur une vraie machine distante, utilisez plutôt l'IP locale du PC qui fait tourner Portainer, à la fois dans cette commande et dans le champ **Portainer API server URL**.
</AlertBox>

## À retenir {#key-takeaways}

<StepsCard
  variant="remember"
  title="Portainer en bref"
  steps={[
    { content: "**Image officielle, aucun build** — `portainer/portainer-ce:lts` plus le socket Docker, et c'est toute l'installation" },
    { content: "**Créez le compte admin sans traîner** — la fenêtre d'installation initiale est courte ; si vous la ratez, un simple redémarrage suffit" },
    { content: "**Les Stacks déploient un compose.yaml depuis le navigateur** — pratique pour un lancement rapide, mais les fichiers sur disque restent la source de vérité" },
    { content: "**Get Started, pas Add Environments** — votre Docker est déjà connecté en tant que `local` ; Add Environments sert aux autres machines" },
    { content: "**Docker Desktop reste, sa fenêtre non** — il fournit le moteur ; Portainer remplace l'interface que vous ouvriez chaque jour" },
    { content: "**Choisissez selon le public** — lazydocker pour vous dans un terminal, Portainer pour les autres, ou pour vous depuis un téléphone" },
    { content: "**Gardez-le en LAN ou derrière un VPN** — son login est une vraie authentification, mais ce n'est pas une raison pour l'exposer directement sur Internet" }
  ]}
/>

## Conclusion {#conclusion}

Entre <Link to="/blog/lazydocker">lazydocker</Link> et Portainer, j'ai maintenant la même visibilité sur Docker depuis deux pièces différentes — un panneau de terminal quand je suis seul, un onglet de navigateur quand je ne le suis pas. Ce qui manque encore, c'est un nom pour l'un comme pour l'autre : pour l'instant, les deux se cachent derrière un port brut sur une IP brute que je dois retenir ou rechercher. C'est ce que le prochain article vient régler.
