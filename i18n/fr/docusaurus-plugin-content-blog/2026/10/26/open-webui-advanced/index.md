---
slug: open-webui-advanced
title: "Open WebUI — au-delà du chat : modèles, RAG, Tools et clés API"
description: "Open WebUI est bien plus qu'une interface de chat pour Ollama. Presets de modèles avec system prompts, RAG sur vos documents locaux, recherche web, Tools en Python et clés API personnelles vous permettent de construire un vrai workspace IA local."
authors: [christophe, claude]
image: /img/v2/exploring_webgui.webp
mainTag: ai
tags: [ai, docker, ollama, self-hosted]
date: 2026-10-26
ai_assisted: true
tried_it: false
updates:
  - date: 2026-12-26
    note: "Updated the menu paths for Open WebUI 0.14, where the admin settings moved into Settings, and corrected the default embedding model."
---

![Open WebUI — au-delà du chat : modèles, RAG, Tools et clés API](/img/v2/exploring_webgui.webp)

<TLDR>
La fenêtre de chat d'Open WebUI, c'est la surface. En dessous : des presets de modèles avec system prompt et température fixes, une base de connaissances pour le RAG (uploadez des PDF et des fichiers Markdown, posez des questions, obtenez des réponses sourcées), l'intégration de la recherche web, un système de plugins Python (Tools et Functions) pour l'étendre, et des clés API personnelles pour piloter le tout depuis vos scripts. Cet article passe en revue chacun de ces points, en partant d'une installation de base.
</TLDR>

Si vous avez installé Open WebUI pour discuter avec Ollama sans aller plus loin, vous utilisez environ 20 % de ce qui est disponible. Le reste est accessible via les onglets et les menus qu'on oublie facilement quand on veut juste poser une question.

Cet article reprend là où <Link to="/blog/ollama-installation">le guide d'installation d'Ollama</Link> s'est arrêté — en supposant qu'Ollama tourne en local et qu'Open WebUI est disponible sur le port 4000 (ou là où vous l'avez déployé).

<!-- truncate -->

## Le voir en action {#seeing-it-work}

Open WebUI expose une API compatible OpenAI, protégée par une clé API personnelle. Ici, elle résume de vraies notes de réunion, appelée directement depuis un terminal :

<Terminal source="./files/terminal_summarize.txt" typewriter />

