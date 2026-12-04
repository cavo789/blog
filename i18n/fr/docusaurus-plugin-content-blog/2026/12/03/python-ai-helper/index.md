---
slug: python-ai-helper
title: Documenter et tester automatiquement vos scripts Python
description: "Un agent dockerisé qui lit un fichier Python, écrit une vraie docstring, génère un fichier pytest et l'exécute dans la foulée — le tout via un modèle Ollama local, sans qu'une ligne de code ne quitte la machine."
authors: [christophe]
mainTag: Python
tags: [ai, python, ollama, docker, tests]
image: /img/v2/python-ai-helper.webp
date: 2026-12-03
---

![Documenter et tester automatiquement vos scripts Python](/img/v2/python-ai-helper.webp)

<TLDR>
`ai-agent` est un petit programme Python packagé sous forme d'image Docker. Pointez-le vers un dossier ou un seul fichier `.py` : pour chaque script, il demande une docstring de module à un modèle Ollama local, écrit un fichier pytest dans `tests/` et l'exécute immédiatement. Rien ne quitte votre machine, les fichiers restent à vous, et le container tourne en lecture seule. Le test généré est un premier jet à relire, pas un verdict sur votre code.
</TLDR>

J'ai des scripts Python éparpillés dans plusieurs projets, sans docstring et sans test — écrits vite, jamais relus, et chaque fois que j'en rouvre un des mois plus tard, je dois tout relire pour me souvenir de ce qu'il fait. Écrire la docstring à la main est rapide pour un fichier ; pour le quarantième script d'un projet dont j'ai hérité, beaucoup moins.

À la fin de cet article, un seul `make run` documentera et testera tout un dossier de scripts Python, en utilisant le modèle Ollama qui tourne déjà sur votre machine.

<!-- truncate -->

<QuickJump
  links={[
    { label: "Le voir à l'œuvre", to: "#what-ai-agent-does-for-you" },
    { label: "Récupérer les fichiers et construire l'image", to: "#build-the-image" },
    { label: "L'exécuter sur votre projet", to: "#run-it-on-your-own-project" },
  ]}
/>

## Ce que ai-agent fait pour vous {#what-ai-agent-does-for-you}

Ici, l'agent tourne sur un dossier contenant un seul script, `helper.py` : cinq utilitaires de manipulation de fichiers, aucune docstring, aucun test.

<Terminal source="./files/terminal_run.txt" typewriter />

Trois choses se sont produites en moins de quatre secondes. Une docstring a été écrite en haut de `helper.py` — les trois premières lignes ci-dessous sont nouvelles, tout le reste est le code d'origine :

<Snippet filename="helper.py" source="./files/helper.py" defaultOpen={false} />

Un fichier `tests/test_helper.py` a été créé à côté, un test par fonction, travaillant sur de vrais fichiers dans le dossier `tmp_path` de pytest :

<Snippet filename="tests/test_helper.py" source="./files/tests/test_helper.py" defaultOpen={false} />

Et pytest l'a exécuté : cinq tests, tous au vert.

<AlertBox variant="caution" title="Relisez le test généré avant de lui faire confiance">
Une assertion qui échoue ne veut pas forcément dire que votre code est cassé — le modèle peut se tromper sur une valeur attendue. Une assertion qui passe ne veut pas dire grand-chose non plus si le test vérifie seulement qu'une clé existe. Traitez un test généré comme la pull request d'un collègue junior : relisez-la avant de vous appuyer dessus.
</AlertBox>

## Pourquoi ça fonctionne {#why-it-works}

- **Un container, un appel au modèle par tâche.** Pas de plugin d'IDE, pas de clé d'API, pas de compte : l'agent parle à l'instance Ollama que vous faites déjà tourner, donc votre code ne quitte jamais la machine.
- **La docstring est insérée, pas réécrite.** La source est parsée en arbre syntaxique et la docstring est ajoutée comme première instruction — le modèle n'a jamais l'occasion d'« améliorer » vos fonctions.
- **Les tests sont exécutés, pas seulement écrits.** Un fichier de test qui ne s'importe même pas est détecté sur-le-champ, pendant que vous avez encore le contexte en tête.
- **On peut le lancer deux fois sans risque.** Les fichiers qui ont déjà une docstring ou un fichier de test sont ignorés, sauf si vous demandez explicitement de les régénérer : relancer sur un projet à moitié traité ne coûte que les fichiers manquants.
- **Il ne peut pas tout casser.** Le container tourne avec un système de fichiers en lecture seule et votre propre identifiant utilisateur : tout ce qu'il écrit vous appartient, et il ne peut écrire que dans le dossier que vous lui confiez.

