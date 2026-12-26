---
slug: ollama-tag-suggester
title: Laissez Ollama vérifier les tags de vos articles de blog
authors: [christophe, claude]
image: /img/v2/ollama-tag-suggester.webp
mainTag: ai
tags: [ai, docusaurus, nodejs, ollama, vscode]
date: 2026-12-10
description: "Un script Node.js et une tâche VS Code qui envoient le frontmatter d'un article et le catalogue de tags de ce blog à un modèle Ollama local — il confirme les tags déjà présents et en suggère jusqu'à cinq qui manquent. Suggestion uniquement : rien n'est réécrit automatiquement."
language: fr
ai_assisted: true
series: "Ollama daily use"
---

![Laissez Ollama vérifier les tags de vos articles de blog](/img/v2/ollama-tag-suggester.webp)

<!-- cspell:ignoreCase qwen mjs yaml -->

<TLDR>
Choisir ses tags de mémoire ne fonctionne plus dès qu'un catalogue dépasse quelques dizaines d'entrées — soit vous en oubliez un pertinent, soit, pire, vous en gardez un que l'article réécrit ne justifie plus. Un petit script Node.js envoie l'article et le catalogue de tags de ce blog à un modèle Ollama local, qui confirme les tags déjà posés et en suggère jusqu'à cinq qu'il estime manquants. Rien n'est écrit automatiquement dans l'article — c'est un deuxième avis, pas un pilote automatique.
</TLDR>

Je tague chaque article de mémoire, en piochant ce qui me semble juste parmi les quelques dizaines de tags accumulés par ce blog. La plupart du temps ça marche — jusqu'à ce qu'un tag pertinent soit oublié, ou qu'un tag posé par habitude reste sur un article qui ne l'a jamais mérité. Aucune de ces deux erreurs ne casse `yarn build`, et aucune ne saute aux yeux lors d'une relecture rapide avant publication.

<!-- truncate -->

## Ce que `tags:suggest` fait pour vous {#what-tagssuggest-does-for-you}

Pointez-le sur n'importe quel article : il lit le frontmatter et <Link to="/blog/docusaurus-tags">le catalogue de tags du blog</Link> pour vous dire quels tags existants tiennent vraiment la route — et lesquels n'ont jamais été posés :

<Terminal source="./files/demo-undertagged.txt" typewriter />

Deux tags sur un article dont la description mentionne Docker dès sa première phrase. Cinq vrais manques sont remontés, plafonnés exactement là où le prompt dit au modèle de s'arrêter — pas parce qu'il n'y avait rien d'autre à dire, mais parce qu'ici la précision prime sur le rappel. Les cinq sont désormais sur cet article.

## Pourquoi ça fonctionne {#why-it-works}

- Le « pourquoi » derrière chaque tag confirmé ou suggéré, c'est la description du tag elle-même, tirée de `tags.yml` — un texte que j'ai déjà écrit et en qui j'ai confiance — et non une explication en texte libre inventée par le modèle. Il n'y a rien à vérifier dans la sortie au-delà du slug lui-même.
- Le prompt demande la précision plutôt que le rappel : un tag n'est suggéré que si le modèle est confiant, avec un plafond à cinq. Un « peut-être » faux noyé au milieu de vrais résultats est pire qu'un oubli.
- Il ne lit jamais que l'article et le catalogue de tags, et n'écrit jamais que dans le terminal — le frontmatter n'est jamais touché, donc une mauvaise suggestion ne peut jamais atterrir silencieusement dans un article publié.
- Il tourne sur la même instance Ollama locale que le reste de la série « Ollama daily use » suppose déjà installée : rien de neuf à installer ni d'authentification à gérer.

## L'ajouter à votre propre blog {#add-it-to-your-own-blog}

Il faut une instance Ollama locale joignable depuis l'endroit où tourne le script — voyez <Link to="/blog/ollama-installation">Installing Ollama and get local AI</Link> si ce n'est pas encore en place.

