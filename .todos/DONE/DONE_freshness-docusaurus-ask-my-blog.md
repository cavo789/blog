# Freshness: docusaurus-ask-my-blog

**Detected:** 2026-12-26
**Article:** blog/2026/09/28/docusaurus-ask-my-blog/index.md
**Verdict:** STALE

## Finding

Deux passages ne sont plus vrais.

1. L'encadré « Pick a small model on purpose » recommande `task-tiny` (3B) et affirme que les modèles plus gros n'apportent rien. Le banc d'essai du 2026-09-23 conclut l'inverse : `code-quality` 4,5/5 (~36 s par article) contre 1,9/5 pour `task-tiny`, qui rattache toutes les questions d'un long article à son introduction. `scripts/generate-questions.mjs` utilise `code-quality` depuis. L'article affiche ce script en direct via `<Snippet>` : le lecteur voit donc un commentaire qui contredit le texte. Les « 11 seconds per article » et `files/generate_demo.txt` datent aussi de `task-tiny`.
2. La section « The topic pages carry FAQ structured data » dit que Google réserve les FAQ rich results aux sites gouvernementaux et de santé. Ils ne s'affichent plus pour personne depuis le 2026-05-07, soit avant la publication de l'article.

## Source

- `scripts/generate-questions.mjs`, commentaire au-dessus de `OLLAMA_MODEL` : résultats du banc d'essai
- <https://developers.google.com/search/updates> : entrées de mai et juin 2026 sur la fin des FAQ rich results

## Suggested action

- Réécrire l'encadré sur le choix du modèle à partir du banc d'essai.
- Corriger la durée par article et réenregistrer `files/generate_demo.txt` avec `code-quality`.
- Corriger la phrase sur Google : fonctionnalité supprimée, balisage `FAQPage` toujours valide.
- Vérifier que les chiffres 259 / 2 160 sont bien présentés comme ceux du jour de publication.
- Puis `translate blog/2026/09/28/docusaurus-ask-my-blog/index.md`.
