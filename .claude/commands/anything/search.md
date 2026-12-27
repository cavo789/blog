---
description: Answer a question from the blog's own articles (local AnythingLLM vector search), with links to the sources
argument-hint: <question or topic, in English or French>
allowed-tools: Bash(node scripts/ai-related.mjs*), Read, Grep, Glob
disable-model-invocation: true
---

# Search the blog

Answer **$ARGUMENTS** from the published articles. If it is empty, ask what to search for and stop.

1. **Pick the locale from the question's language**, never ask: French → `--locale fr`, anything
   else → no flag. An explicit request ("in the English articles") wins.

2. **Search by meaning.** Ranking only, no chat model:

   ```bash
   node scripts/ai-related.mjs --top 8 [--locale fr] "<the topic, without the question words>"
   ```

   If the argument is an article path, use `--post <path>` instead of the text: it lists that
   article's neighbours.

3. **Search by words** when the question is exhaustive ("which articles cover X?"). Vector search
   stops at `--top` and never enumerates, so also `Grep` the topic in the `title`, `description`,
   `mainTag` and `tags` of `blog/**/index.md*` (French: `i18n/fr/docusaurus-plugin-content-blog/`).
   Count first: beyond 20 articles ("docker" matches over 100), give the count and the closest
   ones from step 2, then suggest a narrower question instead of listing everything.

4. **Read only what the answer needs**, at most 3 articles. For a plain "which articles…", the
   titles are enough: read nothing.

5. **Answer** in the language of the question: the answer first, then each article used as a link
   to its file, with its title. If the blog does not cover the topic, say so; never fill the gap
   from general knowledge without saying that is what it is.

If the script exits with code 2, AnythingLLM is off: say so in one line and go on with step 3.
A recent article missing from the results usually means `ai-index` has not been run since.