## Construire l'image {#build-the-image}

L'image n'est pas publiée sur Docker Hub : vous la construisez une fois, en local, à partir des fichiers ci-dessous. Il vous faut Docker, `make`, et Ollama à l'écoute sur le port `11434` de votre machine — j'ai déjà parlé de <Link to="/blog/ollama-installation">installing Ollama as a Docker container</Link>.

Téléchargez le modèle utilisé par défaut par l'agent (environ 4,7 Go). La commande suppose qu'Ollama tourne dans un container nommé `ollama` ; avec une installation native, supprimez simplement `docker exec -it ollama` :

<Terminal source="./files/terminal_pull.txt" />

Créez ensuite le projet. Utilisez le bouton **Script** pour créer tous les fichiers en un seul copier-coller, ou **ZIP** pour les télécharger :

<ProjectSetup folderName="/tmp/ai-agent">
  <Guideline>Run 'make build' in the ai-agent folder to build the cavo789/ai-agent:latest image.</Guideline>
  <Snippet filename="makefile" source="./files/makefile" />
  <Snippet filename="Dockerfile" source="./files/Dockerfile" defaultOpen={false} />
  <Snippet filename="pyproject.toml" source="./files/pyproject.toml" defaultOpen={false} />
  <Snippet filename="compose.yaml" source="./files/compose.yaml" defaultOpen={false} />
  <Snippet filename="agent.yaml" source="./files/agent.yaml" defaultOpen={false} />
  <Snippet filename="src/main.py" source="./files/src/main.py" defaultOpen={false} />
  <Snippet filename="src/core/llm.py" source="./files/src/core/llm.py" defaultOpen={false} />
  <Snippet filename="src/core/docstring.py" source="./files/src/core/docstring.py" defaultOpen={false} />
  <Snippet filename="src/core/logger.py" source="./files/src/core/logger.py" defaultOpen={false} />
  <Snippet filename="src/tasks/unit_test.py" source="./files/src/tasks/unit_test.py" defaultOpen={false} />
</ProjectSetup>

Construisez l'image :

<Terminal source="./files/terminal_build.txt" />

`make build` transmet vos identifiants d'utilisateur et de groupe au build, pour que l'utilisateur dans l'image corresponde au vôtre.

## L'exécuter sur votre propre projet {#run-it-on-your-own-project}

<Vars project="/home/me/dev/my-project" />

Depuis le dossier `ai-agent`, donnez à `make run` un chemin **absolu** — un projet entier, un seul fichier, ou un projet avec un modèle plus léger :

<Terminal source="./files/terminal_make_run.txt" />

`make run` active tout : docstring, génération des tests et exécution des tests. Quand la cible est un fichier, seul son dossier est monté dans le container et seul ce fichier est traité.

L'agent parcourt le dossier récursivement et ignore deux types de fichiers : tout ce qui se trouve dans un dossier `tests/`, et tout fichier nommé `main.py`. Les tests générés atterrissent dans un dossier `tests/` **à côté** de chaque script.

### Relancer la commande {#running-it-again}

Lancez la même commande une seconde fois et rien n'est envoyé au modèle : la docstring et le fichier de test sont déjà là.

<Terminal source="./files/terminal_rerun.txt" />

C'est ce qui le rend utilisable sur un gros projet : traitez-le dossier par dossier, supprimez un fichier de test qui ne vous plaît pas, et la prochaine exécution ne régénérera que celui-là.

### Scripts avec des imports tiers {#scripts-with-third-party-imports}

Les tests tournent dans l'image de l'agent, qui ne contient que les dépendances de l'agent lui-même. Un script qui importe `pandas` (ou n'importe quel package installé par votre projet) obtient quand même sa docstring et son fichier de test, mais pytest s'arrête à la collecte avec `ModuleNotFoundError: No module named 'pandas'`. Pour ce genre de projet, lancez sans `--run-tests` (voir plus bas) et exécutez les tests générés dans l'environnement de votre projet.

### Sans make {#without-make}

Pour lancer l'image à la main, placez-vous (`cd`) dans le projet à traiter et appelez `docker run` directement — c'est exactement ce que `make run` fait pour vous :

<Terminal source="./files/terminal_docker_run.txt" />

Retirez `--tests --run-tests` pour n'obtenir que les docstrings, retirez `--docstring` pour n'obtenir que les tests, et ajoutez `--force` pour régénérer une docstring ou un fichier de test qui existe déjà.

