---
slug: atuin-bash-history
title: Atuin — Boostez l'historique de votre shell avec une base de données consultable et horodatée
description: Fatigué de perdre vos commandes dans le labyrinthe du CTRL+R par défaut ? Atuin remplace l'historique de votre shell par une TUI complète adossée à SQLite — horodatage, contexte, synchronisation multi-machines, et une comparaison claire avec la recherche d'historique basée sur FZF.
authors: [christophe, claude]
image: /img/v2/atuin.webp
mainTag: bash
tags: [bash, linux, zsh]
date: 2026-09-14
ai_assisted: true
updates:
  - date: 2026-12-26
    note: "Fixed the filter shortcut (CTRL+R, not CTRL+F) and the way to keep the CTRL+R of FZF; bash-preexec is now bundled with Atuin."
---
![Atuin — Supercharge Your Shell History](/img/v2/atuin.webp)

<!-- cspell:ignore atuin atuinsh preexec rcaloras yarnn randomblob -->

<TLDR>
L'historique par défaut du shell est un cimetière de commandes que vous ne retrouverez jamais : pas d'horodatage, pas de contexte, 500 lignes et puis plus rien. Atuin le remplace par une TUI adossée à SQLite qui enregistre chaque commande avec son code de sortie, son répertoire de travail, sa durée et son horodatage. Vous obtenez un <kbd>CTRL</kbd>+<kbd>R</kbd> instantanément amélioré, avec filtrage par host ou par dossier, sans sacrifier votre historique existant. La seconde moitié de cet article détaille l'installation sur Bash et ZSH, et se termine par une comparaison frontale avec l'approche classique FZF + history.
</TLDR>

Zut, ça recommence. J'ai tapé <kbd>CTRL</kbd>+<kbd>R</kbd>, cherché cette longue commande `docker run` écrite il y a trois semaines, et rien — ou pire, la mauvaise version de mardi dernier. L'historique bash par défaut, c'est juste... pas suffisant. Cinq cents lignes, pas d'horodatage, aucun contexte sur le dossier où vous étiez ni sur le fait que la commande ait réussi ou non.

<Link to="/blog/linux-history">J'ai déjà écrit sur les astuces de l'historique natif</Link> — `HISTSIZE`, `HISTTIMEFORMAT`, `fc`, la recherche inversée — et ça aide. Mais ce sont des contournements, pas une solution. Vous cherchez toujours dans un fichier texte plat, sans aucune donnée structurée.

Atuin change complètement la donne.

<!-- truncate -->

<QuickJump
  links={[
    { label: "Le voir à l'œuvre", to: "#seeing-it-in-action-with-docker" },
    { label: "L'installer pour de vrai", to: "#installing-atuin" },
    { label: "Atuin vs FZF", to: "#atuin-vs-fzf-history" },
  ]}
/>

## Qu'est-ce qu'Atuin ? {#what-is-atuin}

