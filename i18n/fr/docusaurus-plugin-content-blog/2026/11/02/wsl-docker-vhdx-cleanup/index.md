---
slug: wsl-docker-vhdx-cleanup
title: "Le cache de build Docker a dévoré 180 Go — voici comment les récupérer"
description: "Le cache de build de Docker s'accumule en silence dans le disque virtuel VHDX de WSL2 — et Windows ne récupère jamais cet espace tout seul. Voici la solution complète : trois étapes communes, puis une méthode de compactage qui dépend de vos droits administrateur locaux."
authors: [christophe, claude]
image: /img/v2/docker-shrink-vhdx.webp
series: Docker Desktop - Keep your disk under control
mainTag: wsl
tags: [docker, windows, wsl]
date: 2026-11-02
ai_assisted: true
updates:
  - date: 2026-12-26
    note: "sparseVhd is ignored by WSL 2.6 to 3.0.1 and experimental since 3.0.2: the reset and prevention sections now say so. Fixed the name of the 267011 task result."
  - date: 2026-12-31
    note: "Added the docker-backup and docker-restore shell functions, which save and restore every volume around a factory reset. The Windows scheduled task moved to its own article. The article no longer suggests sparseVhd and explains why to leave it off. Step 1 now also covers stopped containers, unused images and anonymous volumes. The VHDX path can be filled in once for the whole article."
---

![Le cache de build Docker a dévoré 180 Go — voici comment les récupérer](/img/v2/docker-shrink-vhdx.webp)

<!-- cspell:ignoreCase VHDX vhdx diskpart sparseVhd wslconfig fsutil compacted reclaimable nsenter fstrim wslexec Lxss BasePath CanonicalGroupLimited -->

<TLDR>
Le cache de build de Docker s'accumule dans le disque virtuel `.vhdx` de WSL2 — et ce disque ne fait que grossir, il ne rétrécit jamais tout seul. La solution tient en trois étapes à la portée de tous (prune, trim, shutdown), puis une étape de compactage dont la méthode dépend de vos droits administrateur locaux. Sans droits admin, le *Reset to factory defaults* de Docker Desktop crée un `.vhdx` tout neuf — aucun ticket IT nécessaire. Avec les droits admin, `diskpart` ou `Optimize-VHD` compactent le fichier existant sur place. Deux fonctions shell, `docker-backup` et `docker-restore`, sauvegardent et restaurent vos volumes autour de ce reset. Dans les deux cas, un prune régulier ralentit la croissance du fichier. Laissez `sparseVhd` désactivé : des disques sparse ont été signalés corrompus, notamment quand le disque Windows arrive à saturation.
</TLDR>

Windows affiche 2 Go libres. Rien côté Windows ne l'explique — pas de gros téléchargements, pas d'installation récente. Le coupable est un fichier qui n'apparaît pas dans l'analyse d'espace de l'Explorateur : `docker_data.vhdx`, le disque virtuel où Docker Desktop stocke tout ce qu'il construit.

`docker system df` révèle la situation réelle :

<Terminal source="./files/df_before.txt" />

2 842 entrées de cache de build, 180 Go, accumulés en silence au fil de mois d'utilisation normale de Docker.

<!-- truncate -->

Avant toute chose, vérifiez la taille réelle du fichier `.vhdx` sur le disque. Ouvrez PowerShell et lancez :

```powershell
Get-ChildItem "$env:LOCALAPPDATA\Docker\wsl\disk\" -Filter "*.vhdx" |
    Select-Object Name, FullName, @{n='SizeGB';e={[math]::Round($_.Length/1GB,2)}}
```

<Terminal source="./files/vhdx_list.txt" />

La colonne `FullName` donne le chemin exact de votre fichier. Collez-le ici, et chaque commande de cet article qui en a besoin sera adaptée pour vous :

<Vars
  vhdxPath={"C:\\Users\\your-name\\AppData\\Local\\Docker\\wsl\\disk\\docker_data.vhdx"}
  labels={{ vhdxPath: "Chemin complet du VHDX" }}
/>

