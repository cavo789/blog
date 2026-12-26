---
slug: ollama-test-generator
title: "ai-test : générer les tests unitaires manquants depuis votre terminal avec un LLM local"
authors: [christophe, claude]
image: /img/v2/ai_test.webp
mainTag: ai
tags: [ai, ollama, zsh, tests, bash, php, python]
date: 2026-08-03
description: "Transformez votre modèle Ollama local en générateur de tests unitaires à la demande. Une fonction zsh qui lit un fichier Bash, PHP ou Python, détecte si vous avez déjà des tests, affiche uniquement les cas Bats/Pest/Pytest manquants pour une couverture complète, propose de les enregistrer là où le framework les attend, et lance la suite dans un container Docker jetable."
language: fr
ai_assisted: true
series: "Ollama daily use"
blueskyRecordKey: 3ms5sdpk6kk2a
updates:
  - date: 2026-12-26
    note: "Fixed the Docker install command: the Ubuntu package is docker.io, not docker."
---

![ai-test : générer les tests unitaires manquants depuis votre terminal avec un LLM local](/img/v2/ai_test.webp)

<!-- cspell:ignoreCase ai-test ai-commit qwen ollama bats batcat pytest pyproject zshrc dotfiles -->

<TLDR>
`ai-test` transforme votre modèle Ollama local en générateur de tests unitaires à la demande. Pointez-le sur un fichier Bash, PHP ou Python, relisez les tests générés, enregistrez-les si ça vous convient, puis lancez-les immédiatement dans Docker — sans jamais quitter votre terminal. Il supporte Bats (Bash), Pest (PHP) et Pytest (Python).

Cet article ouvre la série **<Link to="/series/ollama-daily-use">Ollama daily use</Link>** : de petits outils qui font d'un LLM local un vrai compagnon de terminal plutôt qu'un onglet de navigateur de plus.
</TLDR>

Arrêtons de faire semblant : on sait tous que les tests unitaires sont nécessaires, et presque personne n'aime les écrire. Il y a toujours une excuse — un délai serré, un script Bash censé n'être que temporaire, l'ennui pur du mocking des dépendances. On se promet de les ajouter plus tard, et *plus tard*, c'est le moment où la dette technique explose en production.

`ai-test` fait le sale boulot à votre place. Pointez-le sur un fichier, récupérez une suite Bats, Pest ou Pytest, lisez-la, enregistrez-la, exécutez-la — depuis le terminal, sur votre machine.

<!-- truncate -->

<QuickJump
  links={[
    { label: "Ce que ai-test fait pour vous", to: "#what-ai-test-does-for-you" },
    { label: "Installation", to: "#installing-it" },
  ]}
/>

## Ce que `ai-test` fait pour vous {#what-ai-test-does-for-you}

Prenez `greet.sh`, un petit script qui demande un prénom et une langue. Une commande, et une suite Bats complète revient — réduite à trois tests ci-dessous, l'exécution réelle en a produit plus de quinze :

<Terminal source="./files/terminal_greet.txt" typewriter />

Voilà tout le propos : une commande, une suite lisible en une minute, deux confirmations, et une exécution verte qui prouve qu'elle n'est pas décorative. Rien n'a été installé pour lancer ces tests, et rien n'a quitté la machine.

## Pourquoi ça fonctionne {#why-it-works}

Quatre idées, et aucune ne vous oblige à lire une ligne de zsh pour l'instant :

- **L'extension décide de tout** — framework, convention de nommage, et emplacement du fichier.
- **Le prompt transporte la structure de votre projet.** Le modèle ne voit jamais un path, juste un bloc de texte ; `ai-test` calcule d'abord la destination, puis dicte comment la suite doit charger le code.
- **Il lit les tests que vous avez déjà** et ne demande que les manques, ajoutés au fichier existant.
- **Il valide dans un container jetable**, pour qu'une suite qui *a l'air* correcte doive prouver qu'elle *passe*.

## Installation {#installing-it}

Deux fichiers à déposer dans `~/.zsh/fns/`, un nouveau shell. D'abord la seule vraie dépendance — `jq`, utilisé pour construire le payload JSON envoyé à Ollama :

