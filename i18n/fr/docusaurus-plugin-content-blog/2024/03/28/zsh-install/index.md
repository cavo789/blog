---
slug: zsh-install
title: Comment installer Oh-My-ZSH
date: 2024-03-28
description: Installez Zsh et Oh-My-ZSH facilement ! Apprenez à booster votre terminal Linux avec le thème Powerlevel10k, des fonctions comme take et les fonctionnalités essentielles au quotidien.
authors: [christophe]
image: /img/v2/zsh.webp
series: Customize your shell with ZSH
mainTag: zsh
tags:
  - customization
  - linux
  - wsl
  - zsh
language: fr
updates:
  - date: 2026-02-04
    note: still accurate, no obsolete info
  - date: 2026-08-22
    note: added a Docker-first demo to try Oh-My-Zsh before installing it
  - date: 2026-12-28
    note: "Added the folder history (dirs -v, cd -2), a troubleshooting section, how to uninstall, and a note on the limited support of Powerlevel10k."
---
![Comment installer Oh-My-ZSH](/img/v2/zsh.webp)

<TLDR>
Cet article détaille l'installation de Zsh et Oh My Zsh sous Linux, puis l'amélioration du prompt avec le thème Powerlevel10k et la suppression de l'affichage par défaut du nom d'utilisateur et de la machine. Il présente aussi quelques fonctionnalités utiles au quotidien : la fonction `take` pour créer un dossier et s'y placer en une seule commande, les enchaînements `cd ...` pour remonter plusieurs dossiers parents, l'autocomplétion via <kbd>TAB</kbd>, et des alias Git comme `gst` et `gwip`.
</TLDR>

ZSH est une alternative puissante au Bash de Linux, avec plein de fonctionnalités : autocomplétion (j'adore ça), plugins et même thèmes.

*Une fois installé, deux articles vont plus loin : <Link to="/blog/modular-zsh-workflow">Beyond the Monolith - Organizing Your ZSH Workflow Like a Pro</Link> pour éviter que votre `.zshrc` ne devienne un monstre, et <Link to="/blog/zsh-docker-functions">ZSH Functions - Customizing Your Shell for Docker Management</Link>.*

L'idée ici est de doper votre console Linux : améliorer la ligne de commande (par ex. de nouveaux alias dès l'installation) et rendre l'ensemble bien plus agréable à l'œil.

J'utilise [Oh My ZSH](https://ohmyz.sh/) depuis des années ; voyons comment l'installer, puis découvrons quelques fonctionnalités.

<!-- truncate -->

## Où l'on va {#where-were-going}

Voici mon prompt une fois Zsh, Oh-My-Zsh et le thème Powerlevel10k en place :

