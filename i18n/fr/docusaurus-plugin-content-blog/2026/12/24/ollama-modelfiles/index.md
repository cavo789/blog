---
slug: ollama-modelfiles
title: "Ollama Modelfiles : donnez un nom stable à chaque rôle, changez le LLM derrière"
authors: [christophe, claude]
image: /img/v2/modelfiles.webp
mainTag: ollama
tags: [ai, ollama, docker]
date: 2026-12-24
description: "Un Modelfile transforme un LLM en rôle nommé. Mes scripts appellent code-fast, code-quality et task-tiny, jamais un modèle précis : je peux changer de LLM en modifiant une seule ligne FROM. Trois Modelfiles prêts à l'emploi, comment les créer (Docker inclus), deux pièges, et une routine de mise à jour trimestrielle."
language: fr
ai_assisted: true
series: "Ollama daily use"
---

![Ollama Modelfiles : donnez un nom stable à chaque rôle, changez le LLM derrière](/img/v2/modelfiles.webp)

<!-- cspell:ignoreCase modelfile modelfiles qwen ollama num_ctx num_gpu top_k top_p webui muse-glimmer inkling -->

<TLDR>
Un Modelfile est un petit fichier texte, proche d'un Dockerfile, qui donne à un LLM un nom, des instructions permanentes et des réglages. J'en garde trois : `code-fast` pour le travail quotidien, `code-quality` pour les questions difficiles, `task-tiny` pour les tâches de fond. Mes fonctions zsh, Open WebUI et mes appels API n'utilisent que ces noms : un meilleur LLM, c'est une ligne `FROM` à changer et un `ollama create` à relancer — aucun de mes outils ne bouge.
</TLDR>

Mes scripts appelaient `qwen3-coder:30b`. À chaque sortie d'un meilleur modèle, je devais traquer ce nom partout : fonctions zsh, extensions VS Code, Open WebUI. Et les mêmes instructions et les mêmes réglages devaient être répétés à chacun de ces endroits.

Un Modelfile règle ça : il donne un nom stable à un **rôle**. Mes outils appellent `code-fast`, jamais un LLM précis, donc je peux changer de LLM sans toucher à un seul script.

<!-- truncate -->

## Trois noms, trois rôles {#three-names-three-roles}

Voici ce que voient mes outils :

| Nom | LLM actuel | Rôle |
| --- | --- | --- |
| `code-fast` | `qwen3-coder:30b` | Travail quotidien : message de commit, regex, question rapide. Environ 148 tokens/s |
| `code-quality` | `muse-glimmer-1.5:30b-q4_K` | Questions difficiles : architecture, bug subtil, revue de code. Il raisonne avant de répondre |
| `task-tiny` | `qwen2.5-coder:3b` | Tâches de fond : titres et tags des conversations Open WebUI. Je ne le choisis jamais moi-même |

La deuxième colonne est la seule qui change avec le temps. La première est écrite dans mes scripts, et elle n'a pas bougé depuis des mois.

Et voilà comment je les utilise — Ollama tourne dans un container sur ma machine, donc chaque appel passe par `docker exec`, et le nom est tout ce qu'il y a à savoir :

<Terminal source="./files/terminal_use.txt" wrap={true} />

Une revue fonctionne pareil, avec `code-quality`. Voici une petite modification d'un script de nettoyage de sauvegardes — il supprime maintenant les vieilles archives au lieu de seulement les lister :

<Terminal source="./files/terminal_demo_diff.txt" />

Le diff arrive par un pipe, d'où le `-i` sans `-t` : avec un pipe sur stdin, `-t` fait refuser Docker avec `the input device is not a TTY`. `--hidethinking` garde le raisonnement du modèle hors de l'écran et n'affiche que la réponse — environ une minute et demie ici :

<Terminal source="./files/terminal_review.txt" wrap={true} />

Cinq problèmes classés par gravité, pas de section résumé, pas de reformulation du code : c'est le prompt `SYSTEM` du Modelfile `code-quality` à l'œuvre.

## Ce qu'est un Modelfile {#what-a-modelfile-is}

Un petit fichier texte qui ressemble à un Dockerfile. Trois instructions suffisent :

| Instruction | Rôle |
| --- | --- |
| `FROM` | le LLM de départ |
| `SYSTEM` | les instructions permanentes : le rôle, le ton, ce qu'il ne faut pas faire |
| `PARAMETER` | les réglages : température, taille du contexte… |

Deux choses que ce n'est **pas** :

- **Pas de l'entraînement.** Le LLM reste exactement le même ; vous ne faites que l'emballer dans des instructions et des réglages.
- **Pas une copie.** Créer un modèle ne duplique pas les poids : Ollama réutilise ceux du modèle de départ, donc ça ne prend quasiment pas de place sur le disque.

