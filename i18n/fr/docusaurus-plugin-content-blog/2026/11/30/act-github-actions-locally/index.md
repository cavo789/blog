---
slug: act-github-actions-locally
title: "act : lancez vos GitHub Actions en local avant de pousser"
authors: [christophe, claude]
image: /img/v2/github_act.webp
mainTag: github
tags: [github, docker, code-quality, tests]
date: 2026-11-30
description: "Arrêtez les commits « fix CI ». act exécute vos workflows GitHub Actions dans des containers Docker locaux : une erreur de formatage ou de lint apparaît en quelques secondes, sans aucun commit."
ai_assisted: true
---

![act : lancez vos GitHub Actions en local avant de pousser](/img/v2/github_act.webp)

<TLDR>
Tester un workflow GitHub Actions, normalement, c'est committer, pousser, attendre, et recommencer pour chaque petite erreur. `act` lit vos fichiers `.github/workflows` et exécute les jobs dans des containers Docker locaux : vous avez la réponse en quelques secondes, sans rien pousser. Cet article utilise un workflow Prettier et ESLint dans un container jetable, puis l'applique à votre propre repository.
</TLDR>

`fix CI`. `fix CI again`. `really fix CI`. `please`. On a tous laissé ce genre d'historique dans une branch, chaque commit suivi de quelques minutes à regarder un spinner, pour apprendre finalement qu'un seul mot d'un fichier YAML était faux.

À la fin de cet article, vous lancerez votre workflow sur votre propre machine, et vous ne le pousserez qu'une fois au vert.

<!-- truncate -->

## Le voir à l'œuvre avec Docker {#seeing-it-in-action-with-docker}

*Vous connaissez déjà act ? [Passez directement à son utilisation sur votre propre repository](#use-it-on-your-own-repository) — ce chapitre n'est qu'un container jetable pour essayer sans risque.*

Un petit projet avec un vrai workflow : un job vérifie le formatage avec Prettier, un autre lance ESLint. Pas de push ni de compte GitHub ici, juste une commande :

<Terminal source="./files/terminal_act.txt" />

C'est exactement le message que vous auriez lu dans l'interface GitHub, sans le commit, le push et l'attente. Pour essayer, cette image contient `act` et ce projet. Créez-la dans `/tmp/act` :

<ProjectSetup folderName="/tmp/act">
  <Snippet filename="Dockerfile" source="./files/Dockerfile" defaultOpen={false} />
  <Guideline>
    Maintenant, lance 'docker build -t act-demo .' pour construire l'image Docker puis 'docker run --rm -it -v /var/run/docker.sock:/var/run/docker.sock act-demo' pour ouvrir un shell dans le container éphémère.
  </Guideline>
</ProjectSetup>

<AlertBox variant="warning" title="Le socket Docker donne le contrôle total">
Monter `/var/run/docker.sock` donne à ce container le contrôle de votre daemon Docker, donc de votre machine. `act` a besoin de cet accès où qu'il tourne. N'exécutez que des workflows de confiance : une étape `run:` locale, c'est du vrai code, et il tourne chez vous.
</AlertBox>

Voyez ce qui est disponible, puis lancez un job, et enfin le workflow complet :

<Terminal source="./files/terminal_demo_list.txt" />

Maintenant, corrigez le code, comme vous le feriez dans votre éditeur, et relancez :

<Terminal source="./files/terminal_demo_fix.txt" />

Deux jobs au vert, et vous n'avez toujours rien committé : `act` copie votre dossier de travail tel quel.

## Pourquoi on dirait la vraie CI {#why-it-feels-like-the-real-ci}

- `act` lit lui-même votre fichier de workflow : il n'y a rien à traduire, les jobs, les steps, `uses:` et `needs:` gardent leur sens.
- Chaque job tourne dans son propre container, et c'est pour ça que vos outils locaux et votre `PATH` ne peuvent pas masquer une dépendance manquante.
- C'est une simulation du runner, pas le runner : l'image que vous choisissez décide des outils présents, et certaines fonctionnalités propres à GitHub se comportent différemment ou sont absentes.

Si vous avez lu mon article sur <Link to="/blog/dagger-python">Dagger</Link>, l'objectif vous semblera familier, mais le mécanisme diffère. Dagger vous demande de réécrire les étapes sous forme de code portable, là où `act` rejoue votre syntaxe GitHub existante, telle quelle. Il n'y a rien à migrer.

## Utilisez-le sur votre propre repository {#use-it-on-your-own-repository}

### Donnez un vrai domicile à act {#give-act-a-permanent-home}

`/tmp/act` n'était là que pour la démo : il disparaît au prochain redémarrage, et son image embarque un projet de démonstration dont vous n'avez pas besoin. Pour vos propres projets, gardez un Dockerfile avec `act` seul dans `~/tools/act` : l'image pourra être reconstruite à tout moment (nouvelle machine, `docker image prune`, nouvelle version d'`act`) :