Remplacez `qwen2.5-coder:3b` par l'un des ids affichés par la deuxième commande sur votre machine — la [section sur le nom de modèle](#4-pick-a-model-name-the-api-knows) explique pourquoi. Trois puces, basées sur les chiffres et les dates réels du texte — pas une reformulation générique. C'est exactement la même requête que celle envoyée par la fenêtre de chat — la [section sur les clés API](#api-keys) ci-dessous montre comment obtenir le `$TOKEN`, et la [section Tools](#tools-and-functions) emballe le même prompt dans un Tool réutilisable.

<AlertBox variant="tip" title="Traduire en...">
Ajoutez simplement `Answer in French.` dans le system prompt pour obtenir des réponses en français.

```bash
- **Decision:** Migrer le staging de PostgreSQL 12 à PostgreSQL 16, échéance du 15 octobre.
- **Action:** Tom rédige un plan de remise en arrière pour une vérification avec Sarah avant le 15 octobre.
- **Budget:** Approuvé un budget de 4,200 EUR pour un contractor externe pour la migration.
```

</AlertBox>

## Pourquoi ça fonctionne {#why-it-works}

- **Les presets de modèles** sont une combinaison enregistrée de modèle de base, system prompt et température — passer de « Code Reviewer » à « Brainstorm Partner » devient un menu déroulant, plus besoin de retaper le contexte à chaque fois.
- **Knowledge (RAG)** indexe vos propres documents et y ancre les réponses, en citant le passage source — le modèle répond à partir de ce que vous lui avez donné, pas de ses données d'entraînement.
- **La recherche web** donne au modèle des informations actuelles, au-delà de sa date de coupure d'entraînement, activable par message ou par défaut pour un preset.
- **Tools et Functions** sont du code Python exécuté dans le container — des Tools que le modèle peut appeler, et des Functions réservées aux admins (Pipes, Filters, Actions) qui étendent la plateforme elle-même.
- **Les clés API** permettent à n'importe quel script d'accéder à tout ce qui précède via un endpoint compatible OpenAI.

Ces cinq éléments sont de véritables capacités indépendantes qui partagent une même fenêtre de chat, pas cinq vues d'une même fonctionnalité.

## Rappel d'installation {#setup-reminder}

Si Open WebUI ne tourne pas encore chez vous, voici le `compose.yaml` minimal ; la procédure complète, avec captures d'écran, se trouve dans la <Link to="/blog/ollama-installation#using-a-web-interface">section Open WebUI du guide d'installation d'Ollama</Link>.

<Snippet source="./files/compose.yaml" language="yaml" />

<Terminal>
docker compose up -d
# open http://localhost:4000 {#open-httplocalhost4000}
</Terminal>

Le volume `open-webui` conserve toutes vos données — conversations, documents uploadés, modèles personnalisés, functions — entre les redémarrages et les mises à jour du container. Ne le sautez pas.

<AlertBox variant="info" title="Note de version">
Open WebUI évolue vite. Les chemins de menus de cet article suivent la documentation officielle de décembre 2026 (version 0.14). Tout ce qui concerne **tous** les utilisateurs (recherche web, paramètres des documents, Functions, clés API) se trouve dans la section admin de **Settings**, visible uniquement par les administrateurs ; les versions antérieures avaient un **Admin Panel** séparé pour ça. Les briques personnelles (Models, Knowledge, Tools) vivent dans **Workspace**.
</AlertBox>

## Presets de modèles — même modèle Ollama, personas différents {#model-presets--same-ollama-model-different-persona}

Ollama n'a qu'un seul modèle `qwen3-coder:30b`. Mais vous voudrez peut-être lui parler comme à un relecteur de code intransigeant à un moment, puis comme à un partenaire de brainstorming juste après — avec des system prompts et des réglages de température différents pour chacun.

### Workspace → Models → + (Create) {#workspace--models---new-model}

Donnez-lui un nom (« Code Reviewer »), sélectionnez le modèle de base depuis Ollama, et configurez :

- **System prompt** : l'instruction qui cadre chaque conversation avec ce preset. Pour un relecteur de code : *« You are a strict code reviewer. Focus on correctness, security, and maintainability. Point out issues directly. Do not suggest cosmetic changes. »*
- **Température** : basse (0.1–0.3) pour une sortie déterministe et structurée ; haute (0.7–0.9) pour les tâches créatives. La valeur par défaut est généralement 0.8.
- **Longueur de contexte** : combien de tokens de l'historique de conversation inclure. Augmenter cette valeur permet au modèle de se souvenir de plus de choses dans une longue conversation, au prix de plus de VRAM.

Enregistrez le preset. Il apparaît maintenant dans le sélecteur de modèles en haut de chaque chat. Vous pouvez passer de « Code Reviewer » à « Brainstorm Partner » ou « Explain Like I'm Five » aussi facilement que de changer d'onglet. Un preset n'existe que dans Open WebUI ; pour donner le même persona à vos scripts et à l'API, définissez-le dans Ollama lui-même avec un <Link to="/blog/ollama-modelfiles">Modelfile</Link>.

<AlertBox variant="tip" title="Emoji dans les noms de modèles">
Open WebUI affiche les noms de modèles dans la liste du sélecteur. Utiliser un préfixe emoji (`🔍 Code Reviewer`, `🧠 Brainstorm`, `🐣 ELI5`) permet de parcourir la liste d'un coup d'œil.
</AlertBox>

## Knowledge — du RAG sur vos documents locaux {#knowledge--rag-on-your-local-documents}

### Workspace → Knowledge → Create {#workspace--knowledge---new-knowledge}

Une collection Knowledge est un groupe de documents qu'Open WebUI indexe et utilise pour ancrer ses réponses. Contrairement à un chat brut, les réponses d'une query RAG citent les passages précis dont elles s'inspirent. Si vous n'avez besoin que de questions-réponses sur documents, <Link to="/blog/anythingllm-chat-with-your-docs">AnythingLLM</Link> est une alternative dédiée qui dialogue avec la même instance Ollama.

### Ce que vous pouvez uploader {#what-you-can-upload}

- Fichiers PDF (les documents scannés fonctionnent si le texte est extractible)
- Fichiers Markdown
- Texte brut, DOCX, XLSX
- URLs de pages web (Open WebUI récupère et indexe le contenu)

### Workflow {#workflow}

1. Créez une collection Knowledge, par exemple « Project Documentation »
2. Uploadez vos documents (glisser-déposer dans la vue de la collection)
3. Attendez l'indexation — un indicateur de progression montre chaque fichier en cours de traitement
4. Dans un chat, cliquez sur le bouton `+` → **Attachments** → **Attach Knowledge** → sélectionnez votre collection
5. Posez vos questions : *« What does the API authentication section say about token expiry? »*

Open WebUI récupère les passages les plus pertinents et les inclut dans le contexte du modèle. Le modèle répond à partir de vos documents, pas de ses données d'entraînement — et cite le document et la section utilisés.

### Cas d'usage concrets {#practical-use-cases}

- La documentation technique d'un projet sur lequel vous travaillez
- Une collection de notes Markdown que vous voulez interroger
- Un ensemble de specs PDF ou de RFC à croiser
- Vos propres articles de blog (interroger vos propres écrits)

<AlertBox variant="info" title="Modèles d'embedding">
Le RAG nécessite un modèle d'embedding pour indexer les documents. Open WebUI en utilise un petit, intégré par défaut (`all-MiniLM-L6-v2`, via SentenceTransformers). Vous pouvez basculer vers un modèle Ollama dans **Settings → Documents → Embedding** (section admin). Un modèle d'embedding dédié (comme `nomic-embed-text`) améliore la qualité de la récupération et consomme moins de VRAM que de passer par votre LLM principal.
</AlertBox>

## Intégration de la recherche web {#web-search-integration}

### Settings → Web Search (section admin) {#admin-panel--settings--web-search}

Activez-la et choisissez un moteur de recherche. Les options incluent SearXNG (auto-hébergé — s'accorde naturellement avec une installation locale d'Open WebUI), DuckDuckGo, Google, Brave et d'autres. Pour SearXNG, vous pointez vers l'URL de votre propre instance et aucune clé API n'est nécessaire.

Avec la recherche web active, vous pouvez l'activer pour un chat depuis le menu `+` de la zone de message, ou l'activer par défaut pour un preset de modèle. Une fois activée, Open WebUI interroge le moteur de recherche, récupère les meilleurs résultats et inclut leur contenu dans le contexte du modèle — lui donnant des informations actuelles, au-delà de sa date de coupure d'entraînement.

## Tools et Functions — étendre Open WebUI avec Python {#tools-and-functions}

Open WebUI a deux systèmes de plugins Python, gérés à deux endroits différents :

- **Tools** (**Workspace → Tools**) : des fonctions que le modèle peut décider d'appeler pendant un chat, comme les outils MCP. Tout utilisateur disposant de la permission peut en ajouter.
- **Functions** (**Settings → Functions**, section admin) : des extensions de la plateforme elle-même, réservées aux admins, pour tous les utilisateurs. Leur type est déduit du nom de la classe :
  - **Pipes** apparaissent comme un modèle sélectionnable et remplacent entièrement l'appel au modèle (appeler une API externe, chaîner des modèles, etc.)
  - **Filters** modifient les messages en entrée ou en sortie — pré-traiter votre prompt, post-traiter la réponse
  - **Actions** ajoutent un bouton sous un message

Le plugin le plus simple est un Tool. En voici un qui encapsule un prompt de résumé — exactement celui qui se cache derrière la démo en haut de cet article :

<Snippet source="./files/summarize-function.py" language="python" />

Pour l'installer : **Workspace → Tools → + → Create → coller → Save**.

Activez-le ensuite pour un chat avec le bouton `+` (ou attachez-le définitivement à un preset de modèle). Collez du texte, demandez un résumé, et le modèle appelle `summarize`, qui cadre la requête selon le nombre de mots et la langue configurés.

Tools et Functions peuvent faire bien plus — interroger une base de données, appeler une API REST, lire des fichiers sur l'host — parce qu'ils s'exécutent en Python dans le container Open WebUI. Le pattern `Valves` (un modèle Pydantic) fournit des réglages configurables par l'admin, affichés dans le panneau de paramètres du plugin.

<AlertBox variant="caution" title="C'est du code arbitraire">
Tools et Functions exécutent du Python arbitraire sur votre serveur. Lisez le code avant d'en installer un — une fiche sur le site communautaire n'est pas un audit de sécurité.
</AlertBox>

<AlertBox variant="tip" title="Plugins communautaires">
Le [site communautaire](https://openwebui.com/) d'Open WebUI propose des Tools et Functions prêts à importer pour les tâches courantes : scraping web, exécution de code, génération d'images, traduction, et plus encore.
</AlertBox>

## Clés API — appeler Open WebUI depuis vos scripts {#api-keys}

L'appel `curl` en haut de cet article envoie `Authorization: Bearer $TOKEN`. Ce token est une clé API personnelle, et elle est désactivée par défaut. Trois interrupteurs séparent une installation fraîche d'une clé fonctionnelle.

### 1. Activer la fonctionnalité (admin) {#1-turn-the-feature-on-admin}

**Settings → Authentication** (section admin), activez **API Keys**, puis **Save**.

C'est l'interrupteur maître : tant qu'il est éteint, personne — pas même un admin — ne peut générer de clé. Dans la même section, **API Key Endpoint Restrictions** permet de limiter les routes qu'une clé peut appeler (par exemple uniquement `/api/models,/api/chat/completions`).

### 2. Autoriser les utilisateurs à créer des clés (admin) {#2-allow-users-to-create-keys-admin}

Les utilisateurs non-admins ont aussi besoin de la permission **API Keys** :

- **Pour tout le monde** : **Settings → Groups → Everyone → Features Permissions**, activez **API Keys**, puis **Save**.
- **Pour quelques personnes seulement** (recommandé) : **Settings → Groups**, créez ou sélectionnez un groupe, ajoutez les utilisateurs, puis **Permissions → Features Permissions → API Keys**.

### 3. Créer la clé (utilisateur) {#3-create-the-key-user}

Cliquez sur votre icône de profil (en bas à gauche) → **Settings → Profile**. Dans la section **API keys**, cliquez sur **Show** à côté de **Secrets**, puis sur **Create new secret key**. Une fois la clé créée, le bouton de copie à côté du champ la met dans votre presse-papiers ; elle commence par `sk-`.

<Terminal>
$ export TOKEN="sk-..."
$ curl -H "Authorization: Bearer $TOKEN" http://localhost:4000/api/models
</Terminal>

Une liste JSON de modèles signifie que la clé fonctionne. Une clé porte exactement les permissions de l'utilisateur qui l'a créée — elle voit les mêmes modèles, collections Knowledge et Tools — alors créez-la depuis un compte qui n'a pas plus de droits que ce dont le script a besoin.

### 4. Choisir un nom de modèle que l'API connaît {#4-pick-a-model-name-the-api-knows}

Le champ `model` d'une requête doit être l'**`id` exact** d'un modèle de votre instance — nom et tag compris. Toute autre valeur renvoie :

```json
{"detail":"Model not found"}
```

Ce message n'a rien à voir avec la clé : il signifie que le nom envoyé ne figure pas dans la liste. Affichez les ids valides — le filtre `jq` ne garde que le champ `id` de chaque entrée (voir <Link to="/blog/linux-jq">The jq utility for Linux</Link> si la syntaxe vous est inconnue) :

<Terminal>
$ curl -s -H "Authorization: Bearer $TOKEN" http://localhost:4000/api/models | jq -r '.data[].id'
</Terminal>

Copiez l'un d'eux dans `MODEL`, comme dans l'exemple en haut de cet article.

## Sous le capot (sautez cette partie si vous voulez juste l'utiliser) {#under-the-hood-skip-this-if-you-just-want-to-use-it}

### Gestion des conversations {#conversation-management}

Quelques fonctionnalités qui rendent l'usage quotidien plus confortable :

**Dossiers** : organisez les conversations dans des dossiers nommés (clic droit sur une conversation dans la barre latérale). Pratique quand vous maintenez des fils séparés pour différents projets.

**Tags** : taguez les conversations pour un filtrage rapide. La barre latérale a un filtre par tag en bas.

**Partage de conversation** : générez un lien partageable pour n'importe quelle conversation (l'icône de partage dans l'en-tête du chat). Pratique pour montrer à un collègue l'échange exact sans copier-coller.

**Regenerate** : survolez n'importe quelle réponse du modèle et cliquez sur le bouton de régénération (flèches circulaires) pour obtenir une réponse différente avec le même prompt et les mêmes réglages. Le modèle est stochastique — la température fait que le même prompt produit des sorties différentes.

### Accéder à Open WebUI depuis d'autres appareils {#accessing-open-webui-from-other-devices}

Si Ollama tourne sur votre station de travail principale et qu'Open WebUI est sur le port 4000, les autres appareils de votre LAN peuvent y accéder via `http://your-ip:4000`. L'article <Link to="/blog/accessing-ollama-across-your-local-network">Accessing Ollama across your local network</Link> couvre la configuration réseau — Open WebUI se place devant Ollama, la même approche s'applique donc.

Pour du HTTPS sur le réseau local (utile si vous voulez utiliser les API caméra ou micro dans le navigateur), placez un reverse proxy comme <Link to="/blog/traefik">Traefik</Link> ou Caddy devant Open WebUI.

## Conclusion {#conclusion}

La valeur d'Open WebUI s'additionne à mesure que vous empilez ces fonctionnalités. Un preset de modèle avec le bon system prompt et la bonne température supprime la friction de ré-expliquer votre contexte à chaque chat. Une base de connaissances RAG ancre les réponses dans vos vrais documents. La recherche web ajoute des informations actuelles. Tools et Functions ajoutent des capacités que le modèle de base n'a pas, et une clé API ouvre tout cela à vos scripts — l'appel de résumé en haut de cet article en est le plus petit exemple.

La fenêtre de chat n'est qu'un début — passez un après-midi dans Workspace et Settings, et vous découvrirez un environnement IA local vraiment configurable, qui mérite le temps d'une installation soignée.