## Pourquoi trois modèles {#why-three-models}

Aucun modèle n'est rapide, très bon et minuscule à la fois, donc chaque rôle reçoit le LLM qui lui convient.

La mémoire de la carte graphique compte aussi. Sur ma carte de 24 Go, `code-fast` (18 Go) et `task-tiny` (2,3 Go) restent chargés ensemble. `code-quality` cohabite avec `task-tiny`, mais pas avec `code-fast` : Ollama échange l'un contre l'autre, ce qui prend quelques secondes.

## Les trois Modelfiles {#the-three-modelfiles}

Les trois vivent dans un même dossier. Téléchargez-les, ou copiez-les ci-dessous :

<ProjectSetup folderName="~/tools/modelfiles">
  <Guideline>
    Téléchargez chaque LLM nommé sur une ligne `FROM`, puis enregistrez les trois noms — voir *Comment les créer* plus bas pour les commandes `docker exec`.
  </Guideline>

  <Snippet filename="fast.Modelfile" source="./files/fast.Modelfile" />
  <Snippet filename="quality.Modelfile" source="./files/quality.Modelfile" />
  <Snippet filename="task.Modelfile" source="./files/task.Modelfile" />
</ProjectSetup>

### `code-fast` : des réponses stables et courtes {#code-fast-stable-short-answers}

Une température basse donne des réponses plus cohérentes, exactement ce que je veux pour un message de commit. Le prompt `SYSTEM` supprime le préambule et, quand on demande un message de commit, fait sortir le message et rien d'autre.

Ce LLM ne raisonne pas, et c'est voulu : un Modelfile ne peut pas désactiver le raisonnement (voir le deuxième piège plus bas).

### `code-quality` : le relecteur {#code-quality-the-reviewer}

- Le prompt `SYSTEM` garde les revues courtes : uniquement de vrais problèmes, classés par gravité, pas de section résumé.
- Pas de réglages d'échantillonnage : je garde ceux choisis par l'éditeur du LLM, hérités via `FROM`.
- Le contexte est deux fois plus grand que celui de `code-fast`, pour relire de gros fichiers.
- Ce LLM exige Ollama 0.40.25 ou plus récent.

Le niveau de raisonnement n'est pas dans le Modelfile : il se choisit à chaque appel API avec `think`. Mes fonctions zsh l'exposent via `OLLAMA_THINK` — voir <Link to="/blog/ollama-test-generator#model-and-reasoning">quel modèle répond, et à quel point il réfléchit</Link>.

### `task-tiny` : petit volontairement {#task-tiny-small-on-purpose}

Passer d'un contexte de 32768 à 4096 fait descendre la mémoire utilisée de 3,7 à 2,3 Go.

<AlertBox variant="caution" title="Un texte trop long est coupé sans prévenir">
Avec un contexte de 4096, tout ce qui dépasse est **tronqué silencieusement**. `task-tiny` convient pour un titre de conversation ; ne l'utilisez jamais pour résumer un article.
</AlertBox>

## Comment les créer {#creating-them}

Ollama tourne dans Docker, comme dans mon <Link to="/blog/ollama-installation">article d'installation</Link>, donc `ollama create` lit le Modelfile depuis l'*intérieur* du container. Je monte mon dossier dans `compose.yaml` :

```yaml title="compose.yaml"
    volumes:
      - ./modelfiles:/modelfiles:ro
```

Ensuite un `pull` pour le LLM de base, un `create` pour le nom, et `ollama list` pour le voir :

<Terminal source="./files/terminal_create.txt" />

Même chose pour les deux autres, avec `quality.Modelfile` et `task.Modelfile`.

<AlertBox variant="tip" title="Moins de 24 Go sur votre carte ?">
Gardez les mêmes noms et choisissez un LLM plus petit sur la ligne `FROM`. Par exemple, `qwen2.5-coder:7b` pèse 4,7 Go et `qwen2.5-coder:3b` 1,9 Go. Comptez un peu plus que la taille du fichier, à cause du contexte.
</AlertBox>

Pour vérifier ce que contient réellement un modèle : `docker exec -it ollama ollama show code-fast --modelfile`.

## Comment les utiliser {#using-them}

- **Dans mes fonctions zsh :** `export OLLAMA_MODEL="code-quality"` dans `~/.zshrc`. Chaque fonction `ai-*` de la série, à partir de <Link to="/blog/ollama-test-generator">ai-test</Link>, passe par cette variable.
- **Dans Open WebUI :** les trois noms apparaissent dans la liste des modèles. `TASK_MODEL=task-tiny` confie les titres et les tags au petit modèle — voir mon <Link to="/blog/open-webui-advanced">article Open WebUI avancé</Link>.
- **Via l'API :** `"model": "code-fast"`, rien d'autre.

