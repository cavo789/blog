---
slug: navi
title: "navi — votre mémoire de la ligne de commande, cherchable avec fzf"
description: "navi est un outil de cheatsheets interactif. Parcourez les cheatsheets de la communauté ou écrivez vos propres fichiers .cheat, filtrez avec fzf et collez la commande exacte dans votre terminal — variables remplies de manière interactive."
authors: [christophe, claude]
image: /img/v2/navi.webp
mainTag: linux
tags: [bash, fzf, linux, zsh]
date: 2026-12-28
ai_assisted: true
updates:
  - date: 2026-12-28
    note: "Added a note: navi is in maintenance mode, and its author now works on ezlo."
---

![navi — votre mémoire de la ligne de commande, cherchable avec fzf](/img/v2/navi.webp)

<TLDR>
`navi` est un outil de cheatsheets interactif qui utilise fzf pour chercher et exécuter des commandes. Vous écrivez des fichiers `.cheat` avec des descriptions et des emplacements de variables — navi les présente dans une liste en recherche floue, vous demande la valeur des variables, puis lance la commande finale. Voyez ça comme un système de favoris cherchable et exécutable pour vos commandes les plus utilisées.
</TLDR>

Nous avons tous ce fichier Notepad. Vous finissez par trouver la commande exacte que vous cherchiez, vous savez que vous en aurez besoin un jour, alors vous la collez quelque part de sûr : un `snippets.txt`, un post-it, un mail que vous vous envoyez. Six mois plus tard, vous en avez de nouveau besoin... et vous ne savez plus dans quel fichier elle se trouve.

Arrêtez d'éparpiller vos snippets partout. Avec [`navi`](https://github.com/denisidoro/navi), vous les enregistrez plutôt dans un fichier `.cheat` : un simple fichier texte, comme votre fichier Notepad, avec une courte description au-dessus de chaque commande.

<!-- truncate -->

Voici à quoi ressemble un snippet dans un fichier `.cheat` :

```plaintext
# Inspect environment variables of a container
docker inspect <container> --format '{{range .Config.Env}}{{println .}}{{end}}'
```

Personne ne retient cette syntaxe, et maintenant vous n'avez plus à le faire. Tapez `navi`, puis cherchez « environment » :

<Terminal title="user@machine: ~" source="./files/terminal_first_look.txt" />

Appuyez sur `Enter` : navi vous demande quel container vous voulez, puis lance la commande.

## Le voir à l'œuvre avec Docker {#seeing-it-in-action-with-docker}

