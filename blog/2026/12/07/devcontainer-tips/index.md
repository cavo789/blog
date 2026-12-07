---
slug: devcontainer-tips
title: "Devcontainer - 20 Tips to Improve Your Daily Workflow"
description: "Twenty devcontainer tips I use every day: stable names, per-user volumes, cached extensions, your own Git identity and VS Code profile, the right lifecycle hook, prebuilt images, the devcontainer CLI and host paths for Docker-outside-of-Docker."
authors: [christophe]
image: /img/v2/devcontainer-tips.webp
mainTag: devcontainer
tags: [devcontainer, docker, vscode]
date: 2026-12-07
ai_assisted: true
---

![Devcontainer - 20 Tips to Improve Your Daily Workflow](/img/v2/devcontainer-tips.webp)

<TLDR>
A devcontainer is a workstation described in a file, and most people only use a fraction of that file. Twenty tips, grouped by what they give you: containers and volumes you can find, state that survives a rebuild, your identity and taste without imposing them on the team, hooks that don't slow down every reopening, and an environment built once and shared by everyone — CI included.
</TLDR>

I work in devcontainers every single day, and yet I only discovered a month ago that two lines of `runArgs` give my container a real name instead of, f.i., `serene_ganguly` — see <Link to="/blog/devcontainer-container-name">Devcontainer - Name Your Container and Group It in Docker Desktop</Link>. If I missed that one for years, I surely missed others.

So here they are: the tips that make the biggest difference in my daily workflow.

<!-- truncate -->

## The Whole Thing in One File

Here is a `devcontainer.json` using most of the tips at once. Each comment refers to a tip below:

<Snippet filename=".devcontainer/devcontainer.json" source="./files/devcontainer.json" />

Rebuild the container (**Dev Containers: Rebuild Container**) and you get: a container named `blog-devcontainer` with its own group in Docker Desktop, Docker and `gh` available without a single `apt-get` line, files owned by you on the host, a shell history and extensions that survive the rebuild, commits under your own name, the host path of the project in the window title and in every new terminal, `node_modules` installed and the browser opening on port 3000.

The one-time setup lives in a small script, called by `postCreateCommand`:

<Snippet filename=".devcontainer/scripts/post-create.sh" source="./files/post-create.sh" defaultOpen={false} />

## Name Things So You Can Find Them

### 1. Give your container a stable name

`runArgs` passes any flag to `docker run`. `--name` gives the container a name that never changes, so a script can target it: in a folder called `blog`, `docker exec -it blog-devcontainer bash` works on every rebuild. The `com.docker.compose.project` label groups the container in Docker Desktop.

Because the name comes from the folder, a second copy of the same repository gets its own container, as long as it sits in a folder with another name:

- `/home/me/repositories/my-project` → `my-project-devcontainer`
- `/home/me/tmp/my-project-test` → `my-project-test-devcontainer`

Clone it into a second folder called `my-project` and Docker refuses to create the container: the name is taken. That's the one rule to remember: every extra copy (a test install, a `git worktree`, a second clone) goes into a folder with another name. The same rule protects the volumes of tip 2, which are named after the folder too. And there a collision is silent: two copies would share the shell history, the extensions and the caches without a word.

`devcontainer.json` can't edit a string and has no variable for the parent folder, so the folder name is the only lever. A devcontainer opened from a subfolder with a generic name (`documentation/developer_guide`) gets the same name in every repository: there, write a fixed name such as `my-project-guide-devcontainer`, and accept that two copies of that repository collide. Changing `runArgs` takes a **Rebuild Container**, and the old container must be removed by hand (`docker rm <old-name>`): the rebuild only knows the new name. Named volumes are kept.

Both are built from `${localWorkspaceFolderBasename}`, and both end with `-devcontainer`: on a real project, the `blog` group holds the containers that run services (a database, a reverse proxy, ...), `blog-devcontainer` holds the environments you code in, and stopping one never stops the other. Full story in <Link to="/blog/devcontainer-container-name">Devcontainer - Name Your Container and Group It in Docker Desktop</Link>.

### 2. Name volumes after the project and the user

A named volume is shared by every container on the Docker host that mounts it. On your laptop, that's harmless. On a shared server reached with <Link to="/blog/vscode-remote-ssh">VS Code Remote SSH</Link>, it is not: two colleagues opening the same project mount the same volume, and each one's shell history lands in the other's.