[Atuin](https://github.com/atuinsh/atuin) (le nom est un clin d'œil à la tortue-monde de Terry Pratchett) est un remplaçant de l'historique du shell. Au lieu d'ajouter les commandes à `~/.bash_history`, il écrit chaque commande dans une base SQLite locale avec des métadonnées riches :

- **Horodatage** — quand l'avez-vous lancée ?
- **Durée** — combien de temps a-t-elle pris ?
- **Code de sortie** — a-t-elle réussi ?
- **Répertoire de travail** — où étiez-vous ?
- **Nom d'host** — sur quelle machine ?

Quand vous appuyez sur <kbd>CTRL</kbd>+<kbd>R</kbd>, au lieu du minuscule prompt de recherche incrémentale inversée, Atuin ouvre une TUI plein écran où vous pouvez taper, filtrer par host ou par répertoire, et naviguer avec les flèches. Ça fonctionne sur Bash, ZSH, Fish et Nushell. Une synchronisation cloud chiffrée de bout en bout, optionnelle, permet de partager l'historique entre machines — mais elle est entièrement opt-in ; Atuin fonctionne parfaitement hors ligne et en local.

<AlertBox variant="note" title="Aucun cloud requis">
La synchronisation d'Atuin est opt-in. Si vous ne lancez jamais `atuin register` ni `atuin login`, votre historique reste 100 % local dans `~/.local/share/atuin/history.db`. Cet article se concentre uniquement sur l'expérience locale.
</AlertBox>

## Le voir à l'œuvre avec Docker {#seeing-it-in-action-with-docker}

*Vous connaissez déjà Atuin, ou vous le voulez simplement sur votre machine ? [Passez directement à l'installation](#installing-atuin) — ce chapitre n'est qu'un container jetable pour l'essayer sans risque.*

Vous me connaissez bien maintenant — j'aime containeriser les choses. Avant d'installer quoi que ce soit sur votre machine, lançons un container jetable pour sentir ce que donne Atuin en pratique.

<AlertBox variant="tip" title="Pourquoi Docker d'abord ?">
Un container Docker vous permet de tester Atuin sans toucher à la configuration réelle de votre shell. Si ça ne vous plaît pas, vous supprimez le container. Aucun hook résiduel dans votre `~/.bashrc`.
</AlertBox>

Deux fichiers dans un dossier — et les deux sont de **l'échafaudage de démo, rien d'autre**. `seed-history.sh` en particulier ne fait pas partie de l'utilisation d'Atuin : son seul rôle est de fabriquer un historique plausible pour que l'écran suivant ait quelque chose à montrer. Aucun de ces fichiers n'a sa place sur votre propre machine, où [installer Atuin](#installing-atuin) se résume à un `brew install`.

<ProjectSetup folderName="/tmp/atuin-demo">
  <Guideline>
    Construisez l'image et démarrez le container : `docker build -t atuin-demo . && docker run --rm -it atuin-demo`
  </Guideline>

  <Snippet filename="Dockerfile" source="./files/Dockerfile" />
  <Snippet filename="seed-history.sh" source="./files/seed-history.sh" />
</ProjectSetup>

<Terminal title="user@machine: ~/atuin-demo">
$ docker build -t atuin-demo .
[+] Building 28.3s (8/8) FINISHED
 ✔ exporting to image

$ docker run --rm -it atuin-demo
Atuin history seeded with 51 commands.
root@4f2a1b3c9d8e:/#
</Terminal>

Ne tapez rien — appuyez directement sur <kbd>CTRL</kbd>+<kbd>R</kbd> :

<Terminal>
[atuin] > _
──────────────────────────────────────────────────────────────────────────
  1  [exit 0]  1s     12m   ~/projects/blog  docker compose up -d
  2  [exit 0]  320ms  15m   ~/projects/blog  git status
  3  [exit 1]  90ms   18m   ~/projects/blog  git push origin main
  4  [exit 0]  140ms  21m   ~/projects/blog  git pull --rebase
  5  [exit 0]  12s    26m   ~/projects/blog  yarn build
  6  [exit 0]  760ms  34m   ~/projects/blog  yarn lint
  7  [exit 0]  95ms   41m   ~/projects/blog  rg --type md "atuin" .
  8  [exit 0]  210ms  47m   ~/projects/blog  fzf --preview 'bat --color=always {}'
  9  [exit 127] 30ms  55m   ~/projects/blog  yarnn start
 10  [exit 0]  45ms   58m   ~/projects/blog  yarn start
──────────────────────────────────────────────────────────────────────────
  ↑/↓ navigate  Enter select  Ctrl+R filter  Esc quit
</Terminal>

Code de sortie, durée, horodatage et répertoire de travail — le tout dans une seule vue. L'entrée 9 est typiquement ce qu'on ne voit qu'avec Atuin : une faute de frappe (`yarnn`) morte avec le code de sortie 127, juste à côté de la commande corrigée qui a suivi trois minutes plus tard.

Maintenant, tapez. Tapez `git` et la liste se réduit aux commandes git ; tapez `docker` et vous atteindrez des commandes lancées dans un *autre* répertoire de projet, et même sur une autre machine — les données de démo couvrent deux noms d'host et trois sessions de shell, donc appuyer à nouveau sur <kbd>CTRL</kbd>+<kbd>R</kbd>, ce qui bascule entre les filtres (global, host, session, répertoire), a vraiment de quoi s'occuper.

Cet historique ne sort pas de nulle part : `seed-history.sh` l'écrit directement dans la base SQLite d'Atuin avant le démarrage du shell — son commentaire d'en-tête explique pourquoi, si vous êtes curieux. Passons d'abord à la vraie installation.

## Installer Atuin {#installing-atuin}

Si vous voulez garder Atuin en permanence sur votre machine (et ce sera le cas après la démo), prenez votre gestionnaire de packages. Atuin est dans tous les gestionnaires habituels, et c'est de loin la façon la moins excitante de l'obtenir — ce qui est exactement ce qu'on attend d'une installation.

### Utilisez simplement Homebrew {#just-use-homebrew}

<Terminal title="user@machine: ~">
$ brew install atuin
</Terminal>

C'est tout. La formule `atuin` de Homebrew suit l'upstream de près — 18.22.0 à l'heure où j'écris, la même version que la dernière release GitHub — et elle fournit une bottle précompilée pour **Linux comme pour macOS**, c'est donc aussi la bonne réponse sous WSL.

La formule elle-même est publique et relue via une pull request, le binaire provient d'une bottle construite par la CI de Homebrew, et `brew upgrade atuin` la maintiendra à jour plus tard — vous n'aurez pas besoin de revenir sur cette page pour ça.

<Details label="Vous n'avez pas encore Homebrew ?">

Installer Homebrew lui-même implique un `curl` redirigé dans `bash` — j'ai fait exactement ça <Link to="/blog/reduce-image-size">dans un article précédent</Link>, et c'est la commande que brew.sh publie. Inutile de prétendre le contraire.

Une chose rend l'affaire meilleure que la moyenne : le script vit dans le repository public [`Homebrew/install`](https://github.com/Homebrew/install), vous pouvez donc épingler une révision que vous avez réellement lue plutôt que d'exécuter ce qui traîne sur la branch aujourd'hui.

```bash
SHA=8949852f785a3bacaba2a979d0790337950b0a4a
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/${SHA}/install.sh)"
```

Sur Apple Silicon, vous pouvez sauter tout ça : Homebrew fournit un [`Homebrew.pkg`](https://github.com/Homebrew/brew/releases/latest) signé.

</Details>

<AlertBox variant="note" title="Il n'y a pas de package apt">
Atuin n'est **pas** dans les repositories Debian ou Ubuntu, inutile donc de chercher `apt install atuin`. Si vous avez une toolchain Rust, `cargo install atuin` est une autre voie honnête : il compile depuis les sources publiées plutôt que de faire confiance à un binaire précompilé.
</AlertBox>

### Sous Windows : winget {#on-windows-winget}

Le lecteur habituel de ce blog tourne sous WSL, donc celui-ci mérite un mot à part. Atuin est dans le Windows Package Manager :

<Terminal title="PS C:\\Users\\christophe">
PS> winget install -e --id Atuinsh.Atuin
</Terminal>

Même type de garantie qu'avec Homebrew : le manifeste vit dans le repository public `microsoft/winget-pkgs`, relu par pull request, et épingle le SHA-256 de l'installeur ; winget refuse donc tout ce qui ne correspond pas.

<AlertBox variant="caution" title="Windows et WSL sont deux historiques distincts">
`winget` installe `atuin.exe`, le build Windows — il vous donne Atuin dans PowerShell et CMD, **pas** dans votre shell WSL. Si vous vivez dans WSL, l'historique qui vous intéresse vraiment est celui enregistré par le binaire *Linux*, installé dans votre distribution, avec sa propre base sous `~/.local/share/atuin/`. Installez les deux si vous voulez les deux ; ce sont deux installations et deux historiques sans rapport.
</AlertBox>

### Sans gestionnaire de packages {#without-a-package-manager}

<Details label="Téléchargez le binaire de la release et vérifiez-le">

<Vars version="18.22.0" />

Chaque release fournit un binaire simple. Prenez le build **musl** : il est lié statiquement et tourne partout, alors que la variante `-gnu` exige une glibc récente et meurt avec `GLIBC_2.39 not found` sur les distributions plus anciennes.

<Terminal title="user@machine: ~">
$ V=%%version=18.22.0%%
$ BASE=https://github.com/atuinsh/atuin/releases/download/v$V
$ curl -fsSLO $BASE/atuin-x86_64-unknown-linux-musl.tar.gz
$ curl -fsSLO $BASE/atuin-x86_64-unknown-linux-musl.tar.gz.sha256
$ sha256sum -c atuin-x86_64-unknown-linux-musl.tar.gz.sha256
atuin-x86_64-unknown-linux-musl.tar.gz: OK
</Terminal>

Ensuite, mettez-le dans votre `PATH` :

<Terminal title="user@machine: ~">
$ tar -xzf atuin-x86_64-unknown-linux-musl.tar.gz
$ sudo install -m 755 atuin-x86_64-unknown-linux-musl/atuin /usr/local/bin/atuin
$ atuin --version
atuin %%version=18.22.0%%
</Terminal>

Les releases d'Atuin embarquent aussi des [attestations de build signées](https://docs.github.com/en/actions/security-for-github-actions/using-artifact-attestations/using-artifact-attestations-to-establish-provenance-for-builds) — une preuve cryptographique du workflow qui a produit le binaire, vérifiable avec `gh attestation verify`. Bon à savoir ; pas indispensable pour démarrer.

</Details>

### En dernier recours : le one-liner officiel {#last-resort-the-official-one-liner}

La documentation d'Atuin met en avant un `curl` redirigé directement dans `sh`. Vous le croiserez partout, je ne vais donc pas faire comme s'il n'existait pas — mais vous devrez aller le chercher, et lire ceci d'abord.

<AlertBox variant="danger" title="Ceci confie votre machine à celui qui contrôle ce domaine">
`curl … | sh` télécharge un script et l'exécute **immédiatement**, avec vos propres droits, sans que vous en voyiez une seule ligne. Si `setup.atuin.sh` est compromis un jour — domaine détourné, identifiant fuité, entrée de CDN empoisonnée — alors ce que l'attaquant y a laissé s'exécute sur votre machine à la seconde où vous appuyez sur Entrée. Pas de signature à vérifier, pas de révision à épingler, pas de diff à lire, et aucune trace ensuite.

Les flags `--proto '=https' --tlsv1.2` ne sont pas la garantie qu'ils semblent être : ils sécurisent le *transport*, et ne disent strictement rien sur le contenu qui arrive.

Utilisez `brew install atuin` plus haut, ou l'installation du binaire vérifié juste au-dessus. Ne prenez celui-ci que sur une machine qui n'a ni l'un ni l'autre.

<Details label="Je comprends le risque — montrez-moi quand même la commande">

<Terminal title="user@machine: ~">
$ curl --proto '=https' --tlsv1.2 -LsSf https://setup.atuin.sh | sh
</Terminal>

</Details>

</AlertBox>

## Brancher Atuin sur votre shell {#wiring-atuin-into-your-shell}

Quelle que soit la voie choisie, le binaire est sur votre machine mais votre shell ignore encore son existence — <kbd>CTRL</kbd>+<kbd>R</kbd> est inchangé pour l'instant. Le brancher prend une ligne.

### Bash {#bash}

Ajoutez cette ligne à la **fin** de votre `~/.bashrc` :

```bash title="~/.bashrc"
eval "$(atuin init bash)"
```

<AlertBox variant="note" title="bash-preexec est intégré">
`bash-preexec` est une petite bibliothèque de hooks qui donne à Bash le mécanisme `precmd` / `preexec` que ZSH possède nativement ; Atuin s'en sert pour attraper une commande avant et après son exécution, c'est comme ça qu'il enregistre le code de sortie et la durée. Atuin l'embarque depuis la version 18.18 et le charge tout seul, sauf si vous utilisez déjà `bash-preexec` ou `ble.sh`. Vous n'avez rien à installer.
</AlertBox>

Rechargez ensuite votre shell :

<Terminal title="user@machine: ~">
$ source ~/.bashrc
</Terminal>

### ZSH {#zsh}

Si vous utilisez déjà ZSH (et vous devriez — <Link to="/blog/zsh-install">voici comment le mettre en place</Link>), Atuin s'intègre encore plus proprement car ZSH dispose de hooks `preexec`/`precmd` natifs. Aucune dépendance supplémentaire.

Ajoutez dans `~/.zshrc` :

```zsh title="~/.zshrc"
eval "$(atuin init zsh)"
```

Puis rechargez :

<Terminal title="user@machine: ~">
$ source ~/.zshrc
</Terminal>

Si vous suivez <Link to="/blog/modular-zsh-workflow">un workflow ZSH modulaire</Link>, placez la ligne `eval` dans son propre fichier — par exemple `~/.zsh/plugins/atuin.zsh` — et sourcez-le depuis votre `~/.zshrc` principal. Votre configuration reste propre et facile à activer ou désactiver.

## Importer votre historique existant {#import-your-existing-history}

Atuin importe votre `~/.bash_history` ou `~/.zsh_history` actuel au premier lancement. Vous pouvez aussi le déclencher manuellement :

<Terminal title="user@machine: ~">
$ atuin import auto
 ✓  Importing history from /home/christophe/.bash_history
   Imported 4 823 commands
</Terminal>

Vos anciennes commandes sont maintenant dans la base avec leurs horodatages d'origine (s'il y en avait). Vous ne perdez rien.

## Configurer Atuin {#configuring-atuin}

La configuration d'Atuin vit dans `~/.config/atuin/config.toml`. Les valeurs par défaut sont raisonnables, mais quelques options méritent d'être connues :

```toml title="~/.config/atuin/config.toml"
# How Atuin matches what you type
search_mode = "fuzzy"      # or "prefix", "fulltext"

# Filter by current directory by default (press CTRL+R again in the TUI to switch)
filter_mode = "global"     # or "host", "session", "directory"

# Show the full command, not a truncated one
show_preview = true

# Inline TUI instead of full-screen overlay
style = "compact"          # or "full", "auto"
```

Redémarrez votre shell après édition pour appliquer les changements.

## Atuin vs FZF history {#atuin-vs-fzf-history}

<Link to="/blog/linux-fzf-introduction">FZF</Link> est la référence absolue de la recherche floue dans le terminal — y compris pour l'historique du shell via <kbd>CTRL</kbd>+<kbd>R</kbd> quand il est branché avec le `fzf-history-widget`. Alors, comment Atuin se compare-t-il ?

| Fonctionnalité | Atuin | FZF + history |
| --------- | ------- | --------------- |
| **Backend** | Base SQLite | Fichier texte plat |
| **Horodatage** | Toujours enregistré | Seulement si `HISTTIMEFORMAT` est défini |
| **Code de sortie** | Oui | Non |
| **Durée** | Oui | Non |
| **Répertoire de travail** | Oui | Non |
| **Synchronisation multi-machines** | Oui (opt-in, chiffrée E2E) | Non |
| **Recherche floue** | Oui (intégrée) | Oui (via FZF) |
| **Filtrage par répertoire** | Oui (`CTRL+R` à nouveau dans la TUI) | Non |
| **Filtrage par host** | Oui | Non |
| **Shells supportés** | Bash, ZSH, Fish, Nu | Bash, ZSH, Fish |
| **Dépendances** | Un binaire | Binaire FZF + plugin de shell |
| **Import de l'historique existant** | Oui | Sans objet (lit déjà le même fichier) |
| **Configuration** | Fichier TOML | Variables de shell |
| **TUI** | Panneau plein écran | En ligne (ou plein écran avec `--height=100%`) |

Aucun n'est strictement meilleur — ça dépend de vos besoins :

- **Prenez FZF** si vous l'avez déjà branché dans votre workflow pour autre chose (recherche de fichiers, branches git, contextes kubectl…) et que vous n'avez besoin que d'une recherche inversée basique. L'intégration <kbd>CTRL</kbd>+<kbd>R</kbd> de FZF est légère et ne demande ni daemon ni base de données.
- **Prenez Atuin** si vous tenez au **pourquoi** d'une commande (code de sortie, durée, répertoire) et que vous voulez un historique qui survit aux migrations de machine et se corrèle entre hosts. Le modèle base de données rend la recherche d'Atuin structurellement plus riche.

Les deux ne s'excluent pas. Certains utilisent les deux : Atuin pour <kbd>CTRL</kbd>+<kbd>R</kbd> (recherche structurée et horodatée) et FZF pour tout le reste (navigation dans les fichiers, complétions floues). <Link to="/blog/fzf-ripgrep">Combiner FZF avec ripgrep</Link> pour la recherche dans le code reste un cas d'usage différent, qu'Atuin ne touche jamais.

<AlertBox variant="tip" title="Désactiver le CTRL+R d'Atuin pour garder celui de FZF">

Si vous voulez qu'Atuin enregistre l'historique en silence tout en gardant le raccourci <kbd>CTRL</kbd>+<kbd>R</kbd> de FZF, ajoutez un flag à la ligne `eval` de votre `~/.zshrc` (ou `~/.bashrc`, avec `bash` au lieu de `zsh`) :

```zsh title="~/.zshrc"
eval "$(atuin init zsh --disable-ctrl-r)"
```

Atuin continuera à capturer et stocker les commandes ; il n'interceptera simplement plus la touche. Les versions récentes acceptent aussi `bind_ctrl_r = false` dans `config.toml`.
</AlertBox>

## Conclusion {#conclusion}

La recherche inversée <kbd>CTRL</kbd>+<kbd>R</kbd> par défaut a été conçue à une époque où 500 commandes paraissaient largement suffisantes. Ce n'est plus le cas — pas quand vous jonglez entre builds Docker, workflows git, sessions SSH sur une demi-douzaine d'hosts et fonctions de shell qui vous ont pris une heure à mettre au point. Atuin donne à cet historique la structure qu'il mérite : une vraie base de données, de vrais horodatages, un vrai contexte.

La démo Docker est le meilleur moyen de sentir la différence sans s'engager. Lancez-la, appuyez sur <kbd>CTRL</kbd>+<kbd>R</kbd>, et trois semaines d'historique vous attendent déjà — vous verrez immédiatement pourquoi un fichier plat ne suffit pas. Si vous êtes déjà <Link to="/blog/linux-fzf-introduction">utilisateur de FZF</Link>, ne voyez pas Atuin comme un remplaçant — voyez-le comme ce qui arrive quand on applique le principe « les données structurées battent le texte brut » à l'outil que vous utilisez plus que tout autre.

Désormais, chaque fois que j'oublie cette incantation `tar` parfaite ou le répertoire dans lequel j'étais quand ce script a enfin fonctionné, Atuin s'en souviendra pour moi.
