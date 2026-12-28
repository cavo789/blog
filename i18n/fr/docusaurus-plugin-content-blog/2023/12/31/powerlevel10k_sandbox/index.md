---
slug: powerlevel10k_sandbox
title: Personnalisez votre prompt Linux avec Powerlevel10k
date: 2023-12-31
description: Testez et personnalisez le thème Zsh Powerlevel10k pour votre prompt Linux ou WSL dans un bac à sable Docker sûr, avant de vous lancer dans une installation complète.
authors: [christophe]
image: /img/v2/customization_prompt.webp
series: Customize your shell with ZSH
mainTag: customization
tags:
  - customization
  - docker
  - wsl
  - zsh
language: fr
review_date: 2026-07-30
updates:
  - date: 2026-12-28
    note: "Added a note on the limited support of Powerlevel10k, and Starship as an alternative."
---
![Personnalisez votre prompt Linux avec Powerlevel10k](/img/v2/customization_prompt.webp)

<TLDR>
Cet article montre comment essayer le thème de prompt Zsh Powerlevel10k sans aucun risque, grâce à un container Alpine Docker jetable (une seule commande, tirée du README officiel) : tout — git, zsh, nano, le thème et son assistant de configuration — tourne entièrement en RAM et disparaît au `exit`. De quoi décider si vous voulez l'installer pour de vrai, sans toucher à votre machine.
</TLDR>

Quand vous travaillez sous Linux (donc aussi avec WSL), il existe de nombreuses façons de personnaliser votre prompt. Une des solutions les plus simples est d'utiliser [Powerlevel10k](https://github.com/romkatv/powerlevel10k) et son assistant.

Dans cet article, nous allons utiliser un container Docker juste pour : *tester et jeter*. Vous verrez exactement à quoi ressemble le prompt, vous jouerez avec l'assistant, et votre propre machine restera intacte.

L'astuce vient de [https://github.com/romkatv/powerlevel10k/blob/master/README.md](https://github.com/romkatv/powerlevel10k/blob/master/README.md#try-it-in-docker)

<!-- truncate -->

## À quoi ressemble Powerlevel10k {#what-powerlevel10k-looks-like}

Voici mon propre prompt, une fois l'assistant passé :

![Un prompt Powerlevel10k](./images/p10k-prompt.webp)

Lisez-le de gauche à droite : le dossier courant, puis la branch git (`main`) avec `?1` qui m'indique qu'un fichier est modifié et pas encore commité, puis — côté droit — une coche verte pour la commande précédente, l'identité `root@AVONTURE-RACOUR` sous laquelle je suis connecté, et l'heure de fin de la commande.

Tout ça, en permanence, sans taper `git status` ni `whoami`. Voilà l'argument ; le reste de cet article explique comment l'essayer sans toucher à votre machine.

## L'essayer sans rien installer {#try-it-without-installing-anything}

En lançant l'unique commande ci-dessous, vous allez télécharger une toute petite image Linux Alpine, puis démarrer quelques initialisations comme l'installation de `git`, `nano`, `zsh`, ... Le repository Powerlevel10k sera téléchargé depuis Github et son assistant sera lancé.

<Terminal typewriter source="./files/terminal-1.txt" />

Répondez aux questions de l'assistant, jouez avec le résultat, et décidez si vous voulez l'adopter ou non.

<AlertBox variant="note" title="Tout se passe en RAM ; rien sur votre disque">
Lancer la commande `docker run` ci-dessus téléchargera une image Docker Alpine Linux sur votre disque (moins de 7 MB) puis installera des binaires dans le container en cours d'exécution. En quittant le container avec la commande `exit`, rien ne restera sur votre disque. Idéal pour tester.

</AlertBox>

## Pourquoi je l'ai gardé {#why-i-kept-it}

- Quand une instruction est terminée, le nouveau prompt affiche le temps qu'elle a pris, pratique quand vous cherchez à optimiser une commande,
- À droite, vous voyez immédiatement si l'instruction a échoué, avec un affichage rouge et le code d'erreur (`exitcode`),
- Il s'intègre très bien avec <Link to="/blog/windows-terminal">Windows Terminal</Link> si vous êtes sous WSL, et avec la configuration modulaire décrite dans <Link to="/blog/modular-zsh-workflow">Beyond the Monolith - Organizing Your ZSH Workflow Like a Pro</Link>,
- Et, bien sûr, l'aspect visuel, qui est plutôt sympa.

Et aussi, parce que je travaille quotidiennement dans des containers Docker, utiliser Powerlevel10k en local me donne une indication visuelle forte pour me rappeler à tout moment si je suis en local ou dans un container.

<AlertBox variant="note" title="Bon à savoir avant de l'adopter">
L'auteur de Powerlevel10k annonce un support très limité : pas de nouvelles fonctionnalités, et la plupart des bugs ne seront pas corrigés. Le thème fonctionne toujours très bien, et c'est toujours celui que j'utilise. [Starship](https://starship.rs/) est l'alternative à considérer si vous voulez un prompt en développement actif.
</AlertBox>

## Conclusion {#conclusion}

L'intérêt de ce bac à sable, c'est que la décision ne vous coûte rien : vous tapez une commande, vous regardez le prompt pendant deux minutes, et vous tapez `exit`. Ce que vous avez répondu à l'assistant disparaît avec le container.

Si ce que vous avez vu vous a plu, passez à l'installation réelle : <Link to="/blog/zsh-install">How to install Oh-My-ZSH</Link> couvre l'installation sur disque (Oh-My-Zsh d'abord, puis Powerlevel10k), et le [guide d'installation](https://github.com/romkatv/powerlevel10k#installation) officiel donne les détails pour toutes les autres configurations.
