---
slug: removing-algolia-for-pagefind
title: "Abandonner Algolia Search pour Pagefind sur mon blog Docusaurus"
description: "Algolia DocSearch ignore silencieusement les blocs de code, ce qui le rend inutile pour un blog technique. Voici pourquoi je suis passé à Pagefind et à quel point la migration a été simple."
authors: [christophe]
image: /img/v2/adios_algolia.webp
mainTag: docusaurus
tags: [docusaurus]
date: 2026-12-21
tried_it: false
ai_assisted: true
blueskyRecordKey:
updates:
  - date: 2026-12-26
    note: "Corrected how often the Algolia DocSearch crawler runs: once a week by default."
---

![Abandonner Algolia Search pour Pagefind sur mon blog Docusaurus](/img/v2/adios_algolia.webp)

<!-- cspell:ignore caesiumclt pagefind algolia docsearch appid apikey -->

<TLDR>
Algolia DocSearch — la recherche par défaut de Docusaurus — ignore silencieusement les blocs de code, ce qui le rend quasi inutile pour un blog technique dont le contenu le plus précieux se trouve justement dans les blocs `code`. Passer à Pagefind, une bibliothèque de recherche statique qui indexe le HTML généré au moment du build, m'a pris moins de cinq minutes, ne coûte rien, ne demande aucun compte externe et a réglé le problème immédiatement.
</TLDR>

J'ai remarqué le problème une fois de plus en cherchant l'outil `caesiumclt` — un compresseur d'images en CLI dont j'avais parlé dans un article — via la barre de recherche de mon propre blog, alors encore propulsée par Algolia DocSearch. Zéro résultat. J'ai essayé d'autres termes plus précis : noms d'outils, flags CLI, noms d'images Docker, exemples de commandes. Rien d'utile. La barre de recherche décorait ma navbar tout en ignorant silencieusement la moitié de mon contenu.

Le problème s'est avéré structurel, pas accidentel.

<!-- truncate -->

## La preuve par l'exemple {#the-fix-proven}

Même barre de recherche, même mot, après la migration :