![Powerlevel10k - Prompt sans nom d'utilisateur](./images/powerlevel10k_prompt_no_user.webp)

D'un coup d'œil, je sais que je suis dans mon dossier `blog`, que c'est un repository Git, que je suis sur la branch `main` et que `?1` signifie qu'un fichier *untracked* ou *modifié* attend sur ma machine, pas encore poussé sur GitHub. Aucune commande tapée, aucun `git status` lancé : l'information est simplement là, rafraîchie à chaque prompt.

## Pourquoi ça vaut dix minutes {#why-its-worth-the-ten-minutes}

- **Oh-My-Zsh est un framework, pas un thème.** Il embarque des centaines d'alias et de fonctions d'office, vous en profitez avant même de configurer quoi que ce soit.
- **Le prompt devient un tableau de bord.** Dossier, repository, branch et nombre de modifications en attente sont affichés en permanence, c'est exactement l'état que vous allez vérifier à la main sans arrêt.
- **L'autocomplétion est d'un autre niveau.** <kbd>TAB</kbd> liste les sous-dossiers, les flags des commandes et les branches Git, au lieu de simplement compléter un nom de fichier.

## Le voir en action avec Docker {#seeing-it-in-action-with-docker}

Avant de toucher à votre `~/.zshrc`, lancez un container jetable et testez Oh-My-Zsh pour de vrai.

<AlertBox variant="tip" title="Pourquoi Docker d'abord ?">
Un container vous permet de sentir ce que change Oh-My-Zsh — le prompt, les alias, les astuces du quotidien ci-dessous — sans changer votre shell de connexion ni éditer le moindre fichier sur votre machine. Ça ne vous plaît pas ? Supprimez le container, il ne reste rien.
</AlertBox>

Voici le Dockerfile que j'ai préparé. Il installe Oh-My-Zsh sans intervention et construit aussi un petit
terrain de jeu : une arborescence de dossiers profonde pour essayer `cd ...`, et un repository git avec un commit et un
fichier untracked pour que `gst` ait quelque chose à montrer :

<Snippet
  filename="Dockerfile"
  source="./files/Dockerfile"
  defaultOpen={false}
/>

Buildez-le et lancez-le :

<Terminal title="user@machine: ~/zsh-demo">
$ docker build -t zsh-demo .
[+] Building 22.1s (8/8) FINISHED
 ✔ exporting to image

$ docker run --rm -it zsh-demo
🐳 root ~/demo/a/b/c/d/e/f #
</Terminal>

Vous atterrissez directement dans `/root/demo/a/b/c/d/e/f` — six dossiers de profondeur, repo git déjà
initialisé. Essayez tout de suite les fonctionnalités de la section suivante :

<Terminal title="🐳 root ~/demo/a/b/c/d/e/f #">
$ cd ......
🐳 root ~/demo/a #

$ gst
On branch main
Untracked files:
  notes.txt

$ take /tmp/scratch
🐳 root /tmp/scratch #
</Terminal>

`cd ......` (six points) remonte cinq parents d'un coup. `gst` affiche le fichier untracked `notes.txt`
sans que vous tapiez `git status` — ça fonctionne depuis n'importe quelle profondeur du repo, puisque Git remonte
tout seul jusqu'à `.git`. `take` crée `/tmp/scratch` et vous y place. Appuyez sur <kbd>TAB</kbd>
après `cd ` pour voir l'autocomplétion des dossiers en action.

## Installation {#installation}

L'installation est plutôt simple, trois commandes suffisent :

<Terminal typewriter>
$ sudo apt-get update && sudo apt-get install zsh
$ chsh -s /usr/bin/zsh
$ sh -c "$(curl -fsSL https://raw.githubusercontent.com/ohmyzsh/ohmyzsh/master/tools/install.sh)"
</Terminal>

À la dernière instruction, on vous demandera si vous voulez changer le shell par défaut pour zsh ; répondez simplement `Y`es.

Et très vite, vous voyez un changement dans votre console :

![ZSH a été installé](./images/zsh_install.webp)

Le premier changement concerne le prompt. Là, je suis dans mon dossier blog et c'est un repository git. Oh-My-ZSH m'affiche donc cette info et, en plus, la branch courante sur laquelle je travaille (`master` ici).

Sympa, mais on peut faire bien mieux.

Il est temps d'installer un moteur de template appelé Powerlevel10k ([https://github.com/romkatv/powerlevel10k](https://github.com/romkatv/powerlevel10k)). Si vous préférez l'essayer dans un container jetable avant de toucher à votre machine, lisez <Link to="/blog/powerlevel10k_sandbox">Personnalisez votre prompt Linux avec Powerlevel 10k</Link>. Dans le paragraphe suivant, j'installe Powerlevel10k sur ma machine, allons-y.

### Powerlevel10k {#powerlevel10k}

<AlertBox variant="note" title="Powerlevel10k n'évolue plus">
Son auteur annonce un support très limité : pas de nouvelles fonctionnalités, et la plupart des bugs ne seront pas corrigés. Ça fonctionne toujours très bien et je continue à l'utiliser. Si vous préférez un prompt activement développé, regardez [Starship](https://starship.rs/), qui fonctionne aussi avec Bash, Fish et PowerShell.
</AlertBox>

L'installation est facile aussi, lancez simplement `git clone --depth=1 https://github.com/romkatv/powerlevel10k.git ${ZSH_CUSTOM:-$HOME/.oh-my-zsh/custom}/themes/powerlevel10k` dans votre console. Vous téléchargerez alors le template.

La deuxième action consiste à éditer le fichier `~/.zshrc`. Comme j'utilise VSCode, je le démarre, j'appuie sur <kbd>CTRL</kbd>+<kbd>O</kbd> et j'ouvre le fichier `~/.zshrc`.

Cherchez `ZSH_THEME` et mettez la valeur à `powerlevel10k/powerlevel10k`.

![Thème ZSH](./images/zsh_theme.webp)

Dernière étape : fermez votre console Linux actuelle et ouvrez-en une nouvelle. La première fois, vous obtiendrez l'assistant de configuration de Powerlevel10k :

![Configuration ZSH](./images/zsh_configuration.webp)

Répondez à toutes les questions et, au moment de définir vos préférences, choisissez simplement l'option qui vous plaît le plus.

![ZSH - Définissez vos préférences](./images/zsh_preferences.webp)

Une fois terminé, voici à quoi ressemble mon prompt :

![Powerlevel10k - Nouveau prompt](./images/powerlevel10k_prompt.webp)

Et c'est tellement mieux (et bien plus joli). En un clin d'œil, je sais que je suis dans mon dossier `blog`, que c'est un repository Git, que je suis sur la branch `main` et `?1` signifie que j'ai un fichier *untracked* ou *modifié* sur ma machine, pas encore poussé vers le repo central (GitHub ici).

À droite, on voit que je suis connecté en `root` sur ma machine. C'est affiché en rouge juste pour indiquer que j'ai les accès root.

#### Personnaliser le prompt {#customizing-the-prompt}

Bon, retirons cette partie puisque, oui, c'est ma machine perso, il est normal que je sois root vu que je n'ai qu'un seul compte local, et cette information ne m'apporte donc rien.

Powerlevel10k a une excellente documentation et, en lisant [How do I add username and/or hostname to prompt?](https://github.com/romkatv/powerlevel10k?tab=readme-ov-file#how-do-i-add-username-andor-hostname-to-prompt), on apprend comment la retirer de la même manière.

Éditez le fichier `~/.p10k.zsh`, cherchez `POWERLEVEL9K_RIGHT_PROMPT_ELEMENTS` puis trouvez son entrée `context` et commentez la ligne. Enregistrez le fichier, ouvrez une nouvelle console et bingo, la partie droite du prompt ne contient plus le nom d'utilisateur — vous avez maintenant sous les yeux le prompt montré en haut de cet article.

## Quelques fonctionnalités que j'utilise tous les jours {#some-features-i-use-daily}

Vous pourriez penser que ces fonctionnalités ne servent à rien, mais le fait est que je m'en sers énormément dans mon travail quotidien.

Par exemple, `take /tmp/new_folder` crée le dossier s'il n'existe pas encore et s'y place.

Soyons honnêtes, `take /tmp/new_folder` est plus simple et plus rapide que `mkdir -p /tmp/new_folder && cd $_`, non ?

<AlertBox variant="info" title="Take est juste une fonction personnalisée">
`take` est, en fait, une fonction définie dans le fichier `~/.oh-my-zsh/lib/functions.zsh`.

</AlertBox>

Une deuxième fonctionnalité, tellement bête mais tellement précieuse : `cd ..` suivi de deux, trois, ... points.

Imaginez que vous soyez dans le dossier `/tmp/new_folder/a/b/c/d/e/f` et que vous vouliez utiliser `cd ..` pour revenir au parent `a`. Avec ZSH, je peux juste taper `cd ......` et c'est top. `cd ..` remonte au premier parent, `cd ...` au grand-parent, et ainsi de suite.

Oh-My-ZSH se souvient aussi des dossiers que vous avez traversés dans le terminal courant. `dirs -v` les affiche, numérotés, et `cd -2` vous ramène au numéro 2 :

<Terminal source="./files/terminal_dirs.txt" />

Encore plus simple : tapez `cd -` et appuyez sur <kbd>TAB</kbd> pour choisir le dossier dans la liste.

Il y a aussi une fonctionnalité clé avec ZSH, c'est <kbd>TAB</kbd>. Imaginez que vous soyez dans un dossier contenant plusieurs sous-dossiers. Tapez simplement `cd ` (l'espace est vraiment important) et appuyez sur <kbd>TAB</kbd>. Vous obtenez la liste des sous-dossiers. Naviguez entre les suggestions avec <kbd>TAB</kbd> et appuyez sur <kbd>ENTER</kbd> pour en sélectionner un.

![ZSH - CD avec tab](./images/zsh_cd.webp)

Continuez ensuite, appuyez de nouveau sur <kbd>TAB</kbd> et vous pourrez sélectionner un sous-dossier, et ainsi de suite.

![ZSH - CD avec tab](./images/zsh_cd_again.webp)

<kbd>TAB</kbd> est donc utilisé par ZSH pour l'autocomplétion. Essayons autre chose : `head -` suivi de <kbd>TAB</kbd>. Comme vous le voyez ci-dessous, j'obtiens la liste des flags que je peux utiliser, je peux naviguer toujours avec <kbd>TAB</kbd> et continuer à taper ma ligne de commande.

![ZSH - autocomplétion de la commande head](./images/zsh_head_autocompletion.webp)

Côté alias, un que j'utilise plusieurs fois par jour est `gst` pour `git status`. Vous pouvez retrouver la liste de tous les alias Git dans votre fichier `/root/.oh-my-zsh/plugins/git/git.plugin.zsh`. Un autre bien pratique est `gwip`, pour committer toutes vos modifications en `work in progress`, ce qui vous permet de mettre votre travail courant de côté, de basculer sur une autre branch (par ex. pour traiter une issue) et, une fois terminé, de revenir sur votre branch de fonctionnalité et de récupérer votre travail. Facile.

Et bien sûr, il y en a d'autres — je ne sais probablement même plus qu'ils font partie de ZSH.

## Dépannage {#troubleshooting}

| Symptôme | Que faire |
| --- | --- |
| Un nouveau terminal ouvre toujours Bash | Déconnectez-vous et reconnectez-vous : `chsh` ne s'applique qu'aux nouvelles sessions. Sous WSL, lancez `wsl --shutdown` depuis Windows. |
| `chsh: PAM: Authentication failure` | `chsh` demande votre mot de passe Linux, et l'a refusé. Sur un serveur d'entreprise, votre compte est souvent géré de façon centralisée et `chsh` ne peut pas le modifier : voir ci-dessous. |
| `Insecure completion-dependent directories detected` | D'autres utilisateurs peuvent écrire dans les dossiers listés : voir ci-dessous. |
| ZSH est cassé après une modification de `~/.zshrc` | Lancez `zsh -f` : ça démarre ZSH sans lire votre `~/.zshrc`, vous pouvez donc le réparer. |

**Quand `chsh` n'est pas utilisable**, laissez Bash démarrer ZSH pour vous, en ajoutant ceci à la fin de votre `~/.bashrc` :

```bash title="~/.bashrc"
# Only for interactive shells, so that scripts, scp and rsync keep working
if [[ $- == *i* ]] && command -v zsh >/dev/null; then
  exec zsh
fi
```

**Pour les dossiers non sécurisés**, retirez la permission d'écriture des autres utilisateurs, puis redémarrez ZSH :

<Terminal source="./files/terminal_compaudit.txt" />

### Désinstaller Oh-My-ZSH {#uninstalling-oh-my-zsh}

Lancez `uninstall_oh_my_zsh`. Ça supprime `~/.oh-my-zsh`, vous rend votre shell par défaut précédent et propose de restaurer le `~/.zshrc` que vous aviez avant l'installation.

## Conclusion {#conclusion}

Trois commandes installent Zsh et Oh-My-Zsh, un `git clone` et une ligne `ZSH_THEME` amènent le prompt Powerlevel10k, et une seule entrée commentée dans `~/.p10k.zsh` supprime le bruit dont vous n'avez pas besoin. À partir de là, les gains sont permanents : `take`, `cd ...`, la complétion <kbd>TAB</kbd> et `gst` sont tapés des dizaines de fois par jour sans même y penser.

Il y a bien, bien plus, comme les <Link to="/blog/tags/zsh">plugins</Link>. Au programme ensuite, <Link to="/blog/zsh-plugin-autosuggestions">zsh-autosuggestions</Link> et <Link to="/blog/zsh-syntax-highlighting">zsh-syntax-highlighting</Link>, deux incontournables une fois Oh-My-Zsh en place.
