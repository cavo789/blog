---
slug: ansible
title: "Ansible: Automate Several Servers at Once, With a Docker Lab to Try It"
authors: [christophe, claude]
image: /img/v2/workflows.webp
mainTag: linux
tags: [docker, linux, self-hosted, ssh]
date: 2026-12-31
description: "Discover Ansible with a lab of four Docker containers playing the role of servers: audit tool versions and users, create the same user everywhere without ever recreating it, deploy nginx and protect a password with Ansible Vault."
language: en
ai_assisted: true
draft: true
---

![Ansible: Automate Several Servers at Once, With a Docker Lab to Try It](/img/v2/workflows.webp)

<!-- cspell:ignore almalinux,olduser,dnf,sshd -->

<TLDR>
[Ansible](https://docs.ansible.com/) runs the same actions on many servers over SSH, with nothing to install on them besides Python. You describe the state you want in a YAML file, and Ansible only changes the servers that aren't there yet. This article gives you a lab of four Docker containers (Debian, Ubuntu, AlmaLinux and Alpine) to try it for real: list tool versions and users, create the same user everywhere, deploy nginx, and encrypt a password.
</TLDR>

Which version of Python runs on each of my servers? Who still has an account there? With one server, I connect using SSH, type two commands, and it's done. With four, I do it four times. With twenty, I write a Bash loop, and then I have to handle the server that uses `dnf` instead of `apt`, and the one where the user already exists and `useradd` fails.

Ansible does exactly that job. You will start four small servers on your computer, and drive them all with one command.

<!-- truncate -->

<QuickJump
  links={[
    { label: "Get the lab", to: "#start-the-lab" },
    { label: "Audit the servers", to: "#audit-versions-and-users-in-one-table" },
    { label: "Create a user everywhere", to: "#create-the-same-user-everywhere" },
  ]}
/>

## One Command, Four Servers

I want a user called `deploy` on my four servers. One of them, `web2`, already has it:

<Terminal source="./files/terminal_users_first.txt" typewriter />

Look at the last task. Three servers answer `changed`: the user has been created. `web2` answers `ok`: the user was already there, so Ansible left it alone. No error, and no `if` to write.

## Why It Works

- **Nothing to install on the servers.** Ansible connects with SSH, like you do, and sends small Python programs that run and are then removed. There is no agent to deploy or update.
- **You describe a result, not steps.** You don't write "create this user" but "this user must be present". Ansible compares, then acts only if needed. This is called *idempotence*: you can run the same file ten times without fear.
- **The same file works on different systems.** Debian, Red Hat or Alpine: Ansible finds the right command for each of them.
- **It is just text.** Your servers are described in YAML files, so they can live in Git, with a history and reviews.

## Start the Lab

You only need Docker. The lab has five containers: one *controller*, where Ansible is installed, and four "servers" that only have SSH and Python. They are different on purpose:

| Server | Group | System | What makes it different |
| --- | --- | --- | --- |
| `web1` | `web` | Debian | has Git |
| `web2` | `web` | Ubuntu | has curl, and already has a `deploy` user |
| `db1` | `db` | AlmaLinux (Red Hat family) | has Git, uses `dnf` |
| `cache1` | `cache` | Alpine | has a forgotten `olduser` account |

Create all the files at once with the generated script, or download the ZIP:

<ProjectSetup folderName="~/ansible-lab">
  <Guideline>
    Go back to the article to start the containers.
  </Guideline>
  <Snippet filename="compose.yaml" source="./files/lab/compose.yaml" defaultOpen={false} />
  <Snippet filename="controller/Dockerfile" source="./files/lab/controller/Dockerfile" defaultOpen={false} />
  <Snippet filename="controller/entrypoint.sh" source="./files/lab/controller/entrypoint.sh" defaultOpen={false} />
  <Snippet filename="server/Dockerfile" source="./files/lab/server/Dockerfile" defaultOpen={false} />
  <Snippet filename="server/setup.sh" source="./files/lab/server/setup.sh" defaultOpen={false} />
  <Snippet filename="ansible/ansible.cfg" source="./files/lab/ansible/ansible.cfg" defaultOpen={false} />
  <Snippet filename="ansible/inventory.yml" source="./files/lab/ansible/inventory.yml" defaultOpen={false} />
  <Snippet filename="ansible/group_vars/web.yml" source="./files/lab/ansible/group_vars/web.yml" defaultOpen={false} />
  <Snippet filename="ansible/group_vars/db/vars.yml" source="./files/lab/ansible/group_vars/db/vars.yml" defaultOpen={false} />
  <Snippet filename="ansible/group_vars/db/vault.yml" source="./files/lab/ansible/group_vars/db/vault.yml" defaultOpen={false} />
  <Snippet filename="ansible/01-audit.yml" source="./files/lab/ansible/01-audit.yml" defaultOpen={false} />
  <Snippet filename="ansible/02-users.yml" source="./files/lab/ansible/02-users.yml" defaultOpen={false} />
  <Snippet filename="ansible/03-web.yml" source="./files/lab/ansible/03-web.yml" defaultOpen={false} />
  <Snippet filename="ansible/04-secret.yml" source="./files/lab/ansible/04-secret.yml" defaultOpen={false} />
  <Snippet filename="ansible/templates/report.md.j2" source="./files/lab/ansible/templates/report.md.j2" defaultOpen={false} />
  <Snippet filename="ansible/templates/index.html.j2" source="./files/lab/ansible/templates/index.html.j2" defaultOpen={false} />
</ProjectSetup>

From the `~/ansible-lab` folder, build and start everything, then open a shell in the controller:

<Terminal title="user@machine: ~/ansible-lab" source="./files/terminal_start.txt" />

`APP_UID` gives the controller your own user id, so the files Ansible writes in the `ansible` folder belong to you. **Every Ansible command below runs in this controller shell.**

## Talk to Your Servers

The **inventory** is the list of your servers, sorted in groups. Here, `web1` is both the name of the server and its network name, because <Link to="/blog/docker-networking-troubleshooting">containers on the same Docker network reach each other by service name</Link>:

<Snippet filename="ansible/inventory.yml" source="./files/lab/ansible/inventory.yml" defaultOpen={true} />

First question: does everybody answer? Ansible's `ping` connects using SSH and checks that Python works:

<Terminal title="ansible@controller: /ansible" source="./files/terminal_ping.txt" />

This is an **ad hoc command**: one action, right now, without writing a file. It always has the same shape:

- `all` is the target. Use `web` for one group, or `db1` for one server.
- `-m` is the **module**, the small program to run. Ansible has modules for users, packages, files, services and much more.
- `-a` gives the arguments of the module.

Without `-m`, Ansible runs a plain command. `ansible web -a "df -h"` shows the free disk space of your two web servers.

## Audit: Versions and Users in One Table

An action you want to keep goes in a **playbook**: a YAML file with a list of tasks. This one collects the version of some tools and the list of users, then writes a report:

<Snippet filename="ansible/01-audit.yml" source="./files/lab/ansible/01-audit.yml" defaultOpen={true} />

Run it with `ansible-playbook 01-audit.yml`, then open `ansible/report.md` on your computer:

| Server | System | python3 | sudo | git | curl | Users |
| --- | --- | --- | --- | --- | --- | --- |
| web1 | Debian 13.8 | 3.13.5 | 1.9.16 | 2.47.3 | - | ansible |
| web2 | Ubuntu 24.04 | 3.12.3 | 1.9.15 | - | 8.5.0 | ansible, deploy, ubuntu |
| db1 | AlmaLinux 10.3 | 3.12.16 | 1.9.17 | 2.52.1 | 8.12.1 | ansible |
| cache1 | Alpine 3.25.1 | 3.14.11 | 1.9.17 | - | - | ansible, olduser |

Four systems, one table. You see at a glance who has an older `sudo`, where Git is missing, and that `olduser` still has an account on `cache1`. The `ubuntu` user comes with the official Ubuntu image.

Four features are at work here:

- **Facts.** Nobody asked for the *System* column in the tasks. At the start of each playbook, the `Gathering Facts` step collects the system, the processors, the memory and more. See them all with `ansible web1 -m ansible.builtin.setup`.
- **Loop.** One task, run once per tool. To check another tool, add one line to `tools`.
- **`register`.** It keeps the result of a task in a variable, to use it later.
- **Template.** `report.md.j2` is a text file with variables and loops, written in the [Jinja](https://jinja.palletsprojects.com/) language. `delegate_to: localhost` writes the result on the controller instead of on the servers.

## Create the Same User Everywhere

Here is the playbook behind the first example of this article:

<Snippet filename="ansible/02-users.yml" source="./files/lab/ansible/02-users.yml" defaultOpen={true} />

`become: true` runs the tasks as `root`, through `sudo`. The important word is `state: present`: it describes a result.

Before touching a real server, ask Ansible what it *would* do. This is the `--check` option, and nothing is modified:

<Terminal title="ansible@controller: /ansible" source="./files/terminal_users_check.txt" />

Now run it for real with `ansible-playbook 02-users.yml`: you get the output from the beginning of the article. Then run it **a second time**:

<Terminal title="ansible@controller: /ansible" source="./files/terminal_users_second.txt" />

`changed=0` everywhere: the user is there, there is nothing to do. The day you add a fifth server to the inventory, run the same playbook again: only the new one will change.

<AlertBox variant="info" title="Existing does not mean identical">
The `user` module also compares the properties you wrote. If `deploy` exists with another shell than `/bin/sh`, Ansible only fixes the shell: it does not delete and recreate the user.
</AlertBox>

The opposite works too. The audit found `olduser` on one server; `state=absent` makes sure that it is on none of them. An ad hoc command is enough (only the answer of `cache1` is shown):

<Terminal title="ansible@controller: /ansible" source="./files/terminal_remove_user.txt" wrap={true} />

The three other servers answer `"changed": false`, since they never had this user. Run the audit again to see the new table.

## Deploy a Web Server

Let's do something bigger: install nginx on the `web` group, publish a page, and add an HTTP header to the configuration.

<Snippet filename="ansible/03-web.yml" source="./files/lab/ansible/03-web.yml" defaultOpen={true} />

<Terminal title="ansible@controller: /ansible" source="./files/terminal_web_first.txt" />

From your computer, open `http://localhost:8081` and `http://localhost:8082`, or use `curl`:

<Terminal title="user@machine: ~/ansible-lab" source="./files/terminal_web_curl.txt" />

One template, two different pages: each server filled in its own name and system. Three new things here:

- **Variables per group.** `site_title` comes from `group_vars/web.yml`. Ansible loads this file for the `web` group because it has the same name.
- **A module that adapts.** `package` uses `apt` on these two servers, and would use `dnf` on `db1`.
- **Handlers.** The `Restart nginx` handler only runs when the task that *notifies* it has changed something. Run the playbook again: no change in the configuration, so no restart.

### See the Changes Before Applying Them

Change the title in `ansible/group_vars/web.yml` to `Managed by Ansible`. Then add `--diff` to `--check` to see the exact lines that will change, and `--limit` to look at one server only:

<Terminal title="ansible@controller: /ansible" source="./files/terminal_web_diff.txt" wrap={true} />

This is my favorite pair of options: a `git diff`, but for a server. Happy with it? Run `ansible-playbook 03-web.yml` to apply it.

## Protect Your Passwords With Vault

Playbooks belong in Git; passwords don't, at least not in plain text. The `db` group has one, in `group_vars/db/vault.yml`. **Ansible Vault** encrypts this file with a password that you choose:

<Terminal title="ansible@controller: /ansible" source="./files/terminal_vault_encrypt.txt" />

This file can now be committed. The playbook uses `db_password` like any other variable:

<Snippet filename="ansible/04-secret.yml" source="./files/lab/ansible/04-secret.yml" defaultOpen={true} />

Add `--ask-vault-pass`, and Ansible decrypts the file in memory:

<Terminal title="ansible@controller: /ansible" source="./files/terminal_vault_run.txt" />

From now on, every command that targets `db1`, `all` included, needs `--ask-vault-pass`. To go back to plain text, use `ansible-vault decrypt group_vars/db/vault.yml`.

<AlertBox variant="caution" title="Encrypt before the first commit">
Git keeps everything. If the file was committed once in plain text, encrypting it later does not remove the password from the history: change the password.
</AlertBox>

When you have finished playing, leave the controller with `exit` and remove the containers, the images and the volume:

<Terminal title="user@machine: ~/ansible-lab" source="./files/terminal_cleanup.txt" />

## From the Lab to Your Real Servers

The playbooks stay the same: only the inventory changes. For each server, you need Python and <Link to="/blog/linux-ssh-scp">an account you can reach with an SSH key</Link>, allowed to use `sudo` if your tasks need `root`.

```yaml title="inventory.yml"
web:
  hosts:
    my-server:
      ansible_host: 192.0.2.10
      ansible_user: christophe
```

Ansible uses the `ssh` command of your machine, so <Link to="/blog/ssh-config-tips">the aliases and jump hosts of your `~/.ssh/config`</Link> work too: put the alias in the inventory, and drop `ansible_host`. The controller runs on Linux, macOS or WSL; the [installation guide](https://docs.ansible.com/ansible/latest/installation_guide/intro_installation.html) covers each of them.

<AlertBox variant="important" title="Remove the lab shortcut">
Delete `host_key_checking = False` from `ansible.cfg`. With real servers, you want SSH to warn you when the identity of a server changes.
</AlertBox>

## Under the Hood (skip this if you just want to use it)

### No SSH Key in the Project

The controller creates its SSH key when it starts, and copies only the *public* half to a Docker volume. The servers mount this volume read-only and accept that key. The private key never leaves the controller, and there is nothing secret to commit by mistake.

### `command` Is Not Idempotent

Ansible can't guess what a free command does, so the `command` and `shell` modules always answer `changed`. That's why the audit playbook has `changed_when: false`: reading a version changes nothing. When a dedicated module exists (`user`, `package`, `copy`, `service`…), prefer it to `command`.

## Key Takeaways

<StepsCard
  variant="remember"
  title="Ansible quick reference"
  steps={[
    { content: "**`ansible all -m ansible.builtin.ping`** — check that every server answers" },
    { content: "**`ansible web -a \"df -h\"`** — run a command on a group" },
    { content: "**`ansible-playbook file.yml --check --diff`** — see what would change, without changing it" },
    { content: "**`--limit web1`** — start with one server" },
    { content: "**`--ask-vault-pass`** — needed as soon as a variable file is encrypted" },
    { content: "**`ansible-doc ansible.builtin.user`** — the documentation of a module, with examples, in your terminal" }
  ]}
/>

## Conclusion

Which versions, which users, on which servers? The question that took me one SSH session per machine is now one command, and its answer is a table. The best part is the second run: `changed=0` tells me that all my servers are still in the state I described. Start small, with the audit playbook: it modifies nothing on your servers, so it is a safe first step on real ones. When your playbooks grow, look at [roles](https://docs.ansible.com/ansible/latest/playbook_guide/playbooks_reuse_roles.html), which are the way to split and share them. And if your servers mostly run containers, <Link to="/blog/portainer">Portainer</Link> completes the picture with a dashboard.
