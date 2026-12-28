---
slug: traefik
title: "Traefik, enfin compris : un nom par service Docker au lieu d'un port"
authors: [christophe, claude]
image: /img/v2/traefik.webp
mainTag: docker
tags: [docker, self-hosted, security]
date: 2026-12-17
description: "Traefik est un reverse proxy qui surveille la socket Docker et route par nom d'hôte plutôt que par port, en réagissant aux labels des containers, sans fichier de config à recharger. Cet article le réduit aux quatre concepts qui comptent vraiment — entrypoints, providers, routers, services — puis le place devant Portainer et Open WebUI sur un vrai réseau domestique."
language: fr
ai_assisted: true
updates:
  - date: 2026-12-28
    note: "Plain HTTP now redirects to HTTPS, the password hash is generated with Docker, and a new table maps each symptom (404, 504, 401) to its cause."
---

![Traefik, enfin compris : un nom par service Docker au lieu d'un port](/img/v2/traefik.webp)

<!-- cspell:ignoreCase serverstransport traefik htpasswd mkcert websecure entrypoints middlewares serversTransport loadbalancer arpa openwebui -->

<TLDR>
Traefik est un reverse proxy qui surveille la socket Docker exactement comme le font lazydocker et Portainer, mais au lieu de vous montrer les containers, il y route les requêtes HTTP — par nom d'hôte, pas par port — en réagissant en direct aux labels de chaque container, sans rien à recharger. Cet article saute l'étape « voici un fichier YAML, copiez-le » et construit le modèle mental en quatre concepts qui explique vraiment *pourquoi* ces labels fonctionnent, puis l'applique à deux services réels qui tournent déjà sur ma machine : <Link to="/blog/portainer">Portainer</Link> et Open WebUI issu de <Link to="/blog/ollama-installation">mon article sur Ollama</Link>.
</TLDR>

Au cours de l'année écoulée, j'ai essayé de comprendre Traefik deux ou trois fois, chaque fois en lisant un tutoriel, et chaque fois j'ai fermé l'onglet avec un exemple que je savais copier mais pas expliquer. Ce qui m'a finalement poussé à m'y mettre pour de bon, c'est le fichier hosts de Windows : je travaille sous WSL, et chaque nouveau service signifiait une ligne de plus dans `C:\Windows\System32\drivers\etc\hosts`, un fichier que vous ne pouvez même pas enregistrer sans être administrateur local du PC. Cet article est celui que j'aurais aimé lire la première fois : pas une recette de plus à copier, mais le petit ensemble d'idées qui rend toutes les recettes compréhensibles ensuite.

<!-- truncate -->

## Le routage en action {#seeing-it-route}

Un container avec trois labels (`traefik.enable=true`, une règle `Host()` et `tls=true`) et rien d'autre — pas de fichier de config, pas de redémarrage — et Traefik y route déjà par nom :

<Terminal source="./files/terminal_routing_proof.txt" typewriter />

La requête est partie en HTTP simple, a été redirigée vers HTTPS (`X-Forwarded-Proto: https`), et est revenue avec des en-têtes `X-Forwarded-Host`/`X-Forwarded-Server` prouvant qu'elle a bien été proxyfiée et non servie directement — et la liste des routers issue de l'API de Traefik montre un router par container, chacun découvert à partir des labels de ce container, rien de configuré à la main.

<AlertBox variant="note" title="Sortie de l'API affichée ici, pas une capture du navigateur">
Il s'agit d'un `curl` sur l'API de Traefik plutôt que d'une capture du dashboard — le dashboard sur `https://traefik.localhost` (vu plus bas) affiche le même router, le même service et la même règle, rendus sous forme de tableau au lieu de JSON.
</AlertBox>

## Le problème qu'il résout vraiment {#the-problem-it-actually-solves}

En ce moment, sur ma machine, chaque service Docker que je lance vit sur sa propre combinaison IP:port : l'API d'Ollama sur `11434`, Open WebUI sur `4000`, <Link to="/blog/portainer">Portainer</Link> sur `9443`, ce serveur de dev Docusaurus sur `3000`. Chacun est une information à retenir, à retrouver ou à mettre en favori. Ajoutez un nouveau service, et c'est un port de plus en concurrence pour un numéro que je n'ai pas encore utilisé.

Le travail de Traefik, c'est de se placer devant tous ces services, d'être la *seule* chose à écouter sur les ports web standards (`80`/`443`), et de décider où va réellement chaque requête entrante selon le nom d'hôte demandé par le navigateur — `portainer.localhost` part d'un côté, `ollama.localhost` de l'autre, le tout par la même porte.

<AlertBox variant="tip" title="*.localhost : pas de fichier hosts, pas de droits admin">
Tout nom se terminant par `.localhost` pointe déjà vers votre propre machine (`127.0.0.1`) — le nom est réservé exactement pour ça (RFC 6761), et Chrome, Edge et Firefox le résolvent eux-mêmes, sans interroger le DNS et sans lire le fichier hosts. Donc `portainer.localhost`, `ollama.localhost` ou `n-importe-quoi.localhost` fonctionnent dès que Traefik les route : **il n'y a rien à ajouter dans `C:\Windows\System32\drivers\etc\hosts`**, et donc aucun droit d'administrateur local nécessaire. Sous WSL2, les ports que Docker publie sur `80`/`443` sont transférés vers le `localhost` de Windows, et le navigateur Windows les atteint donc directement.
</AlertBox>

## Quatre concepts, pas un fichier de config {#four-concepts-not-a-config-file}

Chaque tutoriel Traefik vous jette un paquet de labels à la figure avant d'expliquer ce qu'ils veulent dire. Voici le sens d'abord.

<StepsCard
  variant="steps"
  title="Les quatre idées derrière chaque label Traefik"
  steps={[
    { content: "**Entrypoints** — les ports sur lesquels Traefik lui-même écoute. Deux, presque toujours : `web` (`:80`) et `websecure` (`:443`)." },
    { content: "**Providers** — l'endroit d'où Traefik tire ses règles de routage. Le provider Docker surveille la socket Docker et réagit directement aux labels des containers — aucun fichier à éditer, aucun rechargement à déclencher." },
    { content: "**Routers** — une règle (`Host(...)`, `PathPrefix(...)`) qui décide *quelles* requêtes entrantes correspondent à cette entrée." },
    { content: "**Services** — le backend réel : quel container, quel port, vers lequel on transmet une fois qu'un router correspond." }
  ]}
/>

<AlertBox variant="coreConcept" title="Le vrai déclic">
Un label sur un container n'est pas de la configuration *pour* Traefik — il *est* une définition router + service. Vous n'éditez pas Traefik quand vous ajoutez un label ; vous dites au provider Docker « voici une chose de plus à remarquer ». C'est toute l'astuce derrière le « pas besoin de redémarrer ».
</AlertBox>

## Mettre Traefik en place {#setting-traefik-up}

D'abord, un réseau Docker partagé — c'est ce qui permet à Traefik d'atteindre des containers définis dans *d'autres* projets compose (celui de Portainer, celui d'Open WebUI) sans devoir tout réunir dans un fichier géant :

<Terminal source="./files/terminal_network.txt" />

Ensuite Traefik lui-même, dans son propre dossier, `~/tools/traefik/` :

<ProjectSetup folderName="~/tools/traefik">
  <EmptyFolder name="certs" />
  <Guideline>
    Avant de démarrer Traefik, placez votre propre hash de mot de passe dans compose.yaml et générez le certificat dans certs/ (les deux sections suivantes), puis lancez `docker compose up --detach`.
  </Guideline>
  <Snippet filename="compose.yaml" source="./files/compose.yaml" defaultOpen={true} />
  <Snippet filename="dynamic/tls.yaml" source="./files/dynamic/tls.yaml" />
</ProjectSetup>

<AlertBox variant="highlyImportant" title="La socket Docker est puissante, même montée en :ro">
`/var/run/docker.sock` est monté pour la même raison de Docker-out-of-Docker que dans <Link to="/blog/docker-out-of-docker-dood">mon article sur DooD</Link> et dans tous les autres outils de cette mini-série. N'interprétez pas trop le suffixe `:ro` : il protège le *fichier* socket, pas l'API Docker derrière. Traefik ne fait que *lire* les labels des containers, mais un processus qui prendrait le contrôle de son container pourrait encore démarrer, arrêter ou supprimer n'importe quoi via cette socket. C'est acceptable sur votre propre machine ; avant d'exposer Traefik à Internet, placez un proxy de socket filtrant entre les deux.
</AlertBox>

<AlertBox variant="note" title="exposedbydefault=false, ça compte">
Sans ce flag, Traefik créerait automatiquement un router pour *chaque* container tournant sur votre machine, qu'il porte un label ou non. Le mettre à `false` inverse la logique : rien n'est routé tant que le container ne s'y inscrit pas explicitement avec `traefik.enable=true`. Petit flag, grosse différence sur ce dont « le déclic » précédent vous protège réellement.
</AlertBox>

Deux autres flags de ce fichier vous évitent chacun une erreur déroutante :

- **`providers.docker.network=proxy`** — un container peut appartenir à plusieurs réseaux, et Open WebUI le fera : celui de son propre projet, plus `proxy`. Sans ce flag, Traefik choisit une de ses adresses au hasard, et rechoisit à chaque démarrage ou arrêt d'un container. Quand il tombe sur un réseau dont il ne fait pas partie, le navigateur attend 30 secondes, puis reçoit un `504 Gateway Timeout`.
- **`entrypoints.web.http.redirections`** — envoie tout ce qui arrive sur le port `80` vers `443`. Taper `portainer.localhost` sans `https://` fonctionne alors, au lieu de finir sur un 404, car chaque router de cet article ne répond qu'en HTTPS.

### Le dashboard, derrière une vraie authentification {#the-dashboard-behind-real-auth}

Les arguments ci-dessus activent `--api.dashboard=true`, mais remarquez qu'il n'y a nulle part de `--api.insecure=true` — ce flag expose le dashboard sans aucune authentification, ce qui va pour un test de cinq minutes et constitue une mauvaise idée pour tout ce qui reste en fonctionnement. À la place, le dashboard reçoit son propre router, pointant vers le service interne `api@internal` de Traefik, avec un middleware basic-auth attaché, comme n'importe quel autre service proxyfié.

Générez le hash du mot de passe avec `htpasswd`. Il est fourni avec l'image officielle d'Apache, il n'y a donc rien à installer :

<Terminal source="./files/terminal_htpasswd.txt" wrap={true} />

<AlertBox variant="caution" title="Échappez chaque signe dollar">
Les fichiers Compose traitent `$` comme le début d'une substitution de variable. Collez le hash directement depuis `htpasswd` dans `compose.yaml` et chaque `$` doit devenir `$$`, sinon Compose massacre silencieusement le hash en quelque chose qui ne correspondra jamais à votre mot de passe. Le placeholder du snippet ci-dessus montre déjà la forme doublée — remplacez-le par votre propre hash, doublé de la même façon.
</AlertBox>

### Un certificat reconnu localement {#a-locally-trusted-certificate}

Les navigateurs ne font pas confiance aux certificats auto-signés, et Traefik en génère un pour lui-même par défaut — correct pour tester, avertissement ignorable mais agaçant à l'usage quotidien. [mkcert](https://github.com/FiloSottile/mkcert) règle ça à peu de frais : il crée une autorité de certification locale, l'ajoute une fois au magasin de confiance de votre système, et émet des certificats que votre navigateur accepte sans broncher.

<Terminal source="./files/terminal_mkcert.txt" wrap={true} />

Chaque nom d'hôte est listé nommément : les navigateurs refusent un wildcard posé directement sur un nom réservé comme `*.localhost`. Router un nouveau service plus tard revient à ajouter son nom à cette liste et à relancer la commande.

<AlertBox variant="important" title="Sous WSL2, Windows doit aussi faire confiance au certificat">
`mkcert -install` lancé dans WSL n'enregistre l'autorité que du côté Linux, alors que votre navigateur tourne sous Windows. Importez-y la CA racine une fois : <Link to="/blog/docker-localhost-ssl#bonus---install-the-mkcert-root-ca-in-your-browser">mon article sur le SSL en localhost</Link> donne la commande.
</AlertBox>

C'est exactement à ça que sert le bloc `providers.file` dans les arguments de la commande — un *second* provider, qui tourne à côté de celui de Docker, pour la configuration qui n'est liée aux labels d'aucun container particulier. Le certificat en est le premier élément : le fichier `dynamic/tls.yaml` créé plus haut indique à Traefik où le trouver.

Démarrez Traefik : `docker compose up --detach`.

## Router un vrai service : Open WebUI {#routing-a-real-service-open-webui}

De retour dans `~/tools/ollama` — le dossier de <Link to="/blog/ollama-installation">mon article sur Ollama</Link> — le service `open-webui` a besoin de deux ajouts : rejoindre le réseau `proxy`, et porter les labels qui décrivent son router et son service. (Une fois qu'il répond sur un nom d'hôte propre, <Link to="/blog/open-webui-advanced">la visite avancée d'Open WebUI</Link> est la suite logique.)

<Snippet filename="compose_webui.yaml (excerpt)" source="./files/labels-openwebui.yaml" />

`docker compose up --detach` à nouveau dans ce dossier, et `https://ollama.localhost` atteint maintenant Open WebUI — pas de numéro de port, pas de fichier hosts, pas d'avertissement de sécurité, en TLS.

## Un cas plus coriace : Portainer {#routing-a-trickier-one-portainer}

Open WebUI était le cas facile : Traefik termine le TLS et parle au backend en HTTP simple sur le port `8080` en interne. <Link to="/blog/portainer">Portainer</Link> ajoute une difficulté — le port que nous utilisions, `9443`, parle HTTPS, avec le certificat auto-signé de Portainer. (Portainer écoute aussi en HTTP simple sur `9000` à l'intérieur de son container, mais beaucoup de backends ne vous laissent pas ce choix, alors faisons-le de la façon qui marche partout.)

Dans `~/tools/portainer/compose.yaml`, le fichier de cet article, ajoutez ceci au service `portainer` :

<Snippet filename="compose.yaml (excerpt)" source="./files/labels-portainer.yaml" />

Le label ne fait que *référencer* un servers transport ; il ne peut pas en déclarer un. Traefik v3 n'accepte cette déclaration que depuis le provider fichier, donc elle va à côté de `tls.yaml`, dans `~/tools/traefik/dynamic/` — une version uniquement à base de labels échoue avec `servers transport not found` et le router reste désactivé :

<Snippet filename="dynamic/transports.yaml" source="./files/dynamic/transports.yaml" />

<AlertBox variant="important" title="Pourquoi loadbalancer.server.scheme et serversTransport apparaissent ici">
C'est le concept **Services** vu plus haut, avec juste un réglage de plus : indiquer à Traefik que le backend lui-même est en HTTPS (`scheme=https`), et que son certificat ne sera validé par aucune autorité publique, donc sauter cette vérification pour *ce backend précis* (`serversTransport` + `insecureSkipVerify`). Ce n'est pas une idée nouvelle — c'est la même définition de service « quel container, quel port », étendue pour dire « et au passage, parle-lui en HTTPS, et ne t'inquiète pas de son certificat ».
</AlertBox>

Même schéma : `docker compose up --detach` dans `~/tools/portainer`, et `https://portainer.localhost` remplace le `https://<host>:9443` brut que vous tapiez (ou mettiez en favori) depuis l'article précédent.

## Atteindre les services depuis un autre appareil {#reaching-the-services-from-another-device}

`.localhost` a une limite : il désigne toujours *cette* machine — la question « une machine contre tout le réseau » à laquelle <Link to="/blog/accessing-ollama-across-your-local-network">mon article sur Ollama en réseau</Link> répond pour Ollama. Votre téléphone, ou le portable d'un collègue, qui demande `portainer.localhost` tombe sur lui-même, pas sur votre PC. Pour ça, les services ont besoin d'un nom que les autres appareils peuvent résoudre, et c'est à ça que sert `home.arpa`.

`home.arpa` est un domaine réservé aux réseaux domestiques et de petites entreprises (RFC 8375) : il n'existera jamais sur l'Internet public, donc un nom comme `portainer.home.arpa` ne peut pas entrer en collision avec un vrai site web. Contrairement à `.localhost`, rien ne le résout tout seul : chaque appareil doit donc apprendre où il pointe — via un serveur DNS local comme Pi-hole (une fois, pour tout le réseau), ou via le fichier hosts de chaque appareil (ce qui ramène le problème des droits admin).

Côté Traefik, le changement se résume à une règle de plus par router — ``Host(`portainer.localhost`) || Host(`portainer.home.arpa`)`` — plus le nouveau nom dans la commande `mkcert`. Ce sera un article à part.

## Sous le capot (passez votre chemin si vous voulez juste l'utiliser) {#under-the-hood-skip-this-if-you-just-want-to-use-it}

### Le dashboard comme outil de débogage {#the-dashboard-as-the-debugging-tool}

Rendez-vous sur `https://traefik.localhost` (invite basic-auth, puis le dashboard) pour voir exactement ce que Traefik a découvert : chaque router, la règle à laquelle il correspond, le service vers lequel il pointe, et si ce service se déclare actuellement en bonne santé. Quand une faute de frappe dans un label fait qu'une route ne fonctionne pas silencieusement, c'est sur cette page — pas dans les devinettes, pas dans une relecture du YAML — que se trouve la réponse.

### Quand une route ne répond pas {#when-a-route-doesnt-answer}

Le code de statut vous indique déjà où chercher :

| Ce que vous voyez | Cause probable | Correctif |
| --- | --- | --- |
| `404` juste après le démarrage d'un container, puis ça marche | L'image a un health check (c'est le cas d'Open WebUI) et Traefik ignore un container tant qu'il n'est pas *healthy* | Attendez ; `docker ps` affiche `(health: starting)` |
| `404`, et le router est absent du dashboard | Pas de `traefik.enable=true` sur le container | Ajoutez le label, puis `docker compose up --detach` |
| `404`, et le router est *disabled* dans le dashboard | Il référence un middleware ou un servers transport qui n'existe pas, souvent une faute de frappe | La page du router nomme celui qui manque |
| `504` après 30 secondes | Traefik utilise l'adresse du container sur un réseau qu'il ne peut pas atteindre | Mettez le container sur `proxy`, et gardez `providers.docker.network=proxy` |
| `401` avec le bon mot de passe | Un `$` resté simple dans le hash | Doublez chaque `$` dans `compose.yaml` |
| Un changement dans `dynamic/` n'a aucun effet | Un seul fichier YAML invalide bloque le rechargement de tout le dossier | `docker logs traefik` nomme le fichier et la ligne |

### Trois outils, une socket {#three-tools-one-socket}

<AlertBox variant="info" title="lazydocker, Portainer, Traefik — même socket, trois métiers">
Les trois outils de cette mini-série lisent la même socket Docker, et aucun ne remplace l'autre. <Link to="/blog/lazydocker">lazydocker</Link> répond à « que se passe-t-il en ce moment, depuis mon terminal ». <Link to="/blog/portainer">Portainer</Link> répond à la même question depuis un navigateur, pour tout le monde. Traefik ne répond pas du tout à cette question — il répond à « comment une requête trouve-t-elle le bon container », pour que les deux autres (et tout le reste) obtiennent un nom d'hôte propre au lieu d'un port de plus à retenir.
</AlertBox>

## À retenir {#key-takeaways}

<StepsCard
  variant="remember"
  title="Traefik, aide-mémoire"
  steps={[
    { content: "**Un label est une définition router + service**, pas de la configuration pour un fichier de config séparé — c'est ce qui rend le routage par labels sans rechargement" },
    { content: "**`exposedbydefault=false`** — rien n'est routé tant qu'un container ne s'y inscrit pas explicitement avec `traefik.enable=true`" },
    { content: "**Deux entrypoints couvrent presque tout** — `web` (:80) et `websecure` (:443) ; tout le reste est une règle de router qui choisit entre des backends" },
    { content: "**Deux providers peuvent tourner ensemble** — Docker pour les routes pilotées par les containers, fichier pour la seule partie statique (le certificat TLS) qui n'est liée à aucun container" },
    { content: "**Les noms en `.localhost` ne nécessitent aucun fichier hosts** — le navigateur les résout vers votre propre machine, sans droits admin" },
    { content: "**Un backend auto-signé a besoin d'un `serversTransport`** — déclaré dans le provider fichier, référencé depuis le label avec `@file`" }
  ]}
/>

## Conclusion {#conclusion}

Ce qui a finalement fait tilt avec Traefik, ce n'était pas un fichier YAML plus long — c'était de comprendre qu'il n'y a que quatre idées en dessous de tout ça, et qu'un label n'est qu'une façon compacte d'en écrire deux (un router et un service) directement sur le container qu'elles décrivent. Tout ce qui vient après — l'authentification du dashboard, le certificat, la subtilité du backend auto-signé — est une extension de ces mêmes quatre idées, pas une cinquième. Désormais, chaque nouveau container que je lance reçoit un label `Host()` au lieu d'un port de plus qu'il me faudrait retenir, ou expliquer à quelqu'un par chat.