Build every volume name from the project and the user:

```json title=".devcontainer/devcontainer.json"
"mounts": [
  "source=${localWorkspaceFolderBasename}-${localEnv:USER}${localEnv:USERNAME}-history,target=/commandhistory,type=volume"
]
```

`${localWorkspaceFolderBasename}` is the project folder (`blog`), `${localEnv:USER}` the account that runs Docker (`christophe`): the volume becomes `blog-christophe-history`. Under Remote SSH, *local* means the remote server, so it is your account on that server — one volume per person, per project, with no configuration on anyone's side.

`USER` exists on Linux and macOS, `USERNAME` on Windows; the other one is empty, so writing both gives the right name on every host.

`docker volume ls --filter name=-christophe-` then lists everything that belongs to you.

## Survive a Rebuild

### 3. Keep your shell history

A rebuild throws away everything that is not in the image, including your `~/.bash_history`. Mount a named volume (tip 2) on `/commandhistory` and make bash write into it:

<Snippet filename=".devcontainer/Dockerfile" source="./files/Dockerfile.history" />

`history -a` appends each command as soon as it runs, so even a crashed terminal loses nothing. The same trick works for any cache you don't want to download again (`~/.cache/pip`, `~/.composer/cache`, ...). And if you want to go further, <Link to="/blog/atuin-bash-history">Atuin</Link> makes that history searchable.

### 4. Cache the VS Code extensions

At every rebuild, VS Code downloads and installs again every extension of the container — a long minute on a project with a dozen of them. They live in `~/.vscode-server/extensions`: put that folder on a named volume and the next rebuild finds them already there.

```json title=".devcontainer/devcontainer.json"
"mounts": [
  "source=${localWorkspaceFolderBasename}-${localEnv:USER}${localEnv:USERNAME}-vscode-extensions,target=/home/node/.vscode-server/extensions,type=volume"
]
```

The user name matters even more here than for the history: without it, two colleagues on a shared host would write into the same folder, and inherit each other's personal extensions (tip 9).

A brand-new volume mounted on a folder that doesn't exist in the image is owned by `root`, and VS Code, running as `node`, cannot write in it. Create the folder in the image first: Docker then copies its owner into the empty volume.

<Snippet filename=".devcontainer/Dockerfile" source="./files/Dockerfile.extensions" />

To force a clean reinstall, delete the volume: `docker volume rm blog-christophe-vscode-extensions`. With VS Code Insiders, the folder is `~/.vscode-server-insiders/extensions`.

## Be Yourself in the Container

### 5. Match your UID with the host

Run the container as root and every file it creates on a bind-mounted folder belongs to root on your host: a `sudo chown` waiting to happen. Set `remoteUser` to a non-root user and keep `updateRemoteUserUID` to `true` (the default on Linux): VS Code changes that user's UID/GID to yours at startup.

### 6. Use your SSH keys without copying them

VS Code forwards your SSH agent into the container when one is running on the host: `ssh` and `git push` use your keys, and the private keys themselves never enter the container.

Keep it that way. Mounting the whole `~/.ssh` folder makes your private keys readable by every extension and every script running inside — and on a shared server, `${localEnv:HOME}/.ssh` is the server's folder, not yours. What the agent does not carry is your `~/.ssh/config` (<Link to="/blog/ssh-config-tips">aliases, `ProxyJump` hosts</Link>): mount that single file, read-only.

```json title=".devcontainer/devcontainer.json"
"mounts": [
  "source=${localEnv:HOME}${localEnv:USERPROFILE}/.ssh/config,target=/home/node/.ssh/config,type=bind,readonly"
]
```

Same trick as the `USER`/`USERNAME` of tip 2: `HOME` exists on Linux and macOS, `USERPROFILE` on Windows, and the empty one disappears. Like the extensions folder of tip 4, create `~/.ssh` in the image (it is in the Dockerfile snippet of tip 4): otherwise Docker creates it as `root` to hold the mounted file, and `ssh` can no longer save a new host in `~/.ssh/known_hosts`.

<AlertBox variant="caution" title="The file must exist on the host">
When the source of a bind mount does not exist, Docker creates an empty **folder** with that name, and SSH then fails on a `config` that is a directory. Run `touch ~/.ssh/config` on the host once. And use `${localEnv:...}`, not `~`: the tilde is not expanded in `mounts`.
</AlertBox>

