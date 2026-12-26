---
slug: ssh-config-tips
title: "Générateur de config SSH : stanzas wildcard, alias et connexions automatisées"
authors: [christophe]
image: /img/v2/ssh.webp
mainTag: ssh
tags: [ssh, linux, windows]
date: 2026-10-01
description: "Générez votre config SSH en quelques secondes — puis comprenez comment elle fonctionne : un wildcard élimine chaque ProxyJump et IdentityFile répété, les stanzas de domaine définissent les noms d'utilisateur pour les FQDN, les alias courts ont besoin de leur propre ligne User, et RemoteCommand vous connecte directement en tant qu'utilisateur applicatif."
series: SSH - From your first key to remote development
language: fr
ai_assisted: true
updates:
  - date: 2026-12-26
    note: "Fixed the section numbers: the global defaults are section 5. The generator now also writes section 4, the hosts that bypass the bastion."
---

import { sshConfigTemplate } from './files/ssh_config_template_compiled.js';

![Générateur de config SSH : stanzas wildcard, alias et connexions automatisées](/img/v2/ssh.webp)

<TLDR>
SSH lit toutes les stanzas correspondantes de haut en bas, et la première valeur l'emporte pour chaque directive — c'est ce qui rend `Host * !bastion` si puissant : une seule stanza couvre tous les serveurs d'un coup, fini la répétition de `ProxyJump` et `IdentityFile`. Les stanzas de domaine ajoutent le bon `User` pour les connexions par FQDN ; les alias courts doivent le répéter explicitement, car SSH compare ce que vous tapez, pas le hostname résolu. Trois directives — `ServerAliveInterval`, `ControlMaster`, `ConnectTimeout` — renforcent les valeurs par défaut globales sans en changer la logique. Pour une machine qui mélange SSH professionnel et personnel, `Include` sépare proprement les deux. `RemoteCommand` transforme une séquence `sudo su` + `cd` en un seul alias.
</TLDR>

Chaque serveur de mon environnement n'est accessible qu'à travers ma propre VM Windows qui joue le rôle de bastion. L'<Link to="/blog/vscode-remote-ssh-proxyjump-devcontainer">article sur ProxyJump et les DevContainers</Link> montre une config avec un seul alias. Ajoutez un deuxième serveur et la config double. Ajoutez-en dix et ça devient un problème de maintenance : changez le hostname du bastion une fois et vous réécrivez dix stanzas, chacune portant les mêmes lignes `ProxyJump` et `IdentityFile`.

La config ci-dessous couvre n'importe quel nombre de serveurs sans aucune répétition.

<!-- truncate -->

<Vars
  vmUser="vm-user"
  vmIp="windows-vm-ip"
  sshKey="id_ed25519"
  userA="user-a"
  userB="user-b"
  labels={{
    vmUser: "Nom d'utilisateur du bastion/de la VM",
    vmIp: "Hostname ou IP du bastion/de la VM",
    sshKey: "Nom du fichier de clé privée SSH",
    userA: "Nom d'utilisateur sur les serveurs du projet A",
    userB: "Nom d'utilisateur sur les serveurs d'entreprise",
  }}
/>

## La config {#the-config}

Les deux chemins de connexion fonctionnent d'emblée — un alias court et un FQDN complet, sans aucun flag :

<Terminal title="laptop: ~" typewriter>
$ ssh %%alias=project_prod%% "whoami && hostname"
%%userB=user-b%%
server-prod
$ ssh server-test.cloud.project-a.internal "whoami && hostname"
%%userA=user-a%%
server-test
</Terminal>

Pas de flag `ProxyJump`, pas de clé explicite — la config gère les deux de façon transparente. Créez `C:\Users\your_laptop_user\.ssh\config` (Windows ; WSL inclus) ou `~/.ssh/config` (Linux/macOS) avec ceci :

<Snippet title={<>C:\Users\your_laptop_user\.ssh\config · ~/.ssh/config</>} source="./files/ssh_config_optimized.txt" />

## Comment SSH lit un fichier de configuration {#how-ssh-reads-a-config-file}