<ProjectSetup folderName="~/tools/act">
  <Snippet filename="Dockerfile" source="./files/tools/Dockerfile" defaultOpen={false} />
</ProjectSetup>

Construisez-la sous son nom définitif, `act-cli` :

<Terminal source="./files/terminal_build_cli.txt" wrap={true} />

Ensuite, depuis la racine de n'importe quel projet, là où se trouve `.github/` :

<Terminal source="./files/terminal_cli_list.txt" wrap={true} />

C'est le repository de ce blog : quatre fichiers de workflow, sept jobs, lus en une seconde sans rien pousser.

Tout ce qui suit `act-cli` est passé à `act` : `-l` liste les jobs, `-j lint` en lance un. `--network host` permet aux jobs d'atteindre les serveurs de cache et d'artefacts qu'`act` ouvre dans son propre container.

### Optionnel : en faire une commande `act` {#optional-make-it-an-act-command}

*La ligne `docker run` ci-dessus vous suffit ? Passez [aux options](#the-options-you-need).*

Cette commande est longue. Une fonction shell la transforme en un simple `act`, disponible dans tous les dossiers. Elle a son propre fichier dans un dossier que votre shell charge au démarrage, la même organisation que dans <Link to="/blog/modular-zsh-workflow">mon workflow ZSH modulaire</Link> : votre fichier rc reste court, et désinstaller l'outil revient à supprimer un fichier.

<Snippet filename="act.sh" source="./files/act.sh" defaultOpen={true} />

Le code est le même pour zsh et bash ; seuls le dossier et le chargeur changent.

<Tabs groupId="shell">
<TabItem value="zsh" label="zsh" default>

**1. Créez le fichier** dans `~/.zsh/fns/` :

<ProjectSetup folderName="~/.zsh/fns">
  <Snippet filename="act.zsh" source="./files/act.sh" defaultOpen={false} />
</ProjectSetup>

**2. Chargez le dossier depuis `~/.zshrc`.** C'est déjà fait si vous avez suivi un de mes articles <Link to="/series/ollama-daily-use">"Ollama daily use"</Link>. Sinon, ajoutez à la fin de `~/.zshrc` :

```zsh title="~/.zshrc"
for fn_file in ~/.zsh/fns/*.zsh; do
  source "$fn_file"
done
```

**3. Ouvrez un nouveau terminal** (ou lancez `exec zsh`).

</TabItem>
<TabItem value="bash" label="bash">

**1. Créez le fichier** dans `~/.bash/fns/` :

<ProjectSetup folderName="~/.bash/fns">
  <Snippet filename="act.sh" source="./files/act.sh" defaultOpen={false} />
</ProjectSetup>

**2. Chargez le dossier depuis `~/.bashrc`.** Ajoutez à la fin de `~/.bashrc` (le test `-r` évite qu'un dossier vide affiche une erreur) :

```bash title="~/.bashrc"
for fn_file in ~/.bash/fns/*.sh; do
  [[ -r "$fn_file" ]] && source "$fn_file"
done
```

**3. Ouvrez un nouveau terminal** (ou lancez `exec bash`).

</TabItem>
</Tabs>

Vérifiez que le shell connaît la fonction : `type act` doit répondre `act is a shell function`. La fonction monte le **dossier courant** comme `/workspace`, lancez-la donc depuis la racine de votre projet.

Si l'image manque, la fonction n'échoue pas avec une erreur Docker cryptique, elle vous explique comment la reconstruire :

```text
Error: the Docker image "act-cli" does not exist on this machine.

How to continue:
  1. docker build -t act-cli "${HOME}/tools/act"
  2. Run your act command again.
```

Et si `~/tools/act/Dockerfile` a disparu lui aussi, le message renvoie vers cet article pour le récupérer.

<AlertBox variant="caution" title="Elle masque un act natif">
La fonction s'appelle `act`, elle prend donc le pas sur un binaire `act` installé localement, avec Homebrew ou `gh extension install nektos/gh-act` par exemple. Si vous l'installez nativement un jour, supprimez la fonction ou renommez-la.
</AlertBox>

### Les options utiles {#the-options-you-need}

La suite de ce chapitre écrit `act …`. Sans la fonction, mettez la ligne `docker run … act-cli` à la place.

| Vous voulez | Commande |
| --- | --- |
| Lancer un seul job | `act -j lint` |
| Simuler une pull request | `act pull_request` |
| Voir le plan, sans exécution | `act -n` |
| Fournir des secrets depuis un fichier | `act --secret-file .secrets` |
| Choisir l'image du runner | `act -P ubuntu-latest=<image>` |
| Passer des artefacts entre jobs (`upload-artifact`, `download-artifact`) | `act --artifact-server-path /tmp/artifacts` |

`actions/cache` fonctionne tel quel : `act` lance son propre serveur de cache. `upload-artifact` et `download-artifact` échouent tant que vous ne démarrez pas le serveur d'artefacts avec `--artifact-server-path`.

### Exemple : les contrôles qualité de ce blog {#example-this-blogs-quality-checks}

Le repository de ce blog, [cavo789/blog](https://github.com/cavo789/blog), contient un vrai `quality.yml`, source de quatre des jobs listés plus haut. `-W` limite `act` à ce fichier :

<Terminal source="./files/terminal_quality_list.txt" wrap={true} />

Lancez le job `lint` avec l'image de runner par défaut, `act -j lint`, et il échoue sur une étape qui passe sur GitHub :

<Terminal source="./files/terminal_quality_fail.txt" wrap={true} />

Le script appelle `git`, et `node:24-bookworm-slim` ne l'embarque pas, contrairement au runner de GitHub. C'est l'**image du runner** qui joue : l'image slim ne convient qu'aux workflows qui n'ont besoin que de Node. `catthehacker/ubuntu:act-latest`, une image populaire conçue pour `act`, a `git` mais pas `yarn`, donc `setup-node` échoue une étape plus loin. La version non-slim `node:24-bookworm` a les deux :

<Terminal source="./files/terminal_quality_ok.txt" wrap={true} />

Quand un job échoue en local et passe sur GitHub, regardez d'abord l'image du runner.

Taper `-P` à chaque exécution devient vite pénible. `act` lit un fichier `.actrc` à la racine du projet, une option par ligne, et le fichier du projet l'emporte sur celui par défaut intégré à l'image. Le repository de ce blog contient celui-ci, committé avec les workflows :

```text title=".actrc"
-P ubuntu-latest=node:24-bookworm
```

Désormais, un simple `act -j lint` utilise la bonne image, pour vous et pour quiconque clone le projet.

Et un simple `act`, sans option, joue l'événement `push` : chaque job de chaque workflow déclenché par un push démarre d'un coup, chacun dans son container :

<Terminal source="./files/terminal_act_all.txt" wrap={true} />

Cinq jobs, dont le **deploy**, le <Link to="/blog/github-action">workflow qui publie ce blog</Link>. Ici il ne peut pas joindre le serveur, parce que les secrets GitHub ne sont pas sur ce PC et que ses variables SSH sont vides, mais c'est de la chance, pas une protection. Nommez le job (`-j lint`) ou le workflow (`-W .github/workflows/quality.yml`) pendant que vous travaillez, et protégez le déploiement lui-même, comme montré plus bas.

### Exemple : un workflow de déploiement {#example-a-deploy-workflow}

`act` ne simule pas les étapes : il les exécute. Un workflow de déploiement lancé avec `act` déploie, exactement comme il le ferait sur GitHub. Voici un projet avec un seul job de déploiement :

<Terminal source="./files/terminal_deploy_list.txt" wrap={true} />

Son job lit des secrets, comme une clé SSH et un nom d'host, créés dans l'interface web de GitHub.

<AlertBox variant="warning" title="Les secrets de GitHub restent sur GitHub">
Les valeurs saisies sous *Settings → Secrets and variables → Actions* ne peuvent pas être relues, ni dans l'interface ni via l'API. `act` n'y a pas accès : sans fichier `.secrets`, chaque `secrets.X` est une chaîne vide, et le job échoue à sa première connexion. Pour l'exécuter en local, vous devez fournir chaque valeur vous-même, dans un fichier `.secrets` (`NAME=value`, une par ligne, les mêmes noms que sur GitHub), ajouté à votre `.gitignore`.
</AlertBox>

D'abord, regardez le plan sans rien exécuter :

<Terminal source="./files/terminal_deploy_plan.txt" wrap={true} />

Puis déclenchez le même événement qu'un `git push` :

<Terminal source="./files/terminal_deploy_run.txt" wrap={true} />

`act workflow_dispatch` le déclenche comme le ferait le bouton **Run workflow**, et `act -j deploy` lance le job quel que soit l'événement.

<AlertBox variant="danger" title="C'est un vrai déploiement">
Avec de vrais identifiants dans `.secrets`, le job se connecte à votre serveur et déploie **votre dossier de travail tel quel**, modifications non committées comprises. GitHub, lui, aurait déployé le commit poussé. Committez d'abord, ou gardez `-n` tant que vous n'êtes pas sûr.
</AlertBox>

Si vous ne voulez jamais déployer depuis votre PC, dites-le dans le workflow lui-même, plutôt que de compter sur la présence ou non du bon fichier `.secrets`. `act` définit la variable `ACT` dans chaque job, et GitHub non : cette étape est donc ignorée en local et s'exécute sur GitHub :

```yaml title=".github/workflows/deploy.yml"
      - name: Deploy
        if: ${{ !env.ACT }}
        run: ./deploy.sh
```

Toutes les étapes précédentes tournent quand même (build, tests, packaging), vous vérifiez donc tout jusqu'au déploiement lui-même. La même condition convient pour une notification Slack ou une publication vers un registry.

Si une étape a besoin de `secrets.GITHUB_TOKEN`, que GitHub crée tout seul, fournissez-le vous-même : `-s GITHUB_TOKEN="$(gh auth token)"`.

## Un workflow réutilisable {#a-workflow-you-can-reuse}

L'exemple ci-dessus est volontairement petit, mais le principe passe à l'échelle. Stylelint, shellcheck ou les <Link to="/blog/python-qa">outils de qualité Python</Link> ne sont que d'autres jobs dans le même fichier, et chacun peut être lancé seul avec `act -j`. C'est particulièrement confortable pendant l'écriture d'un nouveau workflow : changez une ligne, lancez le job, lisez le résultat, sans un seul commit de bruit dans votre branch.

Cela complète un <Link to="/blog/git-precommit">hook pre-commit</Link> plutôt que de le remplacer. Le hook vérifie le commit rapidement, et `act` vous dit si le pipeline lui-même est correct.

## Conclusion {#conclusion}

Au début de cet article, tester un workflow voulait dire quatre commits et beaucoup d'attente. Avec `act`, le retour arrive maintenant en quelques secondes, et votre historique ne contient plus que le commit qui compte. L'exécution sur GitHub reste le juge final, puisqu'une simulation locale ne peut pas tout reproduire, mais elle confirmera surtout ce que vous savez déjà. La prochaine fois que vous touchez un fichier dans `.github/workflows`, lancez `act` d'abord ; l'historique de votre branch vous dira merci.