![Recherche de « caesiumclt » dans la fenêtre de recherche propulsée par Pagefind, affichant l'article CaesiumCLT et plusieurs sections correspondantes](./images/pagefind-search-caesiumclt.png)

`caesiumclt` renvoie maintenant l'article en question, ainsi que chaque section qui le mentionne — y compris celles enfouies dans les blocs de code et les exemples de commandes qu'Algolia n'a jamais vus.

## Place à Pagefind {#enter-pagefind}

[Pagefind](https://pagefind.app/) est une bibliothèque de recherche statique qui adopte une approche complètement différente : elle s'exécute **au moment du build**, après que `yarn build` a généré le HTML statique, et indexe toute la sortie — y compris chaque bloc de code. Le résultat est un index de recherche qui est :

<StepsCard
  variant="info"
  title="Pourquoi Pagefind"
  steps={[
    { content: "**Toujours complet.** Construit à partir de votre vraie sortie HTML, pas d'un crawl planifié" },
    { content: "**Toujours à jour.** Régénéré à chaque build, en même temps que votre contenu" },
    { content: "**Totalement hors ligne.** Aucun appel API externe au moment de la recherche" },
    { content: "**Zéro maintenance.** Pas de compte, pas de clés API, pas de règles de crawl, pas de dashboard" }
  ]}
/>

Pour Docusaurus, le package `docusaurus-plugin-pagefind` emballe tout proprement. Il réutilise l'interface modale bien connue de DocSearch — la barre de recherche a donc exactement la même tête et le même comportement — mais remplace le backend Algolia par l'index local de Pagefind.

## Pourquoi Algolia DocSearch échoue sur les blogs techniques {#why-algolia-docsearch-fails-on-technical-blogs}

Algolia DocSearch fonctionne en envoyant un crawler dans le cloud sur votre site de production **déployé**. Ce crawler tourne selon une planification — une fois par semaine par défaut — et cible des sélecteurs HTML précis : titres, paragraphes et éléments de liste. Les blocs de code (`<pre>`, `<code>`) sont volontairement exclus de la configuration par défaut, parce que le modèle de recherche généraliste d'Algolia considère le code comme du bruit, pas comme du signal.

En plus de ça :

- **L'index est toujours obsolète.** Un nouvel article n'apparaîtra dans les résultats qu'au prochain passage du crawler. Si vous publiez le lundi et que le crawler tourne le vendredi, votre contenu est invisible pendant quatre jours.
- **Dépendance externe.** Algolia est un SaaS. Si leur service a un hoquet, votre recherche casse. S'ils changent les limites de leur offre gratuite, vous êtes concerné. Si le crawler échoue silencieusement, vous n'en savez rien.
- **Complexité de configuration.** Brancher le dashboard Algolia, les clés API, les paramètres d'index et l'identifiant d'application DocSearch demande de créer un compte, de passer par leur candidature DocSearch, d'attendre une validation, puis de configurer les règles du crawler.

Rien de tout ça ne vaut le coup quand une alternative plus simple existe.

## Migration : ce qui a changé {#migration-what-changed}

La migration a touché quatre choses.

### 1. `package.json` {#1-packagejson}

Suppression de `@docusaurus/theme-search-algolia`, ajout de `docusaurus-plugin-pagefind` :

```json title="package.json (dependencies excerpt)"
// Before
"@docusaurus/theme-search-algolia": "^3.10.2"

// After
"docusaurus-plugin-pagefind": "^0.2.2",
"pagefind": "^1.5.2"
```

`pagefind` est l'indexeur statique principal, et `docusaurus-plugin-pagefind` est le wrapper Docusaurus qui le branche sur le pipeline de build et sur la navbar.

### 2. `docusaurus.config.js` — tableau `plugins` {#2-docusaurusconfigjs--plugins-array}

Ajout du plugin à la liste `plugins` :

```js title="docusaurus.config.js"
plugins: [
  // ... existing plugins ...
  ["docusaurus-plugin-pagefind", {}],
],
```

### 3. `docusaurus.config.js` — themeConfig {#3-docusaurusconfigjs--themeconfig}

Suppression du bloc `algolia:` complet de `themeConfig`. C'est le bloc qui contenait `appId`, `apiKey`, `indexName` et les réglages associés. Supprimé, pas remplacé — Pagefind n'a besoin de rien de tout ça.

### 4. `src/css/custom.css` {#4-srccsscustomcss}

Suppression des surcharges de variables CSS `DocSearch`. Les sélecteurs `.DocSearch` qui pilotaient les couleurs de la modale Algolia en mode clair et sombre n'ont plus aucune utilité.

C'est toute l'étendue du changement. Aucun nouveau composant, aucun nouveau fichier de configuration, aucun nouveau compte nulle part.

## Sous le capot (passez votre chemin si vous voulez juste l'utiliser) {#under-the-hood-skip-this-if-you-just-want-to-use-it}

### Première limite : la recherche ne fonctionne pas en mode dev {#one-caveat-search-does-not-work-in-dev-mode}

C'est le point à connaître dès le départ : **Pagefind ne fonctionne pas avec `yarn start`**.

Pagefind travaille en scannant les fichiers HTML statiques produits par `yarn build`. Le serveur de développement n'écrit jamais de HTML sur le disque — il sert tout depuis la mémoire — donc Pagefind n'a rien à indexer. Si vous ouvrez la modale de recherche pendant le développement, la barre est bien là, vous pouvez taper, et vous obtiendrez « No results » à chaque fois. Ce n'est pas un bug. Il n'y a simplement pas encore d'index.

<AlertBox variant="warning" title="yarn start ≠ recherche fonctionnelle">
Lancer `yarn start` (ou l'équivalent `docusaurus start` dans une preview de devcontainer) vous donne une barre de recherche avec zéro résultat. C'est normal. Pagefind n'a rien à indexer tant que `yarn build` n'a pas tourné.
</AlertBox>

Pour tester la recherche en local, il vous faut un build complet suivi du serveur statique :

<Terminal source="./files/terminal_build_serve.txt" />

Ça produit la sortie statique complète, lance l'indexeur de Pagefind dessus, et démarre un serveur local sur `http://localhost:3000` où la recherche fonctionne exactement comme en production — c'est d'ailleurs précisément comme ça que la capture d'écran en haut de cet article a été réalisée.

En pratique, je ne lance pas `yarn build` pour écrire des articles — j'ai seulement besoin d'une recherche fonctionnelle quand je veux vérifier qu'un terme précis est bien indexé. Le site de production est toujours construit avant déploiement — <Link to="/blog/docker-docusaurus-prod">dans une image Docker multi-stage</Link>, dans mon cas — donc l'index y est toujours complet.

### Autre limite : la Content Security Policy bloque WebAssembly {#another-caveat-content-security-policy-blocks-webassembly}

Pagefind fait tourner son moteur de recherche via **WebAssembly** — ces fichiers `wasm.en.pagefind` que vous voyez dans le dossier `build/pagefind/`. Ça compte si votre serveur de production envoie un en-tête `Content-Security-Policy`.

Depuis Chrome 95 et les versions Firefox équivalentes, l'exécution de WebAssembly est bloquée par la CSP sauf si la politique l'autorise explicitement. Le symptôme est particulièrement trompeur : la barre de recherche se charge, la modale s'ouvre, vous tapez un mot — même une seule lettre — et vous obtenez zéro résultat à chaque fois. Aucune erreur dans l'interface, aucun bandeau, rien. On dirait exactement un index vide, alors que l'index est parfaitement sain.

La solution consiste à ajouter `'wasm-unsafe-eval'` à la directive `script-src` de votre CSP. Sans ça, le navigateur refuse silencieusement de compiler le WASM et le moteur de recherche ne s'initialise jamais.

Si vous servez votre site via un fichier `.htaccess`, cherchez l'en-tête `Content-Security-Policy` et mettez à jour la valeur de `script-src` :

```apache title="static/.htaccess"
# Before
Header always set Content-Security-Policy "... script-src 'self' 'unsafe-inline' ...; ..."

# After
Header always set Content-Security-Policy "... script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' ...; ..."
```

<AlertBox variant="warning" title="Cela ne concerne que la production">
Le serveur de développement (`yarn start` ou `yarn serve`) n'envoie aucun en-tête `Content-Security-Policy`, donc la recherche fonctionne très bien en local, même sans `'wasm-unsafe-eval'`. La casse n'apparaît qu'une fois le site déployé derrière un serveur qui applique une CSP — c'est-à-dire exactement au moment où vous voulez que la recherche marche.
</AlertBox>

Tant que vous éditez la CSP, c'est aussi le bon moment pour nettoyer les domaines Algolia restants dans la directive `connect-src`. Après la migration, des entrées comme `https://*.algolianet.com` et l'URL DSN d'Algolia sont du poids mort — le navigateur ne leur enverra plus jamais de requête. Supprimez-les pour garder une politique exacte.

## Conclusion {#conclusion}

Le passage d'Algolia à Pagefind était le bon choix pour un blog comme celui-ci — bourré d'outils CLI, de commandes Docker, de snippets de configuration, bref tout ce genre de contenu qui vit dans des blocs de code. Le crawler d'Algolia passe complètement à côté ; Pagefind en indexe le moindre caractère.

Pagefind retrouve les mots que j'ai écrits. Pour les lecteurs qui décrivent plutôt un problème avec leurs propres mots, j'ai ajouté par la suite une deuxième couche par-dessus : <Link to="/blog/docusaurus-ask-my-blog">un index, généré au build, des questions auxquelles chaque article répond</Link>.

La migration m'a pris moins de temps que l'écriture de cet article. Et maintenant, quand quelqu'un cherche `caesiumclt` — ou n'importe quel autre nom d'outil obscur dont j'ai parlé — il le trouve vraiment, comme le montre la capture d'écran en haut de cet article.