Trois règles expliquent pourquoi les <abbr title="chaque bloc Host et ses directives dans un fichier de configuration SSH s'appelle une « stanza »">stanzas</abbr> se combinent sans conflit :

- **Plusieurs stanzas peuvent correspondre.** Lancer `ssh project_prod` amène SSH à parcourir le fichier de haut en bas et à collecter les réglages de *chaque* stanza `Host` qui correspond à `project_prod`, pas seulement la première.
- **La première valeur l'emporte par réglage — l'inverse de la plupart des outils.** En CSS, dans les fichiers `.env` ou dans la plupart des systèmes de configuration, la dernière déclaration écrase les précédentes. SSH fait le contraire : la première valeur rencontrée est conservée, et les stanzas suivantes ne peuvent que compléter les réglages pas encore définis. Mettez la stanza la plus spécifique en premier ; le wildcard de repli en dernier.
- **Les patterns portent sur l'argument de la ligne de commande, pas sur le hostname résolu.** `Host *.office.corp.example` correspond à `ssh server-prod.office.corp.example`. Il ne correspond **pas** à `ssh project_prod`, même si le `HostName` de `project_prod` se résout en `server-prod.office.corp.example`.

## Les cinq sections {#the-five-sections}

Le snippet de config ci-dessus est découpé en cinq sections numérotées — voici ce que fait chacune et pourquoi elle est placée à cet endroit.