`SizeGB` est le chiffre à surveiller — 288 Go ici, pour un contenu Docker réel d'environ 90 à 110 Go.

Si le dossier `disk\` est vide, ouvrez Docker Desktop → l'icône d'engrenage → **Resources → Advanced** : le champ *Disk image location* montre le dossier parent ; le VHDX se trouve un niveau plus bas, dans le sous-dossier `disk`.

![Docker Desktop Resources → Advanced — le champ Disk image location montre le dossier parent de docker_data.vhdx](./images/docker_resources.webp)

## Après la correction {#after-the-fix}

Une fois le cache nettoyé et le VHDX compacté, la ligne Build Cache de `docker system df` est vide :

<Terminal source="./files/df_after.txt" />

Et `docker_data.vhdx`, qui pesait 288 Go dans l'Explorateur Windows, retombe à son contenu réel. L'Explorateur reflète le changement immédiatement après le compactage.

## Pourquoi le prune seul ne suffit pas {#why-pruning-alone-is-not-enough}

Quatre faits expliquent l'écart entre « Docker a libéré 180 Go » et « Windows affiche toujours 2 Go libres » :

- **WSL2 stocke toutes les données Docker dans un seul fichier `.vhdx`.** Images, containers, volumes, cache de build — tout vit à l'intérieur de `docker_data.vhdx`. Docker n'écrit pas directement sur `C:\`.
- **Le VHDX ne fait que grossir.** Quand Docker ajoute des données, le fichier grandit. Quand Docker en supprime, les blocs sont marqués libres *à l'intérieur* du système de fichiers virtuel, mais le fichier `.vhdx` garde la même taille physique.
- **`docker builder prune` libère des blocs ; il ne compacte pas le disque.** Après le prune, 180 Go sont disponibles dans le système de fichiers virtuel. Windows voit toujours le même fichier de 288 Go.
- **`fstrim` fait le pont.** Après un prune, les blocs libérés dans ext4 ne sont pas remis à zéro — ils sont simplement marqués non alloués dans le système de fichiers. La couche `.vhdx` n'a aucun moyen de savoir que ces blocs sont vides tant que `fstrim` ne le signale pas explicitement. Sans `fstrim`, l'étape de compactage ne trouve rien à retirer et le fichier ne rétrécit pas.

## Étape 1 — Nettoyer Docker {#step-1--clean-up-docker}

Le cache de build est le principal responsable ici, mais pas le seul : dans la sortie de `docker system df` ci-dessus, 61,71 Go d'images sont aussi récupérables. Tout ce que vous retirez maintenant est de l'espace que le compactage pourra rendre à Windows, alors nettoyez dans cet ordre :

```bash
docker container prune -f   # stopped containers
docker image prune -a -f    # images no container uses
docker volume prune -f      # anonymous volumes no container uses
docker builder prune -a -f  # the whole build cache
```

Les containers passent en premier parce qu'un container arrêté retient encore son image et ses volumes : tant qu'il existe, les deux commandes suivantes les ignorent. Le flag `-f` saute la demande de confirmation ; retirez-le pour être consulté avant chaque suppression.

Sur la machine de cet article, la dernière commande à elle seule a libéré 180 Go :

<Terminal source="./files/builder_prune.txt" />

Voici ce que chaque commande vous coûte :

| Supprimé | Comment le récupérer |
| --- | --- |
| Containers arrêtés | `docker compose up` les recrée, mais les fichiers écrits dans le container, hors volume, sont perdus |
| Images inutilisées | Récupérées ou reconstruites la prochaine fois que vous en avez besoin ; une image créée avec `docker commit` est perdue |
| Volumes anonymes | Vous ne les récupérez pas : leur contenu est perdu |
| Cache de build | Reconstruit par le prochain build, plus lent |

<AlertBox variant="warning" title="Démarrez les containers que vous voulez garder">
Un projet que vous avez arrêté hier compte comme inutilisé. Démarrez-le avant le nettoyage, et ses containers, images et volumes seront tous épargnés. Lancez `docker ps -a` pour voir ce qui est arrêté.
</AlertBox>

Les <Link to="/blog/docker-volumes">volumes nommés</Link>, où vivent généralement les bases de données, ne sont **pas** touchés : depuis Docker 23, `docker volume prune` ne supprime que les volumes anonymes. Listez les volumes nommés qu'aucun container n'utilise avec `docker volume ls -f dangling=true`, et supprimez un par un ceux que vous reconnaissez avec `docker volume rm <volume-name>`. Évitez `docker volume prune -a`, qui les supprime tous.

Relancez `docker system df` avant de continuer : la ligne Build Cache doit afficher `0B`, et la colonne *RECLAIMABLE* doit être proche de zéro pour les images et les containers.

## Étape 2 — Indiquer au VHDX quels blocs sont libres (fstrim) {#step-2--tell-the-vhdx-which-blocks-are-free-fstrim}

Docker sait que les blocs sont libres. Le `.vhdx`, non. `fstrim` perce des trous dans le disque virtuel, en signalant quels blocs sont désormais vides pour que l'étape de compactage puisse physiquement les retirer :

```powershell
docker run --rm --privileged --pid=host alpine nsenter -t 1 -m -- fstrim -av
```

Lancez ceci dans PowerShell ou Windows Terminal — **pas dans WSL**. La commande démarre un container, entre dans le namespace racine de la VM Docker Desktop, et exécute `fstrim` sur tous les systèmes de fichiers montés.

<Terminal source="./files/fstrim.txt" />

<AlertBox variant="tip" title="Les chiffres du trim peuvent dépasser la taille de votre disque — c'est normal">
Un VHDX a une taille *virtuelle* (ce que voit la VM, souvent 1 To ou plus) et une taille *physique* (le fichier réel sur Windows, 288 Go ici). `fstrim -av` parcourt tout l'espace virtuel et rapporte les discards par rapport à ce volume logique. L'espace réellement rendu à Windows n'apparaît qu'après l'étape de compactage.
</AlertBox>

## Étape 3 — Arrêter Docker et WSL {#step-3--shut-down-docker-and-wsl}

Sauvegardez votre travail ouvert dans VSCode, puis quittez Docker Desktop depuis la zone de notification (clic droit → *Quit Docker Desktop*).

Attendez que le processus Docker Desktop ait complètement disparu :

```powershell
Get-Process "Docker Desktop" -ErrorAction SilentlyContinue
```

Relancez cette commande jusqu'à ce qu'elle ne retourne rien — une sortie vide signifie que le processus s'est terminé. Vérifiez ensuite WSL :

```powershell
wsl --list --running
```

Si la liste n'est pas vide :

```powershell
wsl --shutdown
```

La sortie attendue de `wsl --list --running` ensuite est `There are no running distributions.`

<AlertBox variant="danger" title="Arrêtez Docker Desktop avant wsl --shutdown">
Docker Desktop gère plusieurs distributions WSL en interne. Appeler `wsl --shutdown` pendant que Docker Desktop est encore en train de s'arrêter laisse le service WSL dans un état cassé. Le seul remède est un redémarrage complet de Windows. Quittez toujours Docker Desktop d'abord et attendez que `Get-Process "Docker Desktop"` ne retourne rien.
</AlertBox>

## Compacter le VHDX — choisissez votre voie {#compact-the-vhdx--choose-your-path}

Les étapes 1 à 3 sont les mêmes pour tout le monde. L'étape de compactage dépend de vos droits sur la machine.

<QuickJump
  title="Votre situation"
  links={[
    { label: "J'ai les droits admin locaux", to: "#compact-admin" },
    { label: "Je n'ai pas les droits admin locaux", to: "#compact-non-admin" },
  ]}
/>

J'ai rencontré ce problème sur mon portable professionnel, où je n'ai pas les droits admin locaux. Mon collègue IT a pris la main à distance et a lancé la séquence `diskpart` de la voie admin. Une fois déconnecté, j'ai suivi la voie sans droits admin pour mettre en place les garde-fous — pour que ça ne se reproduise pas.

### J'ai les droits admin locaux {#compact-admin}

<AlertBox variant="danger" title="Docker Desktop et WSL doivent être complètement arrêtés">
Compacter un fichier VHDX ouvert le corrompt. Vérifiez que `wsl --list --running` retourne `There are no running distributions.` et que Docker Desktop n'est plus visible dans la zone de notification avant de lancer quoi que ce soit ci-dessous.
</AlertBox>

Vérifiez d'abord si le module PowerShell Hyper-V est disponible sur votre machine :

```powershell
Get-Module -ListAvailable Hyper-V
```

#### Option A — Optimize-VHD (sans diskpart) {#option-a--optimize-vhd-no-diskpart-needed}

Si la commande a retourné une entrée de module :

<Terminal>
Optimize-VHD -Path "%%vhdxPath=C:\Users\your-name\AppData\Local\Docker\wsl\disk\docker_data.vhdx%%" -Mode Full
</Terminal>

Sur certaines machines d'entreprise, `Optimize-VHD` exige quand même l'appartenance au groupe Hyper-V Administrators, même si le module est présent. Si vous obtenez une erreur « Access denied », passez à l'option B.

#### Option B — diskpart {#option-b--diskpart}

Ouvrez un PowerShell élevé (clic droit → *Exécuter en tant qu'administrateur*), tapez `diskpart` puis lancez les quatre commandes une par une :

```powershell
diskpart
```

<Terminal>
select vdisk file="%%vhdxPath=C:\Users\your-name\AppData\Local\Docker\wsl\disk\docker_data.vhdx%%"
attach vdisk readonly
compact vdisk
detach vdisk
exit
</Terminal>

`attach vdisk readonly` ouvre le fichier en lecture seule — aucune donnée n'est modifiée. L'étape `compact` affiche un pourcentage de progression qui monte jusqu'à 100 %. Comptez de quelques minutes sur un NVMe rapide à plus d'une heure sur un gros disque lent.

Une fois le compactage terminé, le fichier `.vhdx` rétrécit et l'Explorateur affiche immédiatement les gigaoctets récupérés. Démarrez Docker Desktop : tout fonctionne exactement comme avant.

### Je n'ai pas les droits admin locaux {#compact-non-admin}

Sans droits admin locaux, ni `diskpart` ni `Optimize-VHD` ne sont directement accessibles. Les deux voies ci-dessous partent du panneau **Troubleshoot** de Docker Desktop (icône d'engrenage → Troubleshoot) :

![Panneau Troubleshoot de Docker Desktop — Clean up data supprime les objets Docker sélectionnés ; Reset to factory defaults recrée le VHDX à zéro](./images/docker_troubleshoot.webp)

Si l'IT peut vous accorder cinq minutes, envoyez à votre collègue les quatre commandes `diskpart` de la [voie admin ci-dessus](#compact-admin) avec votre propre chemin rempli. La séquence est sûre et réversible : `attach vdisk readonly` ouvre le fichier en lecture seule, `compact vdisk` retire les blocs vides, `detach vdisk` le relâche.

Sinon, le *Reset to factory defaults* de Docker Desktop supprime `docker_data.vhdx` et en crée un nouveau. Le nouveau fichier démarre petit, et les habitudes de la section [Prévention](#prevention) ralentissent sa croissance. Vérifiez d'abord que `.wslconfig` ne contient pas `sparseVhd=true` : [voici pourquoi](#sparsevhd).

<AlertBox variant="danger" title="Le reset d'usine supprime toutes les données Docker locales">
Images, containers et volumes sont supprimés. Tout ce qui vient d'un registry public se reconstruit avec `docker compose up`. Sauvegardez vos volumes avec `docker-backup`, ci-dessous, avant de continuer.
</AlertBox>

#### Avant le reset — sauvegardez ce que vous ne pouvez pas reconstruire {#save-volumes}

Deux fonctions font le travail depuis un terminal WSL : `docker-backup` écrit une archive par volume dans `C:\docker-backup`, et `docker-restore` les remet toutes en place après le reset. Votre distribution doit avoir l'intégration WSL de Docker Desktop activée (icône d'engrenage → **Resources → WSL integration**).

Chaque fonction a son propre fichier dans un dossier que votre shell charge au démarrage, comme dans <Link to="/blog/modular-zsh-workflow">mon workflow ZSH modulaire</Link> :

<Tabs groupId="shell">
<TabItem value="zsh" label="zsh" default>

**1. Créez les fichiers** dans `~/.zsh/fns/` :

<ProjectSetup folderName="~/.zsh/fns">
  <Snippet filename="docker-backup.zsh" source="./files/docker-backup.sh" defaultOpen={false} />
  <Snippet filename="docker-restore.zsh" source="./files/docker-restore.sh" defaultOpen={false} />
</ProjectSetup>

**2. Chargez le dossier depuis `~/.zshrc`.** Déjà fait si vous avez suivi un de mes articles <Link to="/series/ollama-daily-use">"Ollama daily use"</Link>. Sinon, ajoutez à la fin de `~/.zshrc` :

```zsh title="~/.zshrc"
for fn_file in ~/.zsh/fns/*.zsh; do
  source "$fn_file"
done
```

**3. Ouvrez un nouveau terminal** (ou lancez `exec zsh`).

</TabItem>
<TabItem value="bash" label="bash">

**1. Créez les fichiers** dans `~/.bash/fns/` :

<ProjectSetup folderName="~/.bash/fns">
  <Snippet filename="docker-backup.sh" source="./files/docker-backup.sh" defaultOpen={false} />
  <Snippet filename="docker-restore.sh" source="./files/docker-restore.sh" defaultOpen={false} />
</ProjectSetup>

**2. Chargez le dossier depuis `~/.bashrc`.** Ajoutez à la fin de `~/.bashrc` :

```bash title="~/.bashrc"
for fn_file in ~/.bash/fns/*.sh; do
  [[ -r "$fn_file" ]] && source "$fn_file"
done
```

**3. Ouvrez un nouveau terminal** (ou lancez `exec bash`).

</TabItem>
</Tabs>

Vérifiez que le shell les connaît : `type docker-backup` doit répondre qu'il s'agit d'une fonction. Sauvegardez ensuite tout :

<Terminal source="./files/terminal_docker_backup.txt" />

`docker-backup` **arrête d'abord tous les containers en cours d'exécution**, pour qu'une base de données ne soit pas archivée au milieu d'une écriture. Ne passez au reset que lorsque chaque volume affiche `OK`.

Les archives ont besoin de place, et `C:` est justement le disque plein. Vérifiez avec `df -h /mnt/c`, et passez un autre dossier si vous avez un second disque : `docker-backup /mnt/d/docker-backup`.

<AlertBox variant="danger" title="Vos archives peuvent contenir des secrets">
Un volume peut contenir des mots de passe ou des tokens, et l'archive les conserve en clair. Ne la partagez pas, et ne la placez pas dans un dossier synchronisé comme OneDrive.
</AlertBox>

Les images issues de registries publics et les containers arrêtés n'ont pas besoin d'être sauvegardés — ils se reconstruisent en quelques minutes depuis leurs Dockerfiles. La seule exception est une image créée avec `docker commit` (des changements faits à l'exécution, capturés sans Dockerfile) ; si vous en avez une, sauvegardez-la avec `docker save <image>:<tag> -o /mnt/c/docker-backup/<image>.tar` avant de continuer.

#### Lancer le reset {#run-the-reset}

Docker Desktop → l'icône d'engrenage → **Troubleshoot** → **Reset to factory defaults**.

#### Restaurer vos données sauvegardées {#restore-your-saved-data}

Commencez par les volumes, **avant** tout `docker compose up` : un projet démarré d'abord crée ses propres fichiers dans le volume, et la restauration mélangerait les deux.

<Terminal source="./files/terminal_docker_restore.txt" />

`docker-restore` restaure toutes les archives du dossier, alors supprimez d'abord celles dont vous n'avez plus besoin. La fonction accepte le même dossier optionnel : `docker-restore /mnt/d/docker-backup`.

Si vous avez sauvegardé une image, rechargez-la :

```bash
docker load -i /mnt/c/docker-backup/<image>.tar
```

Reconstruisez tout le reste avec `docker compose up` dans chaque dossier de projet. Compose avertit qu'un volume `already exists but was not created by Docker Compose` ; il utilise malgré tout vos données restaurées.

#### Supprimer la sauvegarde {#delete-the-backup}

Ouvrez d'abord vos applications et vérifiez que vos données sont bien là : jusque-là, ces archives sont votre seule copie. Supprimez ensuite le dossier, qui prend de la place sur `C:` et peut contenir des secrets :

```bash
ls -lh /mnt/c/docker-backup
rm -r /mnt/c/docker-backup
```

Si vous avez sauvegardé dans un autre dossier, utilisez ce chemin à la place.

## Prévention {#prevention}

La correction fonctionne, mais sans action le `.vhdx` regrossit en quelques mois. Deux niveaux de défense, et un réglage à laisser tranquille.

### 1. Contrôle quotidien de la taille dans votre terminal {#1-daily-size-check-in-your-terminal}

Cette fonction affiche un avertissement d'une ligne à la première ouverture de terminal de la journée quand le `.vhdx` dépasse 150 Go. Comme les fonctions de sauvegarde, elle a son propre fichier :

<Tabs groupId="shell">
<TabItem value="zsh" label="zsh" default>

**1. Créez le fichier** dans `~/.zsh/fns/` :

<ProjectSetup folderName="~/.zsh/fns">
  <Snippet filename="vhdx_warn.zsh" source="./files/vhdx_warn.sh" defaultOpen={false} />
</ProjectSetup>

**2. Chargez le dossier depuis `~/.zshrc`**, si ce n'est pas déjà fait :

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
  <Snippet filename="vhdx_warn.sh" source="./files/vhdx_warn.sh" defaultOpen={false} />
</ProjectSetup>

**2. Chargez le dossier depuis `~/.bashrc`**, si ce n'est pas déjà fait :

```bash title="~/.bashrc"
for fn_file in ~/.bash/fns/*.sh; do
  [[ -r "$fn_file" ]] && source "$fn_file"
done
```

**3. Ouvrez un nouveau terminal** (ou lancez `exec bash`).

</TabItem>
</Tabs>

Le fichier témoin daté dans `~/.cache/` garantit que le contrôle tourne au plus une fois par jour. Ajustez le seuil de `150` à votre situation disque.

### 2. Prune automatique avec les tâches planifiées Windows {#2-automatic-prune-with-windows-scheduled-tasks}

Un contrôle ne fait que vous avertir ; une tâche planifiée agit. Le Planificateur de tâches Windows peut faire un prune Docker chaque jour, et arrêter Docker avant que le `.vhdx` ne remplisse le disque, sans droits admin. Les deux scripts PowerShell sont dans un article dédié : <Link to="/blog/docker-vhdx-guard">Docker Keeps Filling My Disk: Two Scheduled Tasks to Stop It</Link>.

Docker réutilise l'espace qu'un prune libère à l'intérieur du `.vhdx`, donc tant que vous faites un prune régulièrement, recompacter le fichier reste facultatif.

### N'activez pas sparseVhd {#sparsevhd}

Vous trouverez ce conseil à beaucoup d'endroits : ajoutez `sparseVhd=true` à `.wslconfig`, pour que les nouveaux disques rendent leur espace libre à Windows tout seuls. **Ne le faites pas.**

<AlertBox variant="danger" title="Un disque sparse peut vous coûter vos données">
De WSL 2.5.6 à 3.0.1, Microsoft a bloqué ce mode derrière un flag `--allow-unsafe`, avec ce message : *"Sparse VHD support is currently disabled due to potential data corruption."* WSL 3.0.2 a [levé cette barrière](https://github.com/microsoft/WSL/pull/41726), mais qualifie toujours les disques sparse d'expérimentaux, et des corruptions continuent d'être signalées.
</AlertBox>

Deux rapports ouverts concernent des situations très proches de celle de cet article :

- [Issue 41837](https://github.com/microsoft/WSL/issues/41837) : le disque Windows se remplit, et WSL refuse ensuite d'ouvrir le disque, avec `ERROR_FILE_CORRUPT`.
- [Issue 42581](https://github.com/microsoft/WSL/issues/42581) : après cinq semaines de création et de suppression de nombreux petits fichiers, le disque est tellement fragmenté que Windows refuse de nouvelles écritures, avec encore 528 Go libres. La réponse d'un contributeur WSL : pour ce type de charge sur NTFS, *"it's best to disable sparse mode"*.

Si `sparseVhd=true` est déjà dans votre `C:\Users\<your-name>\.wslconfig`, supprimez la ligne et lancez `wsl --shutdown` après avoir quitté Docker Desktop. Cela ne protège que les disques créés à partir de maintenant. Pour savoir si votre disque Docker actuel est sparse :

```powershell
fsutil sparse queryflag "$env:LOCALAPPDATA\Docker\wsl\disk\docker_data.vhdx"
```

`NOT set as sparse` est la réponse souhaitée. S'il indique `This file is set as sparse`, [sauvegardez vos volumes](#save-volumes) maintenant ; un reset d'usine recréera ensuite le disque sans ce mode.

## Si quelque chose tourne mal {#if-something-goes-wrong}

### `Wsl/Service/E_UNEXPECTED` — le service WSL est bloqué {#wslservicee_unexpected--the-wsl-service-is-stuck}

Cette erreur apparaît quand `wsl --shutdown` a été appelé pendant que Docker Desktop était encore en train de s'arrêter. **Le remède est un redémarrage complet de Windows.** Aucune commande WSL n'aidera à ce stade. Après le redémarrage, votre distribution démarre normalement.

### Vérifier vos fichiers VHDX après un redémarrage {#verify-your-vhdx-files-after-a-reboot}

Vérifiez que les fichiers VHDX sont intacts avant de relancer Docker Desktop :

```powershell
Get-ChildItem HKCU:\Software\Microsoft\Windows\CurrentVersion\Lxss |
  ForEach-Object { Get-ItemProperty $_.PSPath } |
  Select-Object DistributionName, BasePath
```

Pour le disque de données de Docker Desktop en particulier :

<Terminal source="./files/cmd_check_vhdx_size.txt" />

Une taille de fichier non nulle et un Docker Desktop qui démarre normalement confirment que rien n'est corrompu.

## Conclusion {#conclusion}

Le cache de build Docker s'accumule en silence et Windows ne récupère jamais l'espace tout seul. Trois étapes — prune, trim, shutdown — sont les mêmes pour tout le monde. La méthode de compactage dépend ensuite d'une seule question : avez-vous les droits admin locaux ? Avec les droits admin, `diskpart` ou `Optimize-VHD` compactent le fichier existant sur place. Sans droits admin, *Reset to factory defaults* dans Docker Desktop crée un `.vhdx` tout neuf, et `docker-backup` et `docker-restore` font passer vos volumes de l'autre côté. Dans les deux cas, un prune régulier ralentit la croissance du fichier.

Pour une vue d'ensemble visuelle de ce qui s'accumule avant de décider quoi supprimer, <Link to="/blog/lazydocker">lazydocker</Link> affiche chaque container, image et volume d'un coup d'œil depuis un seul panneau de terminal. Les <Link to="/blog/zsh-docker-functions">fonctions Docker pour ZSH</Link> que j'utilise au quotidien — `dex`, `dstop`, `dnuke` — rendent triviale la question « qu'est-ce que je peux supprimer sans risque ? » : `dnuke` démonte tout, volumes compris, pour un projet dont vous avez fini, en une seule commande. Et si le problème de disque est plus profond que le cache — la distribution WSL elle-même doit migrer vers un disque plus grand — <Link to="/blog/move-wsl-to-another-location">déplacer une distribution WSL vers un autre emplacement</Link> couvre la voie export-import.