*Vous connaissez déjà navi, ou vous le voulez simplement sur votre machine ? [Passez directement à l'installation](#install) : ce chapitre n'est qu'un container jetable pour l'essayer sans risque.*

Avant d'installer quoi que ce soit, essayez navi dans un container jetable. Il contient deux petits fichiers texte et une cheatsheet de quatre commandes à utiliser dessus, pour tout lancer en toute sécurité.

### 1. Créer le projet {#1-create-the-project}

Cliquez sur *Generate install script*, puis copiez-collez le script dans votre terminal. Il crée les deux fichiers dans `/tmp/navi` :

<ProjectSetup folderName="/tmp/navi">
  <Guideline>
    Lancez `docker build -t navi-demo .` puis `docker run --rm -it navi-demo`.
  </Guideline>
  <Snippet filename="Dockerfile" source="./files/Dockerfile" defaultOpen={false} />
  <Snippet filename="demo.cheat" source="./files/demo.cheat" defaultOpen={false} />
</ProjectSetup>

### 2. Builder l'image et démarrer navi {#2-build-the-image-and-start-navi}

Depuis ce dossier, buildez l'image, entrez dans le container, puis tapez `navi` :

<Terminal title="user@machine: /tmp/navi" source="./files/terminal_docker.txt" />

### 3. Lire l'écran {#3-read-the-screen}

navi ouvre une liste. **Chaque ligne est une commande que vous pouvez lancer** :

<Terminal title="navi" source="./files/terminal_navi_list.txt" />

De gauche à droite : les tags, ce que fait la commande, et la commande elle-même. Le `>` à gauche marque la ligne sélectionnée, et le `>` en bas est le champ de recherche. Un mot entre chevrons, comme `<file>`, est une valeur que navi vous demandera.

### 4. Lancer votre première commande {#4-run-your-first-command}

Affichons les premières lignes d'un fichier, sans taper la commande :

1. Tapez `first` : la liste se réduit aux commandes correspondantes, avec *Show the first lines of a file* sélectionnée.
2. Appuyez sur `Enter`. La commande a besoin d'un `<file>`, donc navi liste les fichiers du dossier.
3. Sélectionnez `fruits.txt` avec les flèches et appuyez sur `Enter`.

navi se ferme et lance `head -n 3 fruits.txt` pour vous :

<Terminal title="root@container: ~/demo" source="./files/terminal_navi_result.txt" />

C'est toute l'idée : vous avez cherché *ce que vous vouliez faire*, sans jamais devoir retenir `head` ni son flag `-n`.

Relancez `navi` et essayez *Search for a word in a file*. Il demande deux valeurs : tapez `an` pour le mot et appuyez sur `Enter`, puis choisissez `fruits.txt`. La réponse est `2:banana`.

Vous préférez relire une commande avant son exécution ? L'[intégration ZSH](#zsh-integration-with-ctrlg) ci-dessous la place sur votre prompt à la place.

### 5. Passer de 4 à 600 commandes {#5-go-from-4-to-600-commands}

Quatre commandes, c'est une petite liste. Toujours dans le container, téléchargez les cheatsheets partagées par l'auteur de navi :

<Terminal title="root@container: ~/demo" source="./files/terminal_demo_repo_add.txt" />

navi demande *Do you want to import all files from this repo?* Gardez `Yes` et appuyez sur `Enter`. La liste s'ouvre à nouveau, cette fois avec environ 600 commandes pour `docker`, `git`, `apt`, `systemctl` et bien d'autres. Tapez `docker` ou `git` pour ne voir que celles qui correspondent.

Vous pouvez parcourir les commandes Docker ici mais pas les lancer : Docker n'est pas installé dans ce container.

Appuyez sur `Esc` pour quitter navi sans rien exécuter. Votre terminal affiche alors les cheatsheets qui viennent d'être importées, un fichier `.cheat` par sujet :

![La sortie de navi repo add : le repository est cloné, puis les fichiers .cheat importés sont listés, comme crontab, systemctl, kubernetes, docker et apt](./images/navi_repo_add.webp)

### 6. Ne garder que les cheatsheets dont vous avez besoin {#6-keep-only-the-cheatsheets-you-need}

Vous n'utiliserez jamais les 600 commandes : celles pour macOS ne servent à rien sur Linux, par exemple. Le plus simple est de choisir au moment de l'import. Lancez `navi repo add denisidoro/cheats`, mais répondez `No` cette fois. navi liste alors les fichiers :

1. Tapez quelques lettres pour filtrer la liste, comme `docker`.
2. Appuyez sur `Tab` pour sélectionner le fichier. Répétez pour chaque fichier voulu.
3. Appuyez sur `Enter` pour n'importer que votre sélection.

Vous avez déjà tout importé ? Chaque sujet est un simple fichier texte : supprimez ceux dont vous ne voulez pas :

<Terminal title="user@machine: ~" source="./files/terminal_remove_cheats.txt" />

Le nom du fichier ne correspond pas toujours à ce que vous voyez dans navi. La première colonne de la liste vient de la ligne commençant par `%` dans le fichier : cherchez ce texte pour savoir quel fichier supprimer :

<Terminal title="user@machine: ~" source="./files/terminal_find_cheat.txt" />

Vous ne risquez rien : pour récupérer un fichier, relancez `navi repo add`.

Tapez `exit` pour quitter le container.

## Install {#install}

<AlertBox variant="note" title="navi est en mode maintenance">
navi est stable : il reçoit encore des corrections de bugs, mais aucune nouvelle fonctionnalité n'est prévue. Son auteur travaille désormais sur [ezlo](https://github.com/denisidoro/ezlo), un outil plus ambitieux pour ZSH, encore dans ses premières versions `0.x`. Pour une cheatsheet simple et cherchable, navi fait toujours le travail.
</AlertBox>

navi a besoin de [`fzf`](https://github.com/junegunn/fzf) pour afficher sa liste, et s'arrête sur une erreur sans lui.

**Avec Homebrew (macOS / Linux)**, qui installe aussi `fzf` :

<Terminal title="user@machine: ~" source="./files/terminal_install_brew.txt" />

Avec les deux autres méthodes, installez d'abord `fzf`. Sur Debian, Ubuntu ou WSL :

<Terminal title="user@machine: ~" source="./files/terminal_install_fzf.txt" />

**En binaire statique (Linux x86_64) :**

<Terminal title="user@machine: ~" wrap={true} source="./files/terminal_install_binary.txt" />

**Avec cargo (toolchain Rust requise) :**

<Terminal title="user@machine: ~" source="./files/terminal_install_cargo.txt" />

Vérifiez que navi est installé :

<Terminal title="user@machine: ~" source="./files/terminal_version.txt" />

## Télécharger les cheatsheets de la communauté {#download-community-cheatsheets}

Une fois navi installé sur votre propre machine, lancez-y la même commande. Les classiques sont prêts à l'emploi, sans écrire une seule ligne :

<Terminal source="./files/terminal_repo_add.txt" />

Pour choisir dans une liste d'autres repositories, lancez plutôt ceci :

<Terminal source="./files/terminal_repo_browse.txt" />

Si vous démarrez `navi` sans aucune cheatsheet, il affiche son propre petit menu, où *Download default cheatsheets* lance la même commande `navi repo add` pour vous.

<AlertBox variant="note" title="git est requis">
navi utilise `git` pour télécharger les repositories, il doit donc être installé sur votre machine.
</AlertBox>

## Le format de fichier .cheat {#the-cheat-file-format}

Les cheatsheets sont de simples fichiers texte avec une structure simple :

```plaintext
% tags, separated, by, commas

# Description of the command
the actual command with <variable_placeholders>

$ variable_name: command that produces the list of valid values
```

Quatre éléments :

1. Ligne `%` : les tags séparés par des virgules qui regroupent les commandes dans les résultats de recherche
2. Ligne `#` : la description lisible (c'est ce sur quoi vous cherchez)
3. Ligne de commande : la commande réelle, avec des emplacements `<angle_bracket>` pour les variables
4. Ligne `$` (optionnelle) : pour chaque emplacement, une commande shell qui produit la liste des valeurs à choisir

## Écrire votre propre cheatsheet {#writing-your-own-cheatsheet}

La communauté vous donne les classiques. Votre propre fichier `.cheat` est là pour le reste : les snippets de votre fichier Notepad, ceux qui vous ont pris du temps à trouver.

Vos cheatsheets vont dans `~/.local/share/navi/cheats/`. En voici une avec trois snippets Docker :

<ProjectSetup folderName="~/.local/share/navi/cheats">
  <Snippet filename="docker.cheat" source="./files/docker.cheat" defaultOpen={true} />
</ProjectSetup>

Lancez `navi` et tapez `my snippets` : vos trois commandes sont là, à côté de celles de la communauté.

Quelques points à noter :

- La ligne `$ container:` lance `docker ps` et affiche la sortie comme sélecteur quand `<container>` est nécessaire. Vous choisissez un container en cours d'exécution dans la liste en direct.
- Une seule ligne `$ container:` suffit pour toutes les commandes du fichier qui utilisent `<container>`.
- Une commande sans variable, comme la liste des images, se lance directement, sans rien demander.

## Intégration ZSH avec CTRL+G {#zsh-integration-with-ctrlg}

La configuration la plus utile : associer navi à un raccourci clavier pour y accéder depuis n'importe quel contexte du shell.

**1. Créez le fichier.** Le widget vit dans son propre fichier, pour que votre `~/.zshrc` reste propre (voir <Link to="/blog/modular-zsh-workflow">mon workflow ZSH modulaire</Link>) :

<ProjectSetup folderName="~/.zsh/fns">
  <Snippet filename="navi.zsh" source="./files/navi.zsh" defaultOpen={true} />
</ProjectSetup>

**2. Chargez le dossier depuis `~/.zshrc`.** C'est déjà fait si vous avez suivi un de mes articles <Link to="/series/ollama-daily-use">« Ollama daily use »</Link>. Sinon, ajoutez ces lignes à la fin de `~/.zshrc`, une bonne fois pour toutes :

```zsh title="~/.zshrc"
for fn_file in ~/.zsh/fns/*.zsh; do
  source "$fn_file"
done
```

**3. Ouvrez un nouveau terminal** (ou lancez `exec zsh`).

Maintenant, appuyez sur `CTRL+G` depuis n'importe quel prompt. Le sélecteur fzf s'ouvre, vous filtrez et sélectionnez, et la commande apparaît sur place sur votre ligne courante — avec le curseur à la fin, prête à être lancée ou modifiée.

Ce que vous avez déjà tapé devient la recherche. Tapez `docker`, appuyez sur `CTRL+G`, et la liste n'affiche que les commandes correspondantes. Celle que vous sélectionnez remplace votre texte ; appuyez plutôt sur `Esc` et votre texte reste tel quel.

<AlertBox variant="tip" title="navi --print vs exécution directe">
`navi --print` envoie la commande remplie sur stdout au lieu de la lancer. Le widget ci-dessus utilise `--print` et place le résultat sur la ligne de prompt, ce qui vous laisse une dernière occasion de relire avant d'appuyer sur Enter. Sans `--print`, navi exécute immédiatement.
</AlertBox>

## Astuce optionnelle : afficher la commande que navi lance {#optional-tip-show-the-command-navi-runs}

navi fonctionne sans aucune configuration, vous pouvez donc sauter cette section. Par défaut, il n'affiche que le résultat, pas la commande qu'il a lancée. Pour voir les deux, créez `~/.config/navi/config.yaml` :

<ProjectSetup folderName="~/.config/navi">
  <Snippet filename="config.yaml" source="./files/config.yaml" defaultOpen={true} />
</ProjectSetup>

Si vous avez déjà ce fichier, ajoutez-y ces lignes à la main : le script d'installation l'écraserait.

Relancez `navi` : la commande apparaît maintenant juste au-dessus de sa sortie.

<Terminal title="user@machine: ~" source="./files/terminal_verbose.txt" />

Quand une commande a une variable, vous voyez aussi celle qui a produit la liste des valeurs, comme `docker ps --format "{{.Names}}"` pour `<container>`.

Ce fichier peut aussi changer les couleurs, la largeur des colonnes ou les dossiers où navi cherche vos cheatsheets : voir le [guide de configuration](https://github.com/denisidoro/navi/blob/master/docs/configuration/README.md).

## Organiser les cheatsheets {#organizing-cheatsheets}

Tous les fichiers `.cheat` de `~/.local/share/navi/cheats/` sont chargés automatiquement. Vous pouvez créer des sous-dossiers :

```plaintext
~/.local/share/navi/cheats/
  docker.cheat
  git.cheat
  ssh.cheat
  work/
    gitlab-ci.cheat
    internal-tools.cheat
```

Les repositories ajoutés avec `navi repo add` obtiennent leur propre sous-dossier à cet endroit, à côté de vos fichiers.

## navi vs alias {#navi-vs-aliases}

Les deux résolvent le problème « j'oublie les commandes ». La différence :

| | Alias | navi |
| -- | --------- | ------ |
| Gère les variables | Non (ou manuellement) | Oui, avec des sélecteurs fzf |
| Cherchable | Non | Oui, en plein texte |
| Nécessite une description | Non | Oui (la ligne `#`) |
| Survit d'une machine à l'autre | Si vous synchronisez vos dotfiles | Les fichiers `.cheat` dans un repo |
| Découvrable | Seulement si vous vous souvenez de l'alias | Toujours |

Les alias gagnent pour les commandes très courtes et figées (`alias ll='ls -la'`). navi gagne pour tout ce qui a des paramètres, ou tout ce que vous lancez assez rarement pour l'oublier.

## Pour aller plus loin {#where-to-go-from-here}

L'<Link to="/blog/linux-fzf-introduction">introduction à fzf</Link> couvre les fondamentaux de la recherche floue qui alimentent la recherche de navi. Pour chercher du code dans le terminal quand vous savez déjà ce que vous cherchez, <Link to="/blog/fzf-ripgrep">FZF + ripgrep</Link> est l'outil complémentaire — trouver du code par son contenu, pas par un nom de commande.

Vos <Link to="/blog/zsh-docker-functions">fonctions ZSH pour Docker</Link> (`dex`, `dstop`, `dlogs`) automatisent déjà une partie de ce que couvrent les cheatsheets Docker de navi. Les deux approches se complètent : les fonctions ZSH pour vos one-liners les plus utilisés, navi pour les commandes que vous lancez toutes les quelques semaines et que vous n'arrivez jamais vraiment à retenir.

## Conclusion {#conclusion}

`navi` est le chaînon manquant entre savoir qu'une commande existe et pouvoir réellement l'utiliser. Le format `.cheat` est assez simple pour être écrit en deux minutes, l'intégration fzf rend la recherche rapide, et le système de variables le rend vraiment utile — pas juste un fichier texte statique qu'il faut retrouver et adapter soi-même.

Ouvrez votre fichier Notepad, déplacez votre premier snippet dans un fichier `.cheat` aujourd'hui, associez `CTRL+G`, et voyez combien de temps il vous faudra avant de vous demander comment vous faisiez sans.