## Sous le capot (passez votre chemin si vous voulez juste l'utiliser) {#under-the-hood-skip-this-if-you-just-want-to-use-it}

### Le pipeline {#the-pipeline}

`src/main.py` construit la liste des fichiers, puis exécute deux tâches indépendantes sur chacun :

1. **Docstring** (`src/core/docstring.py`) — le fichier est parsé avec [LibCST](https://libcst.readthedocs.io/), un arbre syntaxique concret qui conserve les commentaires et le formatage. Si le module commence déjà par une chaîne littérale, le fichier est ignoré. Sinon, on demande au modèle une description en deux phrases, tout code qu'il glisserait malgré tout est supprimé, et le résultat est inséré comme première instruction. Le fichier entier passe ensuite par `ruff format`.
2. **Tests** (`src/tasks/unit_test.py`) — le modèle reçoit le code avec deux consignes : l'importer via `from <module> import *`, et privilégier les fixtures pytest comme `tmp_path` plutôt que `unittest.mock`. La réponse est écrite dans `tests/test_<module>.py`, nettoyée avec `ruff format` et `ruff check --fix`, puis exécutée par pytest avec le dossier du script dans `PYTHONPATH`, pour que l'import se résolve.

`src/core/llm.py` est le seul fichier qui parle à Ollama : un appel non streamé à `/api/generate`, température `0.0` pour la sortie la plus déterministe possible, et extraction du premier bloc de code de la réponse.

Deux limites découlent directement de ce choix de conception. La docstring est une docstring de **module** : les fonctions et les classes n'en reçoivent pas. Et à cause de `ruff format`, un fichier qui n'était pas formaté avec Ruff auparavant affichera des changements de formatage dans son diff, en plus de la docstring.

### Les flags de `docker run` {#the-docker-run-flags}

| Flag | Pourquoi il est là |
| --- | --- |
| `--rm` | Supprime le container à la fin de l'exécution. |
| `-v "$PWD:/app/project"` | Monte votre projet dans le container. Le code de l'agent vit dans `/app/src`, votre projet doit donc aller ailleurs. |
| `--user "$(id -u):$(id -g)"` | Tourne sous votre identité, pour que les fichiers générés vous appartiennent et pas à `root`. |
| `--read-only` + `--tmpfs /tmp` | Le système de fichiers du container est en lecture seule ; seuls `/tmp` (les logs) et votre projet monté sont accessibles en écriture. |
| `--add-host=host.docker.internal:host-gateway` | Permet au container de joindre Ollama sur votre machine via le nom `host.docker.internal`. |
| `--path` | Dossier ou fichier à traiter, tel que vu **depuis l'intérieur** du container. |
| `--docstring`, `--tests`, `--run-tests` | Les trois tâches, chacune optionnelle. |
| `--model` | Le modèle Ollama à utiliser ; `qwen2.5-coder:7b` si omis. |
| `--force` | Régénère les docstrings et les fichiers de test existants. |

Pour voir les modèles dont dispose votre instance Ollama :

<Terminal source="./files/terminal_models.txt" />

### `agent.yaml` et `make compose-run` {#agentyaml-and-make-compose-run}

`make compose-run` est le mode à utiliser quand vous travaillez **sur l'agent lui-même** : `compose.yaml` monte `src/` et `agent.yaml` en lecture seule dans le container, donc une modification du code Python est prise en compte à l'exécution suivante sans reconstruire l'image.

`agent.yaml` contient les valeurs par défaut — modèle, verbosité, URL d'Ollama, et quelles tâches exécuter. Une tâche activée là s'exécute même si son flag en ligne de commande est absent ; les flags peuvent seulement **ajouter** des tâches, pas en retirer. Le simple `make run` ne lit pas ce fichier, puisqu'il n'est pas copié dans l'image.

## Conclusion {#conclusion}

Une docstring et un fichier de test pour un script qui n'avait ni l'un ni l'autre, le temps de taper `make run` — c'est toute la valeur de l'outil, et il ne prétend pas faire plus. Le modèle se trompera parfois sur une assertion, et ce n'est pas grave : corriger une mauvaise assertion reste plus rapide que d'écrire un fichier de test en partant d'une page blanche. Même idée que le reste de l'outillage local-Ollama de ce blog : un premier jet rapide et privé, relu avant d'être validé, jamais un remplacement de la lecture de votre propre code.

Si vous préférez rester dans votre shell, <Link to="/blog/ollama-test-generator">ai-test</Link> prend l'autre chemin : une fonction zsh qui génère uniquement les tests manquants pour un fichier Bash, PHP ou Python, sans image à construire.
