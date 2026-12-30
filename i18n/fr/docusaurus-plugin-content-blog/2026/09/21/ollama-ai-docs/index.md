---
slug: ollama-ai-docs
title: "ai-translate & ai-summarize : documents confidentiels, traités 100 % en local"
authors: [christophe, claude]
image: /img/v2/ai_doc.webp
mainTag: ai
tags: [ai, ollama, zsh, docker]
date: 2026-09-21
description: "Deux fonctions zsh qui traduisent ou résument un document Word, PDF, PowerPoint ou Excel sans qu'un seul octet ne quitte votre machine — Docling extrait le texte en local, un modèle Ollama local se charge de la traduction ou du résumé. Pensé pour le document que vous ne colleriez jamais dans un traducteur en ligne."
language: fr
ai_assisted: true
series: "Ollama daily use"
updates:
  - date: 2026-12-30
    note: "ai-translate now also translates a quoted sentence or piped output. It uses code-quality by default instead of code-fast; OLLAMA_TRANSLATE_MODEL and OLLAMA_TRANSLATE_LANG change its model and default language."
---

![ai-translate & ai-summarize : documents confidentiels, traités 100 % en local](/img/v2/ai_doc.webp)

<!-- cspell:ignoreCase ai-test ai-commit ai-translate ai-summarize qwen ollama docling zshrc -->

<TLDR>
Cet article ajoute `ai-translate` et `ai-summarize` à la série « Ollama daily use ». Les deux acceptent un fichier `.pdf`, `.docx`, `.pptx`, `.xlsx` ou `.html` — extrait en Markdown par [Docling](/blog/docling) — ou directement un simple fichier `.md`/`.txt` (`ai-translate` accepte aussi une phrase entre guillemets ou une sortie passée par un pipe), puis transmettent le texte au modèle Ollama local pour le traduire ou le condenser en points clés. Tout l'aller-retour reste sur votre machine : aucune API de traduction dans le cloud, aucun document envoyé nulle part. C'est précisément l'intérêt pour un contrat, un document RH, ou tout ce que vous hésiteriez à coller dans Google Translate.
</TLDR>

Je travaille dans un bureau où un `.docx` atterrit dans ma boîte mail en néerlandais, en anglais ou en français. Pour de très bonnes raisons, je dois parfois traduire d'une langue vers une autre.

Quand ce n'est pas confidentiel du tout, le réflexe de tout le monde est d'ouvrir le navigateur, de coller dans un outil de traduction, et d'espérer que personne ne s'offusque du fait qu'un contrat client vient de transiter par les serveurs d'un tiers. Personne ne m'a jamais explicitement dit de ne pas le faire. C'est exactement le genre de chose pour lequel vous ne devriez pas avoir besoin d'une autorisation.

<!-- truncate -->

## Démo — ai-translate {#demo--ai-translate}

Traduction d'un contrat depuis n'importe quelle langue vers le français :

<Terminal source="./files/terminal_translate_french.txt" typewriter />

Et le même vers le néerlandais :

<Terminal source="./files/terminal_translate_dutch.txt" typewriter />

C'est un contrat de prestation fictif, converti depuis `.docx` et traduit en français/néerlandais, avec chaque titre et chaque terme en gras intact — le genre de document que je ne collerais vraiment pas dans un traducteur en ligne.

Voici le même document, pour que vous puissiez l'essayer avant d'adapter l'une ou l'autre fonction à vos propres fichiers :

<DownloadButton file={require("./files/contract.docx").default} label="contract.docx — le document source" title="Télécharger le contrat de prestation fictif utilisé dans cette démo" />

## Démo — une phrase ou une sortie dans un pipe {#demo--a-sentence-or-piped-output}

Tout ce qui mérite d'être traduit n'est pas un document. Une phrase entre guillemets fonctionne aussi, avec la langue cible juste après :

<Terminal source="./files/terminal_translate_text.txt" typewriter />

La sortie de n'importe quelle autre commande également. Ici, un historique de commits en français rendu lisible pour un relecteur anglophone :

<Terminal source="./files/terminal_translate_pipe.txt" typewriter />

## Démo — ai-summarize {#demo--ai-summarize}

Le même contrat, condensé en quatre points clés plutôt que traduit :

<Terminal source="./files/terminal_summarize.txt" typewriter />

Délais de livraison, conditions de paiement, clause de résiliation et quelles parties de l'accord-cadre sont remplacées — les quatre points qui comptent, extraits sans lire le document complet.

## Réutiliser Docling pour l'extraction {#reusing-docling-for-extraction}

Les deux fonctions ci-dessous partagent une même tâche avant même de parler à Ollama : transformer un document en texte brut. J'ai déjà construit cette brique dans [mon article sur Docling](/blog/docling) — `docling-convert file.docx` produit `file.md` en local, avec accélération GPU si vous l'avez configuré ainsi. Plutôt que de dupliquer cette logique deux fois, elle vit dans un petit helper :