### 7. Commit as yourself

`git commit` in a fresh container answers *Please tell me who you are*, unless the container knows your name and email. VS Code usually takes care of it: when it creates the container, it copies your host <Link to="/blog/git-config">`~/.gitconfig`</Link> into it (the `dev.containers.copyGitConfig` setting, enabled by default) and forwards your Git credential helper.

Two situations escape that copy: the `devcontainer` CLI (tip 19), and a Docker host that is not your machine (tip 2) — the copied `~/.gitconfig` is then the server's one. For those, export your identity once in the host's `~/.bashrc`:

```bash title="~/.bashrc (host)"
export GIT_AUTHOR_NAME="Christophe Avonture"
export GIT_AUTHOR_EMAIL="no-reply@gmail.com"
```

`remoteEnv` passes both values to the container as `HOST_GIT_NAME` and `HOST_GIT_EMAIL`, and `post-create.sh` turns them into `git config --global` — **only when they are not empty**. A colleague who never exported anything keeps the copied `~/.gitconfig`, untouched.

The same script runs `git config --replace-all safe.directory`, so Git trusts the workspace even when its files belong to another UID. `--replace-all` keeps a single line, however many times the script runs.

## A Comfortable Editor, Without Imposing It

### 8. Ship what the team needs

`customizations.vscode.extensions` installs extensions **inside** the container, and `customizations.vscode.settings` sets defaults for this project only. A newcomer clones the repository, reopens in container, and gets the same linter, formatter and format-on-save as the rest of the team — no "which extensions do I need?" page in the README. To list what you currently use, see <Link to="/blog/vscode-export-list-of-extensions">VSCode - Export the list of extensions</Link>.

The rule of thumb for what goes there: if removing it would break the project for someone, it belongs in `devcontainer.json`. Everything else belongs to tip 9.

### 9. Keep your personal taste in a VS Code profile

Your light theme, your font size or the extension that colors brackets the way you like are **your** taste, and your colleagues don't want them imposed by `devcontainer.json`. They belong in a VS Code profile: a named set of settings, extensions, keybindings and layout, stored on your machine.

1. Command palette, **Profiles: New Profile...**, name it `Devcontainer`.
2. In that profile, pick your theme, your font, your comfort extensions.
3. Open a project in its devcontainer, then **Profiles: Switch Profile...** → `Devcontainer`. VS Code remembers the choice for that workspace.

The result: a dark theme in WSL, a light one as soon as you are in a container — so you always know at a glance where your terminal runs — while your colleague, opening the very same project, gets their own setup.

One marker, though, helps everybody and imposes no taste: the window title. Put it in `devcontainer.json`, so every window opened in the container says so in the taskbar and in <kbd>Alt</kbd>+<kbd>Tab</kbd>:

```json title=".devcontainer/devcontainer.json"
"customizations": {
  "vscode": {
    "settings": {
      "window.title": "${dirty}${rootName} ${separator} [DevContainer]"
    }
  }
}
```

With several copies of the same repository (tip 1), the title must also say **which** one you are looking at: inside the container, the open folder is `/workspaces/<folder>`, which says nothing about where that copy lives on the host (`~/repositories` or `~/tmp`). Put the host path in it:

```json title=".devcontainer/devcontainer.json"
"customizations": {
  "vscode": {
    "settings": {
      "window.title": "My project — ${localWorkspaceFolder}${separator}${dirty}${activeEditorShort}"
    }
  }
}
```

Two mechanisms run one after the other. When the container starts, the devcontainer replaces `${localWorkspaceFolder}` with the real path on the host. `${separator}`, `${dirty}` and `${activeEditorShort}` are left as they are, and VS Code fills them in afterwards.

The terminal can show the same path, through an environment variable — the very one Docker needs in tip 20:

```json title=".devcontainer/devcontainer.json"
"containerEnv": {
  "HOST_PROJECT_DIR": "${localWorkspaceFolder}",
  "HOST_HOME": "${localEnv:HOME}"
}
```

A welcome message (in `.bashrc` or a welcome script, see tip 15) prints it once, with the host's home shortened to `~`:

