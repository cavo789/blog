---
slug: docker-vhdx-guard
title: "Docker remplit mon disque sans arrêt : deux tâches planifiées pour l'en empêcher"
authors: [christophe, claude]
image: /img/v2/docker-vhdx-guard.webp
series: Docker Desktop - Keep your disk under control
mainTag: windows
tags: [docker, windows, wsl]
date: 2026-12-31
description: "Deux scripts PowerShell, sans droits admin : un nettoyage Docker quotidien, et un garde-fou qui arrête Docker avant que docker_data.vhdx ne bloque Windows."
ai_assisted: true
updates:
  - date: 2026-12-31
    note: "Ajout d'une capture de l'avertissement affiché par docker-guard.ps1."
---

![Docker remplit mon disque sans arrêt : deux tâches planifiées pour l'en empêcher](/img/v2/docker-vhdx-guard.webp)

<!-- cspell:ignoreCase VHDX vhdx fstrim diskpart USERPROFILE LOCALAPPDATA -->

<TLDR>
`docker-prune.ps1` nettoie Docker tous les jours à 8h00, ou plus tard si le PC était éteint. `docker-guard.ps1` vérifie le disque toutes les 15 minutes : il nettoie quand l'espace vient à manquer et, en dernier recours, arrête Docker. Les deux scripts installent eux-mêmes leur tâche planifiée, sans droits admin.
</TLDR>

Ce matin, il restait moins de 600 Mo sur mon disque `C:`. Le coupable, pour la cinquième fois, était `docker_data.vhdx`, le disque virtuel où Docker Desktop stocke tout.

Compacter ce fichier demande des droits admin, que je n'ai pas sur mon portable professionnel. Et c'est la trêve de fin d'année : mes collègues de l'IT ne pourront pas se connecter à mon PC avant, oh mon dieu, *six jours*.

Je m'en suis donc sorti seul, avec la seule option qui restait : le ***Reset to factory defaults*** de Docker Desktop, qui supprime toutes les images, containers et volumes. J'ai déjà expliqué <Link to="/blog/wsl-docker-vhdx-cleanup">comment faire sans perdre vos volumes</Link>.

Il n'y aura pas de sixième fois. Voici les deux tâches planifiées qui gardent désormais mon `.vhdx` sous contrôle, et qui arrêtent Docker avant qu'il ne bloque à nouveau Windows. Aucun droit admin nécessaire.

<!-- truncate -->

## Ce que font les deux tâches {#what-the-two-tasks-do}

<!-- AUTHOR-CHECK(screenshot): screenshot of the Yes/No window of docker-guard.ps1, to place right after the table -->

| Situation | Ce qui se passe | Script |
| --- | --- | --- |
| Tous les jours à 8h00 | L'ancien cache de build et les anciennes images inutilisées sont supprimés | `docker-prune.ps1` |
| `.vhdx` au-dessus de 80 Go, ou moins de 40 Go libres sur `C:` | Nettoyage complet, une fois par jour au maximum, puis un avertissement | `docker-guard.ps1` |
| Moins de 15 Go libres sur `C:` | Docker est arrêté et une question apparaît à l'écran | `docker-guard.ps1` |

Les containers et les volumes ne sont jamais supprimés.

Quand le `.vhdx` dépasse 80 Go, `docker-guard.ps1` affiche cet avertissement :

![L'avertissement de Docker guard : docker_data.vhdx fait 106,2 Go, 142,5 Go libres sur C:, les images inutilisées et le cache de build ont été nettoyés](./images/docker-guard-warning.webp)

## Pourquoi un prune seul ne suffit pas {#why-a-prune-alone-is-not-enough}

- **Le fichier ne rétrécit pas.** `docker prune` libère de l'espace *à l'intérieur* du `.vhdx`. Docker le réutilise, mais Windows ne récupère rien tant que le fichier n'est pas compacté.
- **Un disque peut se remplir en pleine journée**, entre deux nettoyages. Quelque chose doit le surveiller.
- **Le *Disk usage limit* de Docker Desktop n'est pas pour WSL 2.** La [documentation](https://docs.docker.com/desktop/settings-and-maintenance/settings/) le mentionne pour Mac, Linux et Windows avec Hyper-V.
- **La limite du cache de build ne couvre que le cache de build.** La valeur `defaultKeepStorage` dans *Settings → Docker Engine* est bonne à garder, mais les images, les containers et les <Link to="/blog/docker-volumes">volumes</Link> l'ignorent.

## Script 1 : le nettoyage quotidien {#script-1-the-daily-cleanup}

Enregistrez ce script sous le nom `docker-prune.ps1` dans votre dossier utilisateur, `$env:USERPROFILE` en PowerShell (lancez `explorer $env:USERPROFILE` pour l'ouvrir) :

<Snippet filename="docker-prune.ps1" source="./files/docker-prune.ps1" defaultOpen={false} />

Laissez-le ensuite créer sa tâche planifiée :

```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\docker-prune.ps1" -Install
```

<AlertBox variant="tip" title="Pas besoin d'être administrateur local">
Windows permet à n'importe quel utilisateur de créer des tâches planifiées pour son propre compte. Ouvrez PowerShell normalement, pas avec *Exécuter en tant qu'administrateur*. La tâche s'exécute sous votre compte, avec vos droits, et uniquement quand vous êtes connecté. Même chose pour le second script.
</AlertBox>

Voici ce qu'il supprime :

| Élément | Règle |
| --- | --- |
| Cache de build | Inutilisé depuis plus de 7 jours |
| Images sans tag | Toutes celles qu'aucun container n'utilise, même récentes |
| Autres images | Créées il y a plus de 7 jours et utilisées par aucun container |

<AlertBox variant="caution" title="Pour les images, les 7 jours partent de la création">
Le filtre `until=168h` regarde la date à laquelle l'image a été **construite**, pas la date à laquelle vous l'avez téléchargée. Une image `alpine` récupérée hier mais construite il y a un mois est supprimée si aucun container ne l'utilise, et Docker la retéléchargera la prochaine fois que vous en aurez besoin.
</AlertBox>

### Tester {#test-it}

Ces commandes lancent un vrai nettoyage, puis affichent la fin du log :

```powershell
Start-ScheduledTask -TaskName "Docker-Daily-Prune"
Get-Content "$env:USERPROFILE\docker-prune.log" -Tail 40
```

Le script attend jusqu'à 30 minutes que Docker soit prêt, le log peut donc mettre un moment à se remplir.

<AlertBox variant="note" title="Vous venez de mon article précédent ?">
Il proposait une tâche hebdomadaire, `Docker-Weekly-Prune`. La quotidienne la remplace : `Unregister-ScheduledTask -TaskName "Docker-Weekly-Prune"`.
</AlertBox>

### Et si le PC est éteint à 8h00 ? {#what-if-the-pc-is-off-at-800}

Par défaut, Windows saute une tâche manquée. Le script installe la sienne avec `-StartWhenAvailable`, Windows rattrape donc le retard : allumez votre PC à 8h50 et le nettoyage démarre peu après, souvent dans la dizaine de minutes.

Il positionne aussi `-AllowStartIfOnBatteries` et `-DontStopIfGoingOnBatteries`, parce qu'une tâche planifiée ne démarre pas sur batterie par défaut.

## Script 2 : le garde-fou {#script-2-the-guard}

Enregistrez celui-ci sous le nom `docker-guard.ps1`, dans le même dossier :

<Snippet filename="docker-guard.ps1" source="./files/docker-guard.ps1" defaultOpen={false} />

Et installez-le :

```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\docker-guard.ps1" -Install
```

Les trois seuils, `MaxVhdxGB`, `LowFreeGB` et `CriticalFreeGB`, sont en haut du script. Adaptez-les à votre disque, et mettez `MaxVhdxGB` au-dessus de la taille actuelle de votre fichier : sinon vous aurez un nettoyage complet et un avertissement tous les jours.

<AlertBox variant="note" title="Un nettoyage plus radical">
Contrairement à la tâche quotidienne, le garde-fou supprime **tout** le cache de build et **toutes** les images qu'aucun container n'utilise, même récentes.
</AlertBox>

Les deux scripts s'attendent à l'emplacement par défaut, `%LOCALAPPDATA%\Docker\wsl\disk\docker_data.vhdx`. Si vous avez déplacé l'image disque, modifiez la variable `$vhdx` dans chaque script, et remplacez `C` dans `Get-PSDrive C` par la bonne lettre de lecteur.

### Quand le garde-fou arrête Docker {#when-the-guard-stops-docker}

Arrêter Docker ne libère rien, mais ça empêche le fichier de grossir jusqu'à bloquer Windows. Il vous reste assez de place pour réagir, sans appeler l'IT.

Le script demande ensuite si vous voulez sauvegarder vos volumes :

- **Oui** : Docker redémarre et le garde-fou se met en pause 2 heures. Il reprend tout seul.
- **Non**, ou aucune réponse en 10 minutes : Docker reste arrêté.

Vous pouvez aussi mettre le garde-fou en pause vous-même, aussi longtemps que nécessaire :

```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\docker-guard.ps1" -Pause -PauseHours 4
```

<AlertBox variant="info" title="Version de Docker Desktop">
Le garde-fou repose sur `docker desktop stop` et `docker desktop start`, qui demandent Docker Desktop 4.37 ou plus récent.
</AlertBox>

## Si le fichier est déjà trop gros {#if-the-file-is-already-too-big}

Mon <Link to="/blog/wsl-docker-vhdx-cleanup">article sur `docker_data.vhdx`</Link> couvre les deux issues : la compaction si vous avez les droits admin, qui conserve vos données, ou un reset d'usine si vous ne les avez pas, avec deux fonctions shell pour sauvegarder et restaurer vos volumes.

## Supprimer les tâches {#remove-the-tasks}

```powershell
Unregister-ScheduledTask -TaskName "Docker-Daily-Prune"
Unregister-ScheduledTask -TaskName "Docker-Guard"
```

## Conclusion {#conclusion}

Mon disque s'est rempli cinq fois parce que je n'agissais qu'une fois plein, et la cinquième fois personne ne pouvait m'aider. Maintenant, le nettoyage quotidien ralentit la croissance, et le garde-fou arrête Docker pendant que Windows a encore de quoi travailler.

Pour voir ce qui prend vraiment la place sur votre machine, commencez par `docker system df -v`, ou parcourez ça avec <Link to="/blog/lazydocker">lazydocker</Link>.
