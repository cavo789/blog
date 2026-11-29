---
name: feedback-terminal-from-files
description: Jamais de commande ou sortie terminal inline dans un article — toujours un fichier files/terminal_*.txt inclus via <Terminal source=…>
metadata:
  type: feedback
---

Dans un article (blog/ ou .unpublished/), toute commande ou sortie de terminal va dans un fichier
`files/terminal_<sujet>.txt`, inclus par `<Terminal source="./files/terminal_<sujet>.txt" />`
(+ `wrap={true}` si lignes longues). Jamais de `<Terminal>` avec contenu inline, même une ligne.

**Why:** demandé par l'auteur le 2026-11-29 (article act) ; le contenu inline impose des
échappements MDX (`{\`…\`}`, `\\${`, `\\n`) fragiles et illisibles — cf. [[feedback-mdx-terminal-braces]].
Un fichier garde la sortie réelle telle quelle.

**How to apply:** les blocs de config/code (```yaml, ```text title=".actrc") restent des fences
ou des `<Snippet>` ; la règle vise `<Terminal>`. Sorties raccourcies : extraire des lignes réelles,
ne jamais en inventer.