<Prerequisite
  name="jq"
  install="sudo apt update && sudo apt install jq -y"
  installOutput={`\nReading package lists... Done\nBuilding dependency tree... Done\n0 upgraded, 1 newly installed, 0 to remove and 0 not upgraded.`}
  check="jq --version"
  checkOutput={`\njq-1.7`}
  typewriter
/>

Il vous faut aussi une instance Ollama accessible quelque part — j'ai déjà parlé de <Link to="/blog/ollama-installation">son installation</Link> et de <Link to="/blog/accessing-ollama-across-your-local-network">son exposition sur mon réseau</Link> ; la mienne tourne dans le vide la plupart du temps, alors pourquoi ne pas la coller sur la seule tâche que je repousse sans arrêt ?

<Details label="Deux outils optionnels : bat et docker (cliquez si vous voulez les détails)">

**`bat`** — si [il](https://github.com/sharkdp/bat) est installé, le code généré est coloré syntaxiquement avant d'arriver dans votre terminal. Sinon, `ai-test` retombe sur une sortie brute. Attention à une bizarrerie Debian/Ubuntu : le nom `bat` était déjà pris par `bacula-console-qt`, donc `apt install bat` installe le binaire sous le nom **`batcat`**. C'est pour ça que le helper `_ai_bat` teste les deux orthographes au lieu de coder `bat` en dur.

<Prerequisite
  name="bat"
  install="sudo apt install bat"
  check="batcat --version"
  checkOutput="bat 0.24.0"
  typewriter
/>

**`docker`** — nécessaire uniquement pour l'étape « lancer la suite maintenant », tout à la fin. `ai-test` saute cette étape avec un message quand `docker` n'est pas dans votre `PATH`.

<Prerequisite
  name="docker"
  install="sudo apt install docker.io"
  check="docker --version"
  checkOutput="Docker version 29.6.2, build dfc4efb"
  typewriter
/>

</Details>

Maintenant les deux fichiers. `_ollama.zsh` contient tout ce que la série partage — le helper de requête, le registre de commandes et le point d'entrée `ai` — tandis que `ai-test.zsh` est la fonction elle-même :

<ProjectSetup folderName="~/.zsh/fns">
  <Snippet filename="_ollama.zsh" source="./files/_ollama.zsh" />
  <Snippet filename="ai-test.zsh" source="./files/ai-test.zsh" />
</ProjectSetup>

Si vous avez déjà mis en place l'autoloader `~/.zsh/fns/` décrit dans <Link to="/blog/ripgrep">mon article sur ripgrep</Link>, c'est terminé : ouvrez un nouveau shell. Sinon, voici ce qu'il faut ajouter à votre `~/.zshrc` :

```bash title="~/.zshrc"
export OLLAMA_MODEL="code-fast"             # optional, this is already the default — see below
export AI_TEST_PHP_IMAGE="php:8.4-cli"      # optional, override to match your project's PHP
export AI_TEST_PY_IMAGE="python:3.14-slim"  # optional, same idea for Python

for fn_file in ~/.zsh/fns/*.zsh; do
  source "$fn_file"
done
```

Les `export` sont placés *au-dessus* de la boucle volontairement : les valeurs par défaut `AI_TEST_*` sont appliquées au moment du `source`, donc tout ce que vous définiriez ensuite arriverait trop tard.

### Quel modèle répond, et à quel point il réfléchit {#model-and-reasoning}

Chaque fonction `ai-*` de la série passe par `_ollama_query`, donc deux variables décident du comportement de toutes à la fois.

**`OLLAMA_MODEL` désigne un rôle, pas un LLM.** Quand elle n'est pas définie, les fonctions utilisent `code-fast`. Ce n'est pas un modèle que vous pouvez télécharger : c'est un nom que j'ai créé depuis un Modelfile, dont la ligne `FROM` pointe vers le vrai LLM. Le jour où un meilleur modèle sort, je change cette ligne et je relance `ollama create` — aucune fonction ne bouge. Je garde deux rôles : `code-fast`, rapide et sans raisonnement, et `code-quality`, qui raisonne. Mon `~/.zshrc` exporte `OLLAMA_MODEL="code-quality"`. Mes trois Modelfiles, et comment je les tiens à jour, sont dans <Link to="/blog/ollama-modelfiles">mon article sur les Modelfiles</Link>.

Vous n'avez pas encore `code-fast`, donc choisissez l'une de ces deux options :

1. **Le créer.** Écrivez un Modelfile de deux lignes pointant vers un modèle adapté à votre carte graphique, puis enregistrez-le sous ce nom :

   ```text title="code-fast.Modelfile"
   FROM qwen2.5-coder:7b
   ```

   ```bash
   ollama create code-fast -f code-fast.Modelfile
   ```

   Si Ollama tourne dans Docker, comme dans mon <Link to="/blog/ollama-installation">article d'installation</Link>, préfixez la commande par `docker exec -it ollama` et rendez le fichier accessible depuis l'intérieur du container.

2. **Utiliser un modèle que vous avez déjà.** Copiez un nom depuis `ollama list` dans votre `~/.zshrc`, au-dessus du loader :

   ```bash
   export OLLAMA_MODEL="qwen2.5-coder:7b"
   ```

<AlertBox variant="caution" title="model 'code-fast' not found">
Si `OLLAMA_MODEL` désigne un modèle qu'Ollama ne connaît pas, la fonction affiche l'erreur d'Ollama sur stderr et s'arrête avec le code de sortie 1 :

```text
ollama: model 'code-fast' not found
```

C'est le message que vous obtenez avant d'avoir créé `code-fast`. Soit vous le créez (option 1), soit vous mettez dans `OLLAMA_MODEL` un nom affiché par `ollama list` (option 2).
</AlertBox>

**`OLLAMA_THINK` règle l'effort de raisonnement.** Certains modèles réfléchissent avant de répondre : utile sur un problème difficile, lent sur tout le reste. Laissé tel quel, mon `code-quality` réfléchit à son niveau maximum, même pour écrire un message de commit. Les fonctions envoient donc `think` à l'API Ollama, avec `false` par défaut :

| Valeur | À utiliser pour |
| --- | --- |
| `false` (défaut), `low` | usage rapide, au quotidien |
| `medium` | un peu plus de réflexion |
| `high`, `xhigh` | le plus profond et le plus lent : bugs difficiles, design, grosses revues |

Les niveaux acceptés dépendent du modèle : `ollama show <model>` les liste. `code-fast` ignore le réglage. Pour l'augmenter le temps d'un seul appel, préfixez la commande — ça marche aussi via le menu :

```bash
OLLAMA_THINK=xhigh ai-test backup.sh
OLLAMA_THINK=xhigh ai
```

Sur ma carte de 24 Go avec `code-quality`, la même question simple a pris 1,7 s avec `false` et 10,5 s avec `xhigh`.

Pour ne jamais avoir à retenir tout ça, chaque fonction affiche un rappel avant la réponse, avec le niveau et le modèle utilisés :

```text
💡 Reasoning: false (model: code-quality). Set it with OLLAMA_THINK:
     false, low   fast, for everyday use (default: false)
     medium       more thinking
     high, xhigh  deepest and slowest: hard bugs, design, big reviews
   e.g. OLLAMA_THINK=xhigh ai-test   (no effect with code-fast)
```

Ça part sur stderr, et seulement quand stderr est un terminal : `ai-test greet.sh > greet.bats` enregistre la réponse et rien d'autre.

### Un seul point d'entrée : `ai` {#one-entry-point-ai}

Ouvrez un nouveau shell et tapez `ai`, sans argument. Plutôt que de devoir vous rappeler comment vous aviez nommé vos fonctions il y a six mois, vous obtenez un sélecteur `fzf` qui liste chaque commande enregistrée — aujourd'hui juste `test`, demain tout ce que la série ajoutera :

![ai-test](./images/ai-test.gif)

Choisissez-en une et elle s'exécute. Si vous savez déjà ce que vous voulez, `ai test greet.sh` part directement vers `ai-test` et saute complètement le menu — les deux formes sont équivalentes, l'une se découvre, l'autre est rapide.

<AlertBox variant="caution" title="Lisez avant de faire confiance">
Les tests générés sont un brouillon, pas une garantie — lisez-les comme une pull request d'un contributeur junior. Lancer la suite prouve qu'elle *s'exécute* ; seule la lecture prouve qu'elle *vérifie* quelque chose.
</AlertBox>

## D'autres démos {#more-demos}

### Un vrai script, et les manques qu'il comble {#a-real-script-and-the-gaps-it-fills}

`greet.sh` était un échauffement. `backup.sh` est d'un autre calibre — une commande externe, un timestamp et de vrais effets de bord sur le système de fichiers :

<Snippet filename="backup.sh" source="./files/backup.sh" defaultOpen={false} />

`ai-test backup.sh` a renvoyé dix tests, tous verts. Voici les trois premiers :

<Terminal source="./files/terminal_backup_run1.txt" />

Maintenant, relancez exactement la même commande une seconde fois :

<Terminal source="./files/terminal_backup_run2.txt" />

`ai-test` a trouvé le `tests/backup.bats` écrit une minute plus tôt, l'a envoyé au modèle avec le code source, et n'a demandé que les cas manquants. Au lieu de relire dix tests auxquels je fais déjà confiance, je relis un seul ajout, nouveau et ciblé — et il est **ajouté** au fichier existant, pas écrit dans un second fichier qui dupliquerait le `setup()`.

C'est le mode que vous utiliserez le plus : chaque fois que vous ajoutez une branch à une fonction, une seconde exécution demande au modèle ce qui a changé, et rien d'autre.

### La même commande, en PHP et en Python {#the-same-command-in-php-and-in-python}

Deux démos Bash pourraient laisser croire que c'est un jouet pour scripts shell, alors soyons clairs : la seule chose qui change entre les langages, c'est l'extension que vous tapez. Voici une classe PHP assez petite pour tenir dans votre tête, qui fait la chose que tout projet finit par réécrire :

<Snippet filename="src/Slug.php" source="./files/Slug.php" defaultOpen={false} />

Et son équivalent Python dans l'esprit — deux fonctions pures, quelques clauses de garde, aucune I/O :

<Snippet filename="src/prices.py" source="./files/prices.py" defaultOpen={false} />

Lancez `ai-test src/Slug.php` et `ai-test src/prices.py`, et tout se comporte pareil : même prompt, mêmes deux confirmations, même container jetable. Seule la destination change — `tests/Unit/SlugTest.php` et `tests/test_prices.py`, toutes deux résolues depuis la racine du projet (`composer.json` pour PHP, `pyproject.toml` ou `setup.py` pour Python) et non depuis `src/`.

## Sous le capot (passez votre chemin si vous voulez juste l'utiliser) {#under-the-hood-skip-this-if-you-just-want-to-use-it}

### La logique, étape par étape {#the-logic-step-by-step}

1. S'enregistrer avec `AI_COMMANDS[test]=...` — la ligne unique qui place `ai-test` dans le menu `ai`.
2. Remonter jusqu'à la racine du projet (`.git`, `composer.json`, `pyproject.toml`…), en déduire où la suite *devrait* vivre, et chercher un fichier de test existant selon la convention de nommage de chaque écosystème : `<name>.bats`, `<Name>Test.php`, `test_<name>.py` / `<name>_test.py`.
3. Construire l'un des deux prompts — « écris une suite complète », ou « voici le code source *et* les tests actuels, donne-moi uniquement ce qui manque » — et, dans le premier cas, ajouter le **paragraphe de bootstrap**.
4. L'envoyer via `_ollama_query`, retirer les balises Markdown que le modèle ajoute malgré la consigne, et afficher joliment le résultat avec `bat` s'il est disponible.

Trois points à souligner dans `_ollama.zsh` lui-même :

- L'underscore initial est délibéré : le loader (`for fn_file in ~/.zsh/fns/*.zsh`) source les fichiers par ordre alphabétique et `_` passe avant n'importe quelle lettre, donc `AI_COMMANDS` et `ai()` existent toujours avant qu'un fichier `ai-*.zsh` n'essaie de s'y enregistrer.
- `_ollama_query` ping d'abord `${host}/api/tags`, avec un timeout de deux secondes, et échoue bruyamment si Ollama n'est pas joignable — mieux vaut une erreur immédiate qu'un `curl` qui pendouille trente secondes face à un container arrêté. Il construit aussi son payload JSON avec `jq`, donc les guillemets, backslashes et sauts de ligne du code source que je m'apprête à coller dans le prompt sont échappés pour moi. À noter : le prompt est *pipé* dans `jq` plutôt que passé comme valeur `--arg` : Linux plafonne un argument de ligne de commande à 128 Ko, et un gros fichier ou un long diff exploserait sinon avec `argument list too long`.
- `AI_COMMANDS` est un simple tableau associatif, et c'est pour ça qu'une seule ligne d'enregistrement suffit à faire apparaître une nouvelle fonction dans le menu `ai` — aucune liste centrale à maintenir, aucun fichier à éditer quand la série grandit.

### L'instruction qui fait toute la différence {#the-one-instruction-that-makes-the-difference}

Ce paragraphe de bootstrap de l'étape 3 décide si une suite générée fonctionne ou reste complètement inerte.

La règle est simple : **un test ne peut appeler que du code qu'il a chargé, et le modèle ne voit jamais où ce code se trouve.** Il reçoit un bloc de texte, jamais un path. Demandez une suite sans rien préciser d'autre, et vous obtenez des tests bien nommés avec des assertions sensées qui échouent tous de la même façon — `command not found`, code de sortie 127 — parce que rien n'a jamais chargé le fichier testé.

`ai-test` a calculé le chemin d'enregistrement une étape plus tôt, donc il n'espère pas : `_ai_test_bootstrap` dicte la ligne de chargement, dans la forme attendue par chaque écosystème.

- **<Link to="/blog/bats-unit-tests">Bats</Link>** — chaque test s'exécute dans un shell neuf qui n'a chargé que le fichier `.bats`, donc la suite doit commencer par un `setup()` qui source le script. `_ai_relative_to` calcule le chemin depuis le dossier du test vers la source, donc `src/lib/tool.sh` enregistré en `tests/tool.bats` donne `source "$BATS_TEST_DIRNAME/../src/lib/tool.sh"`.
- **Pytest** — `tests/test_tool.py` ne peut pas faire `import tool` si la racine du projet n'est pas dans le path. Plutôt que de laisser le modèle écrire des incantations `sys.path`, l'exécution Docker définit `PYTHONPATH=/code` et le prompt dit *« importe le module directement, ne touche pas à sys.path »*.
- **Pest** — la classe est autoloadée par Composer, donc ce dont le modèle a besoin, c'est du **namespace** : `_ai_test_bootstrap` extrait la ligne `namespace` du code source avec grep et fournit une instruction `use` toute faite. Pas de namespace déclaré ? Il retombe sur un `require_once` avec le chemin relatif calculé.

<AlertBox variant="tip" title="Donnez au modèle la structure, pas seulement le code">
Ça se généralise bien au-delà des tests. Quand un LLM écrit du code destiné à un *endroit précis* d'un *projet précis*, la plupart de ses erreurs viennent du contexte que vous ne lui avez pas donné — chemins de fichiers, racines d'import, namespaces, conventions. Ce sont des choses que votre script connaît déjà, et chaque fait que vous transmettez est un fait que le modèle n'a plus à deviner de travers.
</AlertBox>

### Où le fichier est enregistré {#where-the-file-gets-saved}

La suite est d'abord affichée dans votre console : vous la lisez là, et rien n'a encore touché votre disque. Ensuite `ai-test` demande si vous voulez la garder — et comme il connaît le framework, il propose le chemin que ce framework attend, pour que vous n'ayez jamais à vous rappeler si Pest veut `tests/Unit/` ou `tests/Feature/` :

| Source | Framework | Chemin proposé |
| --- | --- | --- |
| `backup.sh` | Bats | `tests/backup.bats` |
| `src/Backup.php` | Pest | `tests/Unit/BackupTest.php` |
| `src/backup.py` | Pytest | `tests/test_backup.py` |

Notez que `tests/` est accroché à la **racine du projet**, pas au dossier du fichier source : `src/Backup.php` propose `tests/Unit/BackupTest.php` à la racine du repository, pas l'absurde `src/tests/Unit/BackupTest.php`.

<AlertBox variant="caution" title="Il demande toujours d'abord">
Rien n'est écrit sans un `y` explicite, et si le fichier cible existe déjà la question devient un sans-ambiguïté *« … existe déjà. L'écraser ? »*. Toute autre réponse — y compris un simple Enter — affiche `→ Not saved.` et s'arrête là. Du code généré ne devrait pas atterrir dans votre repository par accident.
</AlertBox>

### Lancer la suite sans installer de test runner {#running-the-suite-without-installing-a-test-runner}

Installer un test runner pour du code que je supprimerai peut-être trente secondes plus tard, c'est une quantité absurde de configuration, donc `ai-test` exécute la suite dans un container à la place. Bats [publie une image officielle](https://hub.docker.com/r/bats/bats) dont l'entrypoint est `bats` lui-même, ce qui en fait un one-liner :

<Terminal source="./files/terminal_docker_run.txt" typewriter />

Les trois images sont surchargeables via `AI_TEST_BATS_IMAGE`, `AI_TEST_PHP_IMAGE` et `AI_TEST_PY_IMAGE` — voir le bloc `~/.zshrc` plus haut.

<AlertBox variant="note" title="Votre code est monté en lecture-écriture">
Le container reçoit le dossier du projet, pas une copie, parce que les tests doivent créer des fichiers temporaires à côté du code. C'est un container jetable (`--rm`), mais il *exécute bel et bien* du code généré contre votre arbre de travail — une raison de plus de lire la sortie avant de répondre `y`.
</AlertBox>

### Écrivez pour le test que vous n'avez pas encore écrit {#write-for-the-test-you-havent-written-yet}

Voici le `greet.sh` du début de cet article :

<Snippet filename="greet.sh" source="./files/greet.sh" defaultOpen={false} />

Il est minuscule, mais il a déjà tout ce qui intéresse une suite de tests : deux fonctions, une valeur par défaut et trois façons d'échouer. Lancé seul, ce n'est qu'un prompt interactif :

<Terminal typewriter>
$ ./greet.sh

What is your first name? christophe
Which language (en/fr/nl)? fr
Bonjour Christophe !
</Terminal>

Les trois dernières lignes sont ce qui rend tout l'exercice possible :

```bash
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
  main "$@"
fi
```

`main` ne s'exécute que quand le script est *exécuté*, jamais quand il est *sourcé*. Sans cette garde, le `setup()` de la suite générée ferait `source greet.sh`, tomberait sur `read -rp "What is your first name? "` et resterait bloqué à jamais sur une entrée qui ne vient pas.

D'où les deux habitudes qui rendent n'importe quel script testable : mettez la logique dans des fonctions qui prennent des arguments et affichent des résultats, et enveloppez la partie interactive dans une garde `BASH_SOURCE`. Sautez-les, et le meilleur modèle du monde ne pourra générer que des tests qui restent bloqués.

### Choisir votre modèle {#choosing-your-model}

Ce n'est pas une situation où un seul modèle convient à tout. Sur une carte de 24 Go, `qwen3-coder:30b` raisonne nettement mieux sur la couverture de tests que les variantes `1.5b`/`7b` que j'ai comparées dans mon <Link to="/blog/accessing-ollama-across-your-local-network">article sur l'accès réseau</Link> — il est plus lent, mais pour une tâche que vous lancez quelques fois par jour, pas des milliers, les dix secondes supplémentaires n'ont aucune importance. Si vous êtes limité en VRAM, descendez à `qwen2.5-coder:7b` et attendez-vous à une bonne suite sur le chemin nominal, avec une couverture plus faible des cas limites ; vous réfléchirez davantage vous-même. Quel que soit votre choix, mettez-le sur la ligne `FROM` de votre Modelfile `code-fast`, ou dans `OLLAMA_MODEL` — voir <Link to="#model-and-reasoning">quel modèle répond</Link>.

## Conclusion {#conclusion}

Deux fichiers à copier dans `~/.zsh/fns/`, un nouveau shell, et le script que vous n'alliez jamais tester devient `ai-test greet.sh` : une suite complète, verte, le temps de faire un café — rien d'installé, rien qui quitte votre machine.

Récupérez le `greet.sh` ci-dessus et essayez-le sur vos propres scripts. Puis regardez celui que vous évitez depuis des mois, le `backup.sh` de votre repository, et lancez-le là aussi : au pire vous jetez la sortie, au mieux vous avez enfin une suite.