Pas besoin de copier quoi que ce soit pour l'instant : les fichiers `.zsh` montrés dans cet article sont là pour être lus, et [L'installer](#installing-it) à la fin les crée tous dans `~/.zsh/fns/` pour vous.

<Snippet filename="~/.zsh/fns/_ai-docs.zsh" source="./files/_ai-docs.zsh" defaultOpen={true} />

<AlertBox variant="note" title="Les fichiers Markdown et texte sautent complètement la conversion">
Si vous avez déjà un fichier `.md` ou `.txt`, `_ai_extract_text` se contente d'un `cat` — pas d'appel à Docling, pas de dépendance. L'étape de conversion ne s'active que pour les vrais formats bureautiques.
</AlertBox>

<AlertBox variant="caution" title="Pourquoi le subshell autour de docling-convert">
`docling-convert` (issu de l'article précédent) monte le *répertoire courant* dans son container et attend un nom de fichier relatif à celui-ci — il n'a pas été conçu pour résoudre un path absolu quelconque. `( cd "$dir" && docling-convert "$filename" )` l'exécute depuis le dossier du document, dans un subshell, pour que votre répertoire de travail réel reste intact au retour de la fonction.
</AlertBox>

## ai-translate {#ai-translate}

<Snippet filename="~/.zsh/fns/ai-translate.zsh" source="./files/ai-translate.zsh" defaultOpen={true} />

La fonction accepte trois types d'entrée : un fichier, qui passe par l'extraction ci-dessus, la sortie d'une autre commande, ou une phrase entre guillemets. Un nom qui ressemble à un fichier mais qui n'existe pas s'arrête sur `file not found` au lieu d'être traduit.

Elle demande ensuite au modèle de traduire vers la langue passée en dernier argument (le français par défaut — celle dont j'ai le plus souvent besoin), avec une instruction explicite de préserver la structure Markdown pour que titres, listes et tableaux survivent à l'aller-retour au lieu de s'effondrer en un mur de texte.

Écrivez la langue en toutes lettres, `Dutch` plutôt que `nl`. Si le français n'est pas votre cible habituelle, changez la valeur par défaut dans `~/.zshrc` :

```zsh title="~/.zshrc"
export OLLAMA_TRANSLATE_LANG=English
```

## ai-summarize {#ai-summarize}

<Snippet filename="~/.zsh/fns/ai-summarize.zsh" source="./files/ai-summarize.zsh" defaultOpen={true} />

Même étape d'extraction, prompt différent : un nombre fixe de points clés (5 par défaut), avec la consigne explicite de privilégier décisions, chiffres, échéances et actions à mener plutôt qu'une description générique — et de répondre dans la langue du document source, au lieu de basculer silencieusement vers l'anglais.

## Enregistrées dans le menu ai {#registered-in-the-ai-menu}

Deux lignes — `AI_COMMANDS[translate]=...` et `AI_COMMANDS[summarize]=...` — et les deux sont accessibles via `ai translate` / `ai summarize`, ou directement via `ai-translate` / `ai-summarize`, aux côtés de toutes les autres fonctions de cette série.

Les deux fonctions appellent `_ollama_query` et s'enregistrent dans `AI_COMMANDS`, qui vivent dans la fondation commune `_ollama.zsh` introduite dans <Link to="/blog/ollama-test-generator">ai-test</Link>. Si vous avez déjà suivi un article précédent de cette série, elle est déjà dans `~/.zsh/fns/` et chargée par votre autoloader — rien de plus à faire. Vous commencez ici ? C'est l'un des fichiers créés dans [L'installer](#installing-it) plus bas.

Le modèle et son effort de raisonnement se règlent une fois pour toute la série. `OLLAMA_MODEL` choisit le modèle — `code-fast` s'il n'est pas défini, un nom que vous <Link to="/blog/ollama-modelfiles">créez vous-même avec un Modelfile</Link> ou que vous remplacez par n'importe quel modèle de `ollama list` — et `OLLAMA_THINK` achète davantage de raisonnement, au prix de la vitesse, quand une question le mérite. Chaque réponse commence par un bref rappel des deux. Les détails sont dans <Link to="/blog/ollama-test-generator#model-and-reasoning">quel modèle répond, et à quel point il réfléchit</Link>.

```bash
OLLAMA_THINK=xhigh ai-summarize contract.docx
```

`ai-translate` est l'exception : il utilise `code-quality` quand `OLLAMA_MODEL` n'est pas défini, parce que `code-fast` est entraîné pour le code et fait plus d'erreurs sur de la prose. `OLLAMA_TRANSLATE_MODEL` change le modèle pour les traductions uniquement, et l'emporte sur `OLLAMA_MODEL`. Si vous n'avez créé que `code-fast` jusqu'ici, mettez ce nom — sinon Ollama répond `model 'code-quality' not found` :

```bash
OLLAMA_TRANSLATE_MODEL=code-fast ai-translate contract.docx Dutch
```

<AlertBox variant="tip" title="Docling et Ollama ne doivent pas être sur la même machine">

`docling-convert` s'exécute toujours en local, sans GPU nécessaire — convertir un document en Markdown fonctionne sur n'importe quel portable. Traduire ou résumer réclame en revanche un serveur Ollama accessible quelque part : les deux fonctions se connectent à `OLLAMA_HOST`, la même configuration que dans <Link to="/blog/accessing-ollama-across-your-local-network">accéder à Ollama depuis votre réseau local</Link> — un LAN partagé, ou un VPN/tunnel entre deux réseaux distincts.

```mermaid
flowchart TD
    subgraph C["💻 Your computer"]
        F["📄 .docx / .pdf / …"] --> D["🐳 docling-convert"]
        D --> T["📝 plain text (.md)"]
    end

    subgraph S["🧠 Ollama server"]
        O["Ollama"]
    end

    T -->|OLLAMA_HOST| O
    O -->|"translated / summarized,\nback on your computer"| R["✅ result"]

    style D fill:#4a90d9,color:#fff
    style O fill:#27ae60,color:#fff
```

</AlertBox>

## À retenir {#key-takeaways}

<StepsCard
  variant="remember"
  title="ai-translate / ai-summarize : référence rapide"
  steps={[
    { content: "**Extraction partagée** — `_ai_extract_text` dans `_ai-docs.zsh`, réutilisée par les deux fonctions" },
    { content: "**Docling pour les formats bureautiques** — `.pdf`/`.docx`/`.pptx`/`.xlsx`/`.html` passent d'abord par `docling-convert`" },
    { content: "**Markdown/texte sans conversion** — les fichiers `.md`/`.txt` sont lus directement" },
    { content: "**Phrases et pipes aussi** — `ai-translate \"some text\" English`, ou `git log -3 | ai-translate English`" },
    { content: "**Rien ne quitte la machine** — extraction et traduction/résumé tournent en local, de bout en bout" },
    { content: "**S'enregistre dans `ai`** — accessible via `ai translate` et `ai summarize`" }
  ]}
/>

## L'installer {#installing-it}

Tout tourne sur votre machine : zsh, `curl` et `jq` (qui construit la requête envoyée à Ollama), et un serveur Ollama accessible — voyez <Link to="/blog/ollama-installation">installer Ollama</Link> si vous n'en avez pas encore. Pour les fichiers `.pdf`, `.docx`, `.pptx`, `.xlsx` et `.html`, il vous faut aussi `docling-convert`, issu de <Link to="/blog/docling">mon article sur Docling</Link>.

**1. Créez les fichiers.** Chaque fonction de cette série vit dans son propre fichier dans `~/.zsh/fns/`. La commande ci-dessous crée ce dossier et les quatre fichiers d'un coup — ou téléchargez le ZIP, ou créez chaque fichier à la main et collez son contenu. `_ollama.zsh` est la fondation partagée par toute la série : si un article précédent vous l'a déjà donnée, la copie ici est le même fichier.

<ProjectSetup folderName="~/.zsh/fns">
  <Snippet filename="_ollama.zsh" source="./files/_ollama.zsh" defaultOpen={false} />
  <Snippet filename="_ai-docs.zsh" source="./files/_ai-docs.zsh" defaultOpen={false} />
  <Snippet filename="ai-translate.zsh" source="./files/ai-translate.zsh" defaultOpen={false} />
  <Snippet filename="ai-summarize.zsh" source="./files/ai-summarize.zsh" defaultOpen={false} />
</ProjectSetup>

**2. Chargez le dossier depuis `~/.zshrc`.** Déjà fait si vous avez suivi un article précédent de cette série. Sinon, ajoutez ces lignes à la fin de `~/.zshrc` — elles sourcent chaque fichier `.zsh` du dossier, donc la prochaine fonction que vous ajouterez ne demandera aucun changement ici :

```zsh title="~/.zshrc"
for fn_file in ~/.zsh/fns/*.zsh; do
  source "$fn_file"
done
```

**3. Ouvrez un nouveau terminal** (ou lancez `exec zsh` dans celui en cours), puis vérifiez que le shell connaît les nouvelles fonctions :

```zsh
type ai-translate ai-summarize
```

`ai-translate is a shell function from …/ai-translate.zsh` signifie que vous êtes prêt. `ai-translate not found` signifie que l'étape 2 manque.

## Conclusion {#conclusion}

Ici, la vraie histoire de confidentialité n'est ni une politique ni une promesse — c'est une architecture. Un document entre, Docling le transforme en texte sans appel réseau, Ollama traite ce texte sans appel réseau, et le résultat atterrit dans mon terminal. Aucune étape de cette chaîne ne demande de « faire confiance au fournisseur », et c'est exactement ce qui la rend utilisable pour les documents que je n'aurais jamais risqués sur un outil cloud. Entre ça, `ai-ci` pour les pipelines, `ai-standup` pour le récap du matin et le reste de cette série, le modèle local que je faisais déjà tourner pour d'autres raisons trouve sans cesse une chose de plus à faire, discrètement, en arrière-plan, sans rien me demander d'autre qu'un chemin de fichier.