```bash
path="${HOST_PROJECT_DIR}"
[[ -n "${HOST_HOME}" && ( "${path}" == "${HOST_HOME}" || "${path}" == "${HOST_HOME}/"* ) ]] \
    && path="~${path#"${HOST_HOME}"}"
printf 'Host: %s\n' "${path}"
```

The test on `"${HOST_HOME}/"*` keeps a home of `/home/me` from wrongly shortening `/home/meX/…`. The `~` can't go in `window.title`: `devcontainer.json` can insert a value, not transform it, so the title shows the full path. Keep the path out of the shell prompt: repeated on every command line, it is noise. Once in the title and once when the terminal opens is enough. Both settings apply only after a **Rebuild Container**. On Windows without WSL, `HOME` may be empty on the host (it is `USERPROFILE` there): the script then prints the full path, which is still correct.

Extensions that run on the UI side (themes, icon packs, keymaps) work right away. For the ones that must run **inside** the container, list them in the profile's user settings: they are installed in every container you open, and only in yours.

```json title="settings.json (User, Devcontainer profile)"
{
  "workbench.colorTheme": "Default Light Modern",
  "dev.containers.defaultExtensions": ["eamodio.gitlens", "usernamehw.errorlens"]
}
```

### 10. Bring your dotfiles everywhere

Your shell taste — aliases, prompt, `.inputrc` — also stays out of the project, in your **user** VS Code settings:

```json title="settings.json (User)"
{
  "dotfiles.repository": "your-github-account/dotfiles",
  "dotfiles.installCommand": "install.sh",
  "dotfiles.targetPath": "~/dotfiles"
}
```

At each container creation, VS Code clones the repository and runs `install.sh`, in every devcontainer you will ever open.

### 11. Open terminals in the editor area

The terminal panel at the bottom of the window steals height from your code, and two terminals side by side quickly become unreadable. One setting moves every new terminal into the editor area, as a regular tab you can split, drag next to a file or pin:

```json title="settings.json (User)"
{
  "terminal.integrated.defaultLocation": "editor"
}
```