## Deux pièges {#two-traps}

1. **Ne forcez pas `num_gpu`.** Ça ressemble à un moyen de « tout mettre sur la carte graphique ». Sous WSL2, Ollama affiche alors 100 % GPU alors qu'une partie du modèle déborde en réalité dans la RAM : 22,8 tokens/s au lieu de 49 (avec le LLM que j'utilisais à l'époque). Laissez Ollama faire le calcul.
2. **`PARAMETER think` n'existe pas.** Ollama rejette le fichier avec `unknown parameter 'think'`. Si vous voulez un modèle qui répond tout de suite, choisissez un LLM qui ne raisonne pas.

## Pourquoi les revoir chaque trimestre {#why-review-them-every-quarter}

Les modèles évoluent vite. Ce que j'ai mesuré sur trois mois :

- **Le LLM derrière `code-quality` a changé deux fois :** `qwen3.6` puis `qwen3.8` en septembre, `muse-glimmer-1.5` en décembre. Sur mon exercice de code le plus difficile, le dernier passe 39 tests sur 39, contre 31 pour le précédent. Le nom `code-quality` n'a pas bougé.
- **Un modèle écarté peut revenir.** `inkling-2-mini` obtenait 3/39 début décembre, puis 39/39 moins de trois semaines plus tard, après une mise à jour.
- **Mettre Ollama à jour suffit parfois.** Avec le même LLM, `code-quality` est passé de 58 à 72,5 tokens/s entre deux versions d'Ollama.

Ces scores viennent d'un petit jeu de tests personnels sur ma machine. Ils m'aident à choisir ; ce n'est pas un classement général.

Trop souvent, et vous passez votre temps à tester. Trop rarement, et vous ratez des améliorations gratuites. Une fois par trimestre, c'est mon équilibre.

Mes Modelfiles actuels vivent dans mon [repository stack_ollama](https://github.com/cavo789/stack_ollama/), que je mets à jour dès qu'un meilleur LLM gagne sa place — souvent plus d'une fois par trimestre. Si vous préférez ne pas faire les comparaisons vous-même, partez de là.

## Comment les mettre à jour {#how-to-update-them}

1. **Mettez Ollama à jour.** Les nouveaux LLM exigent souvent une version récente.
2. **Retéléchargez les LLM de base** — ils sont parfois republiés sous le même nom — **puis recréez les modèles**. `ollama pull` seul ne change pas `code-fast` : il faut relancer `ollama create`.

   <Terminal source="./files/terminal_update.txt" />

3. **Cherchez un candidat** sur [ollama.com/search?o=newest](https://ollama.com/search?o=newest). Il doit tenir entièrement dans la mémoire de la carte.
4. **Comparez-le à l'actuel**, toujours avec les mêmes questions, tirées de votre travail réel : un message de commit, un bug connu, une revue. Notez la qualité et la durée.
5. **Vérifiez avec `docker exec -it ollama ollama ps`** que la colonne `PROCESSOR` indique `100% GPU`.
6. **S'il est meilleur, changez la ligne `FROM`** et relancez `ollama create`. Rien d'autre à modifier.
7. **Gardez l'ancien LLM quelques jours**, puis supprimez-le avec `docker exec -it ollama ollama rm <model>`.

Mettez un rappel dans votre agenda, gardez les Modelfiles dans Git, et notez en commentaire pourquoi ce LLM a été choisi. Trois mois plus tard, personne ne s'en souvient.

<StepsCard
  variant="remember"
  title="Aide-mémoire"
  steps={[
    { content: "`docker exec -it ollama ollama create <name> -f /modelfiles/<file>.Modelfile` — à relancer après tout changement de `FROM` ou tout `pull`" },
    { content: "`docker exec -it ollama ollama show <name> --modelfile` — voir vers quoi pointe un nom" },
    { content: "`docker exec -it ollama ollama ps` — `PROCESSOR` doit afficher `100% GPU`" },
    { content: "Ne définissez jamais `num_gpu` ; `PARAMETER think` n'existe pas" },
  ]}
/>

## Conclusion {#conclusion}

Trois petits fichiers texte, trois noms stables. Le LLM change ; mes outils, non. Pour démarrer, un seul Modelfile suffit : `code-fast`. Ensuite, branchez-le sur n'importe quelle fonction de la série, en commençant par <Link to="/blog/ollama-test-generator">ai-test</Link>.