**Section 1 — définition du bastion.** Déclare le jump host avec son nom d'utilisateur. Pas de `ProxyJump` ici (ça boucherait sur lui-même) et pas d'`IdentityFile` (la VM utilise l'authentification que vous avez configurée séparément pour elle).

**Section 2 — valeurs par défaut par domaine.** Elles s'appliquent quand vous tapez un FQDN complet comme `ssh server-prod.office.corp.example`. SSH y récupère le `User`, puisque aucune stanza précédente ne l'a défini. Avoir plusieurs stanzas de domaine avec le même nom d'utilisateur est normal — une par suffixe de domaine. Ces stanzas servent aussi aux scripts qui construisent des hostnames par programme ou aux appels `ssh-copy-id`.

**Section 3 — alias courts.** Chaque alias déclare `HostName` (le vrai FQDN) et `User`. Ajouter un nouvel alias de serveur, c'est exactement deux lignes.

**Section 4 — exceptions explicites.** Tout host qui ne doit pas passer par le bastion — un service d'hébergement Git, un runner CI, une API SaaS — reçoit ici `ProxyJump none`. La position est déterminante : cette stanza doit venir *avant* `Host *`.

**Section 5 — valeurs par défaut globales.** Le préfixe `!` dans `Host * !`<Var name="vmIp">windows-vm-ip</Var> signifie « tous les hosts *sauf* le bastion ». Placée en dernier, cette stanza fournit `ProxyJump` et `IdentityFile` comme repli pour toutes les stanzas précédentes qui ne les ont pas définis — c'est-à-dire toutes. N'importe quelle stanza des sections 2, 3 ou 4 peut surcharger ces valeurs par défaut en déclarant simplement la directive en premier, sans toucher à la section 5.

## Renforcer la section 5 (optionnel) {#hardening-section-5-optional}

Quatre directives étendent les valeurs par défaut globales sans en changer la logique. Ajoutez celles qui conviennent à votre environnement — aucune n'est nécessaire pour que la config fonctionne.

<Snippet title={<>C:\Users\your_laptop_user\.ssh\config · ~/.ssh/config</>} source="./files/ssh_config_section2_full.txt" />

- **`ServerAliveInterval 30` / `ServerAliveCountMax 3`** — SSH envoie un paquet keepalive toutes les 30 secondes. Après 3 paquets sans réponse (90 secondes de silence), la connexion est coupée proprement au lieu de rester bloquée sur un prompt figé. Sans ça, un terminal inactif sur un serveur d'entreprise se fige souvent sans message d'erreur.
- **`ConnectTimeout 5`** — échoue après 5 secondes si le serveur est injoignable. Sur un réseau d'entreprise avec un bastion fiable, le timeout par défaut de 2 minutes n'est que du bruit.

<AlertBox variant="important" title="ControlMaster ne fonctionne pas avec OpenSSH sous Windows">

`ControlMaster auto` / `ControlPath` / `ControlPersist` activent le multiplexage SSH : la première connexion ouvre une socket Unix dans `~/.ssh/` ; les connexions suivantes réutilisent le tunnel au lieu d'en négocier un nouveau via le bastion. Sous Linux et macOS, ça marche bien.

Sous **OpenSSH Windows avec ProxyJump**, ces trois directives cassent silencieusement toutes les connexions — `ssh` se fige ou quitte avec `Read from remote host: Unknown error` — parce que l'implémentation Windows des sockets Unix n'est pas compatible avec le transfert stdio par pipes de ProxyJump. Le commentaire `# Optional` ne protège pas assez : les lignes sont copiées et cassent tout.

Ne les mettez pas sous Windows. Si vous vous connectez depuis Linux ou macOS, ajoutez-les :

```text
    ControlMaster auto
    ControlPath ~/.ssh/cm_%C
    ControlPersist 10m
```

`%C` est un hash des paramètres de connexion — pas de deux-points, pas de caractères spéciaux. N'utilisez jamais `%r@%h:%p` : le `:` est interdit dans les noms de fichiers Windows et corrompt silencieusement le chemin de la socket, même quand ControlMaster fonctionne par ailleurs.

</AlertBox>

## Pourquoi chaque alias a besoin de sa propre ligne `User` (sautez si la config marche déjà chez vous) {#why-each-alias-needs-its-own-user-line-skip-if-the-config-just-works-for-you}

Les stanzas de domaine de la section 2 ne définissent `User` que lorsque SSH les fait correspondre — et comme indiqué plus haut, SSH compare les patterns à l'argument de la ligne de commande, pas au hostname résolu.

Lancer `ssh project_prod` :

1. Ne correspond **pas** à `Host *.office.corp.example` (section 2) — `project_prod` n'est pas un FQDN.
2. Correspond à `Host project_prod` (section 3) → applique `HostName server-prod.office.corp.example` et `User `<Var name="userB">user-b</Var>.
3. Ne correspond **pas** à `Host github.com` (section 4) — `project_prod` n'est pas dans cette liste.
4. Correspond à `Host * !`<Var name="vmIp">windows-vm-ip</Var> (section 5) → applique `ProxyJump` et `IdentityFile`.

Sans la ligne `User` dans la stanza d'alias, SSH retombe sur votre nom d'utilisateur Windows local pour cette connexion — ce qui est presque certainement faux.

Lancer directement `ssh server-prod.office.corp.example` :

1. Correspond à `Host *.office.corp.example` (section 2) → `User `<Var name="userB">user-b</Var>.
2. Ne correspond **pas** à `Host github.com` (section 4) — pas dans cette liste.
3. Correspond à `Host * !`<Var name="vmIp">windows-vm-ip</Var> (section 5) → `ProxyJump`, `IdentityFile`.

Les deux chemins arrivent sur le bon utilisateur. Ils ont juste besoin de stanzas différentes pour y parvenir.

<AlertBox variant="tip" title="Utilisateurs ZSH : complétez vos alias automatiquement">

Le <Link to="/blog/zsh-plugin-ssh-config-suggestions">plugin zsh-ssh-config-suggestions</Link> lit `~/.ssh/config` et propose des complétions sur `ssh <Tab>`. Chaque alias de la section 3 devient une suggestion — plus votre liste d'alias est longue, plus c'est utile.

</AlertBox>

## Une réserve : le wildcard est vraiment universel (sautez si cette machine est exclusivement professionnelle) {#one-caveat-the-wildcard-is-truly-universal-skip-if-this-machine-is-corporate-only}

`Host * !`<Var name="vmIp">windows-vm-ip</Var> s'applique à **toutes** les connexions SSH depuis cette machine — y compris `ssh github.com` ou `ssh localhost`. Les connexions vers des hosts externes tenteront un `ProxyJump` via la VM et échoueront si la VM n'est pas joignable.

<AlertBox variant="warning" title="Devcontainers : déclarez les exceptions avant Host *">

Quand la config SSH est <Link to="/blog/devcontainer-tips">montée en bind mount dans un devcontainer</Link>, le hostname du bastion peut ne pas se résoudre à l'intérieur du réseau du container. Toute connexion SSH depuis le container — `git push`, `scp`, `rsync` — tombe sur `Host *`, tente un `ProxyJump` via le bastion, échoue à le résoudre et sort avec :

```text
ssh: Could not resolve hostname your-bastion: Name or service not known
```

Les hosts qui doivent contourner le bastion ont besoin d'une stanza `ProxyJump none` explicite **avant** `Host *`. SSH applique la règle « la première valeur l'emporte » par directive : un `ProxyJump none` placé après `Host *` est silencieusement ignoré. La section 4 de la config ci-dessus existe précisément pour ça — ajoutez-y tout host qui se connecte directement (hébergement Git, runners CI, API tierces).

</AlertBox>

Quatre options si c'est un problème pour vous :

- **Remplacez `Host *` par une liste explicite de domaines :** `Host *.project-a.internal *.cloud.corp.example *.office.corp.example`. Les connexions vers tout ce qui n'est pas dans cette liste contournent complètement le bastion.
- **Gardez `Host *`** si cette machine n'utilise SSH que pour des serveurs internes à votre réseau d'entreprise. Sur une machine de travail dédiée, le wildcard convient très bien.
- **Surchargez certains hosts au-dessus de la section 5.** Comme les valeurs par défaut globales sont en dernier, toute stanza placée avant l'emporte. La section 4 est l'endroit naturel pour une exemption, mais sa position parmi les sections 1 à 4 n'a pas d'importance :

```text
# Section 4 — explicit exceptions (anywhere above section 5 works)
Host github.com gitlab.com
    ProxyJump none
    IdentityFile ~/.ssh/id_ed25519_personal

# Section 5 — global defaults (last, unchanged)
Host * !windows-vm-ip
    ProxyJump ...
```

- **Découpez la config avec `Include`** — la solution la plus propre pour une machine utilisée à la fois pour du SSH professionnel et personnel :

```text
# ~/.ssh/config
Include ~/.ssh/config.d/work
Include ~/.ssh/config.d/personal
```

`~/.ssh/config.d/work` contient toute la config d'entreprise (bastion, stanzas de domaine, alias, valeurs par défaut globales en dernier). `~/.ssh/config.d/personal` contient une config propre, sans routage par bastion. Les directives `Include` sont traitées de haut en bas avant tout bloc `Host` du fichier principal — OpenSSH 7.3+ requis.

## Bonus : se connecter directement en tant qu'autre utilisateur {#bonus-log-in-directly-as-another-user}

Certains serveurs exigent que vous vous connectiez avec votre propre compte puis basculiez vers un utilisateur applicatif — `sudo su app_user` suivi de `cd /opt/project`. La directive `RemoteCommand` automatise toute la séquence depuis l'alias.

Le générateur ci-dessous produit **deux alias par serveur** : un alias simple pour VSCode Remote Explorer (sans `RemoteCommand`) et une variante `_app` pour les sessions terminal, qui vous dépose directement en tant qu'utilisateur applicatif.

## Générez votre config complète {#generate-your-complete-config}

Remplissez vos valeurs une fois et copiez le résultat directement dans `~/.ssh/config`. Pour un deuxième projet, copiez-collez seulement les alias de la section 3 et changez le nom du projet — le bastion et les valeurs par défaut globales sont déjà en place.

<ConfigGenerator
  template={sshConfigTemplate}
  title="Générateur de ~/.ssh/config"
  storageKey="ssh-config"
  globalFields={[
    { name: "vmUser",      label: "Nom d'utilisateur du bastion/de la VM",               default: "vm-user",        section: "Sections 1 et 5 — Bastion + valeurs par défaut globales" },
    { name: "vmIp",        label: "Hostname ou IP du bastion/de la VM",         default: "windows-vm-ip" },
    { name: "sshKey",      label: "Nom du fichier de clé privée SSH",          default: "id_ed25519" },
    { name: "projectName", label: "Nom du projet",                      default: "project",         section: "Section 3 — Serveurs", lowercase: true },
    { name: "userB",       label: "Votre nom d'utilisateur sur les serveurs d'entreprise", default: "user-b" },
  ]}
  fields={[
    {
      type: "list",
      name: "domains",
      label: "Section 2 — Valeurs par défaut par domaine (optionnel)",
      collapsible: true,
      defaultCollapsed: true,
      optional: true,
      defaultRows: [
        { domain: "*.office.corp.example", user: "user-b" },
      ],
      fields: [
        { type: "string", name: "domain", label: "Pattern de domaine", default: "*.example.com" },
        { type: "string", name: "user",   label: "Nom d'utilisateur",       default: "user-b" },
      ],
    },
    {
      type: "list",
      name: "servers",
      label: "Section 3 — Serveurs",
      collapsible: true,
      keyField: "environment",
      defaultRows: [
        {
          environment: "test",
          hostname: "server-test.office.corp.example",
          appUser: "app-user",
          appDir: "/opt/folder_devcontainer",
        },
        {
          environment: "prod",
          hostname: "server-prod.office.corp.example",
          appUser: "app-user",
          appDir: "/opt/project",
        },
      ],
      fields: [
        { type: "string", name: "environment", label: "Environnement",   default: "test" },
        { type: "string", name: "hostname",    label: "Hostname",      default: "server.example.com" },
        { type: "string", name: "appUser",     label: "Utilisateur applicatif",      default: "app-user" },
        { type: "string", name: "appDir",      label: "Répertoire applicatif", default: "/opt/app" },
      ],
    },
    {
      type: "list",
      name: "exceptions",
      label: "Section 4 — Exceptions qui contournent le bastion (optionnel)",
      collapsible: true,
      defaultCollapsed: true,
      optional: true,
      defaultRows: [
        { host: "github.com" },
      ],
      fields: [
        { type: "string", name: "host", label: "Host ou pattern", default: "gitlab.com" },
      ],
    },
  ]}
/>

<AlertBox variant="tip" title="Testez d'abord la connexion au bastion">

Avant de tester un alias complet, vérifiez que le bastion lui-même est joignable et accepte votre clé :

<Terminal source="./files/terminal_test_bastion.txt" title="laptop: ~" />

`echo bastion-ok` est une commande non interactive — elle se termine immédiatement après l'affichage, sans laisser de session ouverte. Si la sortie apparaît, la stanza du bastion (section 1) est correctement câblée. Si ça se fige ou échoue, le problème se situe entre votre machine et le bastion, indépendamment de tout alias de serveur.

</AlertBox>

<AlertBox variant="tip" title="Supprimez les demandes de mot de passe — poussez votre clé publique sur un serveur">

Une fois la config en place, autorisez votre clé sur n'importe quel serveur avec ce one-liner PowerShell. Remplacez `project_test` par l'alias ou le hostname que vous voulez joindre :

<Terminal title="laptop: PowerShell" wrap={true}>
$ Get-Content $env:USERPROFILE\\.ssh\\%%sshKey=id_ed25519%%.pub | ssh project_test "mkdir -p ~/.ssh && chmod 700 ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"
</Terminal>

Le mot de passe du serveur vous sera demandé une fois. Ensuite, `ssh project_test` se connecte sans rien demander. Sous Linux et macOS, `ssh-copy-id project_test` fait la même chose.

</AlertBox>

<AlertBox variant="important" title="VSCode Remote Explorer ne fonctionne pas avec RemoteCommand">

VSCode Remote SSH injecte son propre processus serveur pendant la connexion. `RemoteCommand` remplace le shell distant avant que cette injection puisse avoir lieu — la connexion se ferme avant que VSCode ait pu prendre pied. Utilisez les alias simples `project_test` / `project_prod` pour Remote Explorer ; naviguez vers le répertoire applicatif depuis VSCode une fois connecté.

</AlertBox>

Le `RemoteCommand` de la variante `_app` enchaîne deux choses : un `cd` vers le répertoire applicatif et un `exec bash -l` pour démarrer un shell de login en tant qu'utilisateur applicatif. `RequestTTY yes` alloue un pseudo-terminal — sans ça, la session se ferme immédiatement après la commande au lieu de vous donner un shell interactif.

<Terminal source="./files/terminal_remotecommand_test.txt" title="laptop: ~" />

<Terminal source="./files/terminal_remotecommand.txt" title="laptop: ~" />

Les quatre alias récupèrent automatiquement le `ProxyJump` des valeurs par défaut globales.

<AlertBox variant="important" title="sudo doit être sans mot de passe — ou utilisez su">

`sudo -u `<Var name="appUser">app-user</Var> dans un `RemoteCommand` ne fonctionne silencieusement que si le fichier sudoers accorde à votre compte `NOPASSWD` pour cet utilisateur précis. Sinon, la connexion restera bloquée à attendre un mot de passe que SSH ne peut pas fournir avant que le TTY soit complètement établi.

Si le sudo sans mot de passe n'est pas configuré, utilisez plutôt `sudo su - `<Var name="appUser">app-user</Var> — avec `RequestTTY yes`, le TTY est alloué avant l'exécution de la commande, donc la demande de mot de passe s'affiche normalement :

```text
RemoteCommand sudo su - app-user -c "cd /opt/project && exec bash -l"
```

Vous verrez la demande de mot de passe sudo une fois, puis vous arriverez dans le shell.

</AlertBox>

## Avertissement pour les environnements de production {#production-environment-warning}

Une bannière via `RemoteCommand` n'est visible que par ceux qui ont cet alias SSH configuré. Le bon endroit pour un avertissement de production, c'est le **serveur lui-même** — ainsi il atteint tous les utilisateurs, quel que soit leur client.

Déposez un script dans `/etc/profile.d/` sur le serveur. Chaque shell interactif source ce répertoire à la connexion :

```bash title="/etc/profile.d/env-banner.sh (on the server)"
#!/usr/bin/env bash
case "$(hostname -s)" in
  *prod*|*prd*)
    printf '\033[38;5;88;48;5;224m  ⚠  Production server — be careful!  \033[0m\n\n'
    export PS1='\[\033[38;5;88;48;5;224m\] ⚠ PROD \[\033[0m\] \u@\h:\w\$ '
    ;;
esac
```

Le couple de couleurs `38;5;88` (bordeaux foncé) sur `48;5;224` (rose pâle) est bien visible sans être agressif — un rappel, pas un panneau d'alerte.

<Terminal source="./files/terminal_prod_banner.txt" title="laptop: ~" />

Comme `exec bash -l` dans le `RemoteCommand` démarre un shell de login, les scripts de profil s'exécutent et la bannière apparaît aussi à chaque connexion `_app`. Aucun changement à faire dans la config SSH.

<AlertBox variant="tip" title="Détection par hostname ou fichier explicite ?">

Faire correspondre `hostname -s` à `*prod*` est pratique mais fragile — un host nommé `deployments-node` ne correspondrait à rien. Un fichier marqueur explicite est plus fiable :

```bash
if [[ -f /etc/env-type ]] && grep -qx "production" /etc/env-type; then
```

Créez `/etc/env-type` avec le contenu `production` lors du provisioning d'un serveur. Le test est sans ambiguïté, quel que soit le hostname.

</AlertBox>

## Conclusion {#conclusion}

Une seule stanza wildcard élimine la répétition de `ProxyJump` et `IdentityFile` sur chaque alias. Les stanzas de domaine ajoutent les noms d'utilisateur pour l'accès direct par FQDN. Les alias courts répètent `User` explicitement — parce que SSH compare ce que vous tapez, pas ce vers quoi l'alias se résout.

Ajouter un nouveau serveur, c'est deux lignes : `HostName` et `User`. Le routage est déjà géré. Quand un serveur exige un utilisateur et un répertoire précis, `RemoteCommand` transforme cette séquence en un seul alias. Et quand un serveur de production a besoin d'un avertissement visuel clair pour tout le monde, `/etc/profile.d/` est le bon endroit — pas la config SSH.

Si vous devez <Link to="/blog/github-connect-using-ssh">générer ou gérer vos clés SSH</Link>, cet article couvre la génération de clés `ed25519` et l'autorisation sur GitHub depuis zéro — la même clé que celle utilisée dans la ligne `IdentityFile` ci-dessus.