Now **Terminal: Create New Terminal** (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>`</kbd>, <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>ù</kbd> on an AZERTY keyboard) opens a tab next to your files. It is a personal preference, so it goes in your user settings — or in the profile of tip 9 — and applies everywhere, devcontainer or not.

## The Container's Lifecycle

### 12. Use the right lifecycle hook

Six hooks exist, and four of them cover daily needs — putting a command in the wrong one is the usual reason a devcontainer is slow to open:

| Hook | Runs | Use it for |
| --- | --- | --- |
| `initializeCommand` | **on the host**, before the build | create a missing `.env`, check a prerequisite |
| `postCreateCommand` | once, after the container is created | `yarn install`, `composer install`, one-time `git config` |
| `postStartCommand` | every time the container starts | start a background service |
| `postAttachCommand` | every time VS Code attaches | a notification, a check that VS Code must show |

The two others, `onCreateCommand` and `updateContentCommand`, run just before `postCreateCommand` and mostly matter for prebuilt environments such as GitHub Codespaces.

A `yarn install` in `postStartCommand` costs you seconds at every reopening; in `postCreateCommand`, only after a rebuild. As soon as a hook needs more than one command, move it to a script under `.devcontainer/scripts/`, like `post-create.sh` above: readable, versioned, and testable on its own.

`initializeCommand` runs in the host's shell: `sh` on Linux, macOS and WSL, but `cmd.exe` on a Windows host without WSL, where the `test -f` of the file above does not exist. If such hosts are in your team, keep it to commands available everywhere, such as `docker`.

### 13. Name your ports and open the browser automatically

`forwardPorts` is well known; `portsAttributes` much less. Give each port a `label` (it shows up in the **Ports** panel instead of a bare number) and choose what happens on auto-forward: `openBrowser`, `notify`, `silent` or `ignore`. `ignore` is perfect for the internal ports of a database you never want to see in the list.

Two more attributes are worth adding to the port you open every day:

```json title=".devcontainer/devcontainer.json"
"portsAttributes": {
  "3000": {
    "label": "Docusaurus",
    "onAutoForward": "openBrowser",
    "protocol": "https",
    "requireLocalPort": true
  }
}
```

`protocol` makes the browser open `https://` when the server inside uses TLS. `requireLocalPort` matters more than it looks: when port 3000 is already taken on your machine, VS Code silently forwards to 3001 instead — and your bookmark, your `.env` and your OAuth callback all point to a server that is not the one you think. With `requireLocalPort`, VS Code tells you the port is busy instead.

### 14. Let the container outlive the window, cleanly

Two keys, two everyday annoyances.

**`"init": true`** puts a tiny init process (`tini`) as PID 1 of the container. Its job is to collect the processes your tools leave behind and to pass the stop signal on. With an `image` or a `build`, VS Code replaces the image's command with a small shell loop that already does both. As soon as your image's own command runs as PID 1 instead — `"overrideCommand": false`, or the classic `command: sleep infinity` of a Docker Compose devcontainer — nobody does:

- `ps aux` in a container that has been running for a week lists `<defunct>` lines: finished processes that nobody collected;
- stopping or rebuilding the container takes seconds instead of a fraction of one: `sleep` ignores the stop signal, so Docker waits, then kills.

With `init`, both disappear. Where VS Code's loop already did the job, it costs nothing, which is why it stays in the file above: the day someone switches the project to Docker Compose, the container still behaves.

**`"shutdownAction": "none"`** keeps the container running when you close the VS Code window (by default, closing the window stops it). Concretely:

- you launch a long job — a full build, a test suite, a database import, an AI agent working on a task — close VS Code at 6 PM, and find the result the next morning instead of a stopped container;
- `docker exec -it blog-devcontainer bash` (tip 1) works from any terminal, even without VS Code open;
- the dev server stays reachable, for instance from your phone on the local network;
- reopening the project is instant: no container start, no `postStartCommand`.

The price is a container that keeps using memory until you stop it. That is where tip 1 pays twice: every devcontainer sits in its `-devcontainer` group in Docker Desktop, one click to stop it.

### 15. Greet newcomers with a cheatsheet

A new colleague opens the project. Which commands exist? How do I start the server? Where is the database? Instead of a README section nobody reads, let the terminal answer: every new terminal prints a welcome message and the list of the project's commands.

<Terminal source="./files/terminal_welcome.txt" />

One Bash script, versioned with the project, defines the commands and prints the list. Each command carries a `# @cmd` comment, and the `welcome` function turns those comments into the cheatsheet — add a function with its comment and it shows up on its own:

<Snippet filename=".devcontainer/scripts/welcome.sh" source="./files/welcome.sh" defaultOpen={false} />

`post-create.sh` adds one `source` line to `~/.bashrc`, so the script is loaded in **every** terminal — which is why it does not belong in `postAttachCommand`, whose output only lands in VS Code's log. And because the script is sourced from the repository rather than copied in the image, a command pushed by a colleague is there at your next terminal, without any rebuild. This very blog works that way: its devcontainer greets me with more than twenty commands, grouped by category.

To make sure the newcomer actually sees it, open a terminal as soon as the window opens, instead of the *Welcome* page: `"workbench.startupEditor": "terminal"` in the `customizations.vscode.settings` of `devcontainer.json`.

## Build Once, Share With the Team

### 16. Use features instead of `RUN apt-get`

A *feature* is a packaged, versioned installer: one line in `features` and the tool is there, already configured for the container user. The catalog at [containers.dev/features](https://containers.dev/features) covers <Link to="/blog/docker-out-of-docker-dood">Docker-outside-of-Docker</Link>, the GitHub CLI, Node, Python, PHP, AWS/Azure CLIs and much more. Your `Dockerfile` stays short and focused on what is truly specific to your project.

### 17. Pin your features with a lockfile

`ghcr.io/devcontainers/features/github-cli:1` means "the latest 1.x": a colleague who rebuilds next month may get a different version than yours. A `devcontainer-lock.json`, next to `devcontainer.json` and committed with it, records the exact version and digest of every feature. This is the one of this blog:

```json title=".devcontainer/devcontainer-lock.json"
{
  "features": {
    "ghcr.io/devcontainers/features/docker-outside-of-docker:1": {
      "version": "1.10.0",
      "resolved": "ghcr.io/devcontainers/features/docker-outside-of-docker@sha256:c2c2cf829505ead8e4892c88c31b6594ae94a2bbb209e16e1fac456c1a3a624e",
      "integrity": "sha256:c2c2cf829505ead8e4892c88c31b6594ae94a2bbb209e16e1fac456c1a3a624e"
    }
  }
}
```

From then on, every rebuild — yours, your colleagues', the CI's — installs exactly those versions, and a change of version becomes a reviewable diff in a pull request. To move forward on purpose, run `devcontainer upgrade --workspace-folder .` (tip 19) and commit the new lockfile.

### 18. Build the image once, pull it everywhere

Every colleague rebuilding the same `Dockerfile` with the same features is the same few minutes spent again and again. Build it once, push it to a registry, and let everyone else pull it:

```bash
docker login ghcr.io
devcontainer build --workspace-folder . \
  --image-name ghcr.io/cavo789/blog-devcontainer:latest \
  --push
```

The image goes to the registry named in `--image-name`: `ghcr.io/…` for GitHub, `registry.gitlab.com/…` for GitLab, or your company registry. The features are baked in, along with their metadata, so colleagues replace the whole `build` block — and the `features` one, which would install them a second time — with a single line:

```json title=".devcontainer/devcontainer.json"
"image": "ghcr.io/cavo789/blog-devcontainer:latest"
```

"Rebuild Container" becomes a `docker pull`. In practice, a CI job runs that `devcontainer build --push` whenever `.devcontainer/` changes, so nobody builds it by hand.

### 19. Run the same container outside VS Code

The `devcontainer` CLI reads the very same `devcontainer.json`. The Dev Containers extension already ships it: run **Dev Containers: Install devcontainer CLI** from the command palette and VS Code puts a `devcontainer` command on your `PATH` — nothing else to install, no Node.js on your machine.

The exact environment you develop in can then run your build from a plain terminal:

<Terminal source="./files/terminal_cli.txt" />

"It works on my machine" becomes "it works in my container". `devcontainer up` honors `runArgs`, features and all the hooks above — and `devcontainer build` is the command behind tip 18. In a CI pipeline, where VS Code is absent, the CLI comes with the runner instead: the `devcontainers/ci` action on GitHub, or the npm package `@devcontainers/cli` in an image that already has Node.js.

### 20. Give Docker the host path of the project

With Docker-outside-of-Docker (tip 16), the `docker` command in the container talks to the **host's** Docker daemon. That daemon resolves every `-v` path on the host, not in the container — so this, typed in the devcontainer, mounts an empty folder:

```bash
docker run --rm -v "$PWD/files:/data" alpine ls /data
```

`$PWD` is `/workspaces/blog`, a path that only exists inside the container. The daemon creates it, empty, on the host, and the command runs on nothing, without any error.

The fix is to tell the container where the project lives on the host:

```json title=".devcontainer/devcontainer.json"
"containerEnv": {
  "HOST_PROJECT_DIR": "${localWorkspaceFolder}"
}
```

and to build the path from it:

```bash
docker run --rm -v "${HOST_PROJECT_DIR}/files:/data" alpine ls /data
```

Every script of the project that starts a container with a bind mount — a linter, a test database seeded from a file, a documentation build — then works the same way inside the devcontainer and on the host, as long as it writes `"${HOST_PROJECT_DIR:-$PWD}"`: the variable in the container, the current folder everywhere else.

## Conclusion

A devcontainer is not just "my project in Docker": it is a workstation described in one file. Name the containers and the volumes so you can find them, keep what a rebuild would throw away, bring your identity and your taste without imposing them, put each command in the right hook, build the image once for the whole team, and give Docker the paths it actually sees. Start with tips 1 and 3 — two minutes, and you'll feel the difference at the next rebuild. If your project also ships a production image, <Link to="/blog/docker-prod-devcontainer">sharing one Dockerfile between production and the devcontainer</Link> is the natural next step.

## Appendix: Line Endings From a Windows Checkout

Not a devcontainer setting, but a devcontainer is where it shows up. A repository cloned on the Windows side (not in WSL) with `core.autocrlf=true` gets CRLF line endings; mounted in the Linux container, `post-create.sh` then fails with `/usr/bin/env: 'bash\r': No such file or directory`. One file at the root of the repository fixes it for everyone, whatever their Git settings:

```text title=".gitattributes"
* text=auto eol=lf
*.cmd text eol=crlf
*.bat text eol=crlf
*.ps1 text eol=crlf
```

`"files.eol": "\n"` in the `customizations.vscode.settings` of `devcontainer.json` completes it: new files created in VS Code get LF from the very first save.
