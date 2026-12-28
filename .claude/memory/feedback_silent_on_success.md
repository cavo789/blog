---
name: silent-on-success
description: Les plugins de build n'affichent rien quand tout va bien ; seulement un warn/error en cas de souci
metadata:
  type: feedback
---

Un plugin Docusaurus du repo n'écrit rien dans l'output du build si tout est correct : pas de `console.log` de progression ni de bilan. Il affiche seulement un `console.warn`/`console.error` en cas de souci.

**Why:** Christophe ne lit plus ces lignes (demande du 2026-12-28) ; elles noient les vrais problèmes.
**How to apply:** en retirant un bilan chiffré, vérifier s'il était le seul signe d'une anomalie silencieuse (flux vide, zéro miroir) et le remplacer par un avertissement conditionnel. Voir [[verification-discipline]].