Le script est du Node.js pur, sans dépendance autre que `js-yaml` pour parser le catalogue de tags :

<Snippet filename="scripts/suggest-tags.mjs" source="scripts/suggest-tags.mjs" defaultOpen={false} />

Branchez-le comme script de package :

```json title="package.json"
"scripts": {
  "tags:suggest": "node scripts/suggest-tags.mjs"
}
```

Et ajoutez une tâche VS Code pour le lancer sur l'article actuellement ouvert, au lieu de taper le chemin à la main :

<Snippet filename=".vscode/tasks.json" source=".vscode/tasks.json" defaultOpen={false} />

Une fois la tâche en place, ouvrez un article et lancez-la depuis la Command Palette — <kbd>F1</kbd>, **Tasks: Run Task**, puis **Suggest tags (Ollama)** — et la sortie apparaît dans son propre panneau de terminal.

## Autres démos {#more-demos}

Il attrape aussi l'erreur inverse : un tag posé mais qui n'est plus mérité. Voici ce que ça donne sur mon propre article sur le tagging d'articles de blog avec un modèle local :

<Terminal source="./files/demo-suggestion.txt" typewriter />

J'avais tapé `docusaurus` par habitude, alors que cet article répète deux fois que son pipeline n'a rien de spécifique à Docusaurus. Les tags de cet article ont été corrigés depuis.

Et sur un article déjà correctement tagué, il le dit, au lieu d'inventer quelque chose à ajouter :

<Terminal source="./files/demo-confirmed.txt" typewriter />

Ce « aucun » compte autant qu'une vraie suggestion : un outil qui trouve toujours quelque chose à ajouter n'est pas honnête sur sa confiance, il remplit juste du vide.

## Sous le capot (passez votre chemin si vous voulez juste l'utiliser) {#under-the-hood-skip-this-if-you-just-want-to-use-it}

Le format de réponse compte plus qu'il n'y paraît. Demander à Ollama des objets `{ slug, reason }` — un par tag, avec le modèle qui s'explique — faisait renvoyer un tableau vide aux petits modèles locaux plus souvent qu'autre chose : la structure supplémentaire leur laissait la place de se défiler. Demander un tableau plat de slugs, puis récupérer la « raison » dans les descriptions du catalogue lui-même, a réglé le problème net.

Le choix du modèle a compté davantage. `task-tiny`, le petit modèle d'extraction que cette série utilise déjà (l'un de mes <Link to="/blog/ollama-modelfiles">trois rôles de Modelfile</Link>) pour les travaux légers, restait accroché aux tags déjà présents dans le frontmatter au lieu de parcourir tout le catalogue — il confirmait ou rejetait ce qui était là et ne faisait presque jamais remonter un vrai manque. Le remplacer par `qwen3-coder:30b`, déjà téléchargé sur cette machine pour les tâches de code, a réglé ça aussi : vérifié à la main sur un article contenant un `Dockerfile`, un `compose.yaml` et deux scripts Python, où le petit modèle ratait complètement `docker`, `devcontainer` et `python` alors que le plus gros a attrapé les trois, toujours en quelques secondes puisque ça ne tourne jamais que sur un article à la fois.

## Conclusion {#conclusion}

Un tag posé par habitude est exactement le type d'erreur que cet outil existe pour attraper : pas une faute de frappe, pas un build cassé, juste une petite incohérence entre ce que dit un article et ce que prétend son frontmatter. Un script Node.js, une tâche VS Code et un modèle qui tourne déjà sur cette machine pour d'autres choses me relisent désormais chaque brouillon avant publication. La même idée fonctionne aussi au-delà d'un article à la fois : <Link to="/blog/docusaurus-ollama-tags">un analyseur d'articles de blog</Link> compare ces tags sur l'ensemble du corpus et utilise les tags retenus pour un article afin de suggérer vers quels anciens articles il devrait pointer.
