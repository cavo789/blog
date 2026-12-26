---
slug: portainer
title: "Portainer: A Web Dashboard for Docker, One Compose File Away"
authors: [christophe, claude]
image: /img/v2/portainer.webp
mainTag: docker
tags: [docker, self-hosted]
date: 2026-12-14
description: "Portainer is a browser-based dashboard for Docker: containers, images, volumes, networks and stacks, reachable from any device on the LAN. This article sets it up with the official Community Edition image and compares it to the terminal-based lazydocker from the previous article — same information, different room."
language: en
ai_assisted: true
updates:
  - date: 2026-12-26
    note: "Added a note: [Portainer announced](https://www.portainer.io/blog/portainer-3-0-is-coming) that version 3 will have no separate Community Edition build; the Community Edition stays on 2.x and is still maintained."
---

![Portainer: A Web Dashboard for Docker, One Compose File Away](/img/v2/portainer.webp)

<!-- cspell:ignoreCase portainer -->

<TLDR>
[Portainer](https://www.portainer.io/) Community Edition is a self-hosted web dashboard for Docker — containers, images, volumes, networks, and full stacks deployed straight from a pasted `compose.yaml`. It runs from a single official image, needs nothing built, and is reachable from any browser on the LAN instead of only from the terminal that's currently open. This article sets it up and draws the line between it and <Link to="/blog/lazydocker">lazydocker</Link>: same underlying information, but one lives in a terminal pane and the other lives at a URL.
</TLDR>

<Link to="/blog/lazydocker">lazydocker</Link> solved the "let me just look at everything" reflex — but only from a terminal that's already open, on the machine I'm sitting at. Two situations it doesn't cover: pointing a teammate at a container without SSH-ing them into my machine and explaining which pane is which, or checking whether a container's still healthy from my phone, on the couch, nowhere near a terminal (a job <Link to="/blog/docker_uptime_kuma">Uptime Kuma</Link> does too, but only for the services you register, not for the whole Docker host). Both of those want a URL, not a keybinding.

<!-- truncate -->

## Seeing What Portainer Sees

The **Containers** page in the browser is a rendered view of the exact same data Portainer's API returns — this is that API, queried directly, right after pointing Portainer at the local Docker socket:

<Terminal source="./files/terminal_containers.txt" typewriter />

The real containers on this machine — `ollama`, `open-webui`, Portainer itself — all discovered automatically, with no configuration beyond mounting the socket.

<AlertBox variant="note" title="API output shown here, not a browser screenshot">
This is the same data the Containers page renders in the browser — captured via Portainer's own REST API rather than a screenshot (`-k` because the certificate is self-signed, `$JWT` being the token returned by `POST /api/auth` with your admin credentials). Log into the actual web UI at `https://localhost:9443` and the Containers table shows exactly this list, with status icons and a click-through to live logs.
</AlertBox>

## What Portainer Actually Is

Portainer CE is the same category of tool as lazydocker — a dashboard over containers, images, volumes and networks, with live logs and stats — built as a web application instead of a terminal UI. It auto-detects the "local" Docker environment through the same socket lazydocker uses, and adds one thing lazydocker doesn't attempt: **Stacks**, a page where you paste a `compose.yaml` and Portainer deploys it for you, no `docker compose up` on a keyboard required.

<AlertBox variant="info" title="Community Edition stays on Portainer 2.x">
Portainer 3 is built around Kubernetes and [will not have a Community Edition](https://www.portainer.io/blog/portainer-3-0-is-coming): it is only available as Business Edition, free for up to three nodes. The Community Edition used here stays on 2.45 LTS, which still gets bug and security fixes. The [published lifecycle](https://docs.portainer.io/start/lifecycle) plans the end of support for March 2028. For a single Docker host, nothing changes today.
</AlertBox>

## Setting It Up

No custom `Dockerfile` this time — Portainer ships an official, ready-to-run image, so a `compose.yaml` is the whole job.

Give it a permanent home, `~/tools/portainer/`:

<ProjectSetup folderName="~/tools/portainer">
  <Guideline>
    Run `docker compose up --detach`, get the setup token with `docker logs portainer 2>&1 | grep setup_token`, then browse to https://localhost:9443 and create the admin account within a few minutes.
  </Guideline>
  <Snippet filename="compose.yaml" source="./files/compose.yaml" defaultOpen={true} />
</ProjectSetup>

<AlertBox variant="highlyImportant" title="Same socket-sharing principle, no image to build">
`/var/run/docker.sock` is mounted here for the exact reason explained in <Link to="/blog/docker-out-of-docker-dood">my Docker-out-of-Docker article</Link> — Portainer needs to reach the host's Docker daemon to show or manage anything. The difference from that article's walkthrough (and from <Link to="/blog/lazydocker">lazydocker</Link>'s own `Dockerfile`) is that there's no image to build here at all; the official `portainer-ce` image already bundles everything it needs.
</AlertBox>

Then bring it up from that folder: `docker compose up --detach`.

## First Run

Browse to `https://localhost:9443`. From another device on your network (your phone, a colleague's laptop), replace `localhost` with the IP address of the machine running Docker; <Link to="/blog/accessing-ollama-across-your-local-network">my Ollama-over-the-network article</Link> shows how to find it. The browser will complain about a self-signed certificate; that's expected, since Portainer generates its own on first boot. Accept the warning and continue (<Link to="/blog/traefik">putting Traefik in front of Portainer</Link> gets rid of it, later).

The setup screen asks for three things: an admin username, its password, and a **setup token**. That token proves you are the one who started the container, and Portainer prints it in its own logs on first boot:

<Terminal source="./files/terminal_setup_token.txt" wrap={true} typewriter />

Paste the value after `setup_token=` into the setup screen.

<AlertBox variant="caution" title="Set the admin password quickly">
Portainer gives you a short window (a few minutes) to create the initial admin account, token included, before it locks that endpoint down for security. If you get distracted and miss it, the fix is a container restart (`docker compose restart`), not a reinstall — but it's one avoidable annoyance either way.
</AlertBox>

Once logged in, Portainer has already connected to the "local" environment — the same Docker socket you just mounted. The *Environment Wizard* just asks you to confirm it: click **Get Started**, not *Add Environments* (that card is for *other* machines, see [Managing Another Machine](#managing-another-machine) further down).

<BrowserWindow url="https://localhost:9443">
  ![Portainer's Environment Wizard right after the first login, with the Get Started and Add Environments cards](./images/environment_wizard.webp)
</BrowserWindow>

## A Tour: Containers, Stacks, and a Real Deploy

### Home: Your Environments

**Get Started** lands on the **Home** page, which lists one environment, `local`: it is *Up*, reached through `unix:///var/run/docker.sock`, and its line already sums up the machine: running/total containers (`7 / 14` here), Docker version, CPU cores and memory.

<BrowserWindow url="https://localhost:9443">
  ![Portainer's Home page listing the local environment, Up, with 7 of 14 containers running, 16 cores and 50.5 GB of memory](./images/home_local_environment.webp)
</BrowserWindow>

Click it: the left menu gains a `local` block with everything Portainer can do on that Docker host: **Dashboard**, **Templates**, **Stacks**, **Containers**, **Images**, **Networks**, **Volumes**, **Events** and **Host**.

### Containers: Logs, Stats and a Shell

The **Containers** list mirrors lazydocker's container pane: name, state (*running*, *healthy*, *exited - code 255*…), the stack it belongs to, its image. Each row carries small *Quick Actions* icons:

<BrowserWindow url="https://localhost:9443">
  ![Portainer's Container list with each container's state, Quick Actions icons, stack and image](./images/containers_list.webp)
</BrowserWindow>

- **Logs**: the container's output, live, with a search box and an *Auto-refresh* toggle. It is `docker logs --follow`, without a terminal.
- **Stats**: CPU, memory and network graphs, refreshed every few seconds. Handy to see which model Ollama is busy loading.
- **Console** (`>_`): pick a shell (`/bin/bash` or `/bin/sh`), click **Connect**, and you are inside the container from your browser. It is `docker exec -it`, and it works from your phone too.
- **Inspect** (`i`): the full `docker inspect` JSON, as a collapsible tree.
- **Attach** (paperclip): connects to the main process's own terminal, like `docker attach`, rather than opening a new shell.

Tick one or more checkboxes, and the buttons above the list (*Start*, *Stop*, *Kill*, *Restart*, *Pause*, *Resume*, *Remove*) apply to all of them at once. An *exited* container keeps only *Logs* and *Inspect*: there is no process left to measure or to open a shell in.

The **Images**, **Volumes** and **Networks** pages do the same for their own resources. **Images** is the one worth a detour: every image that no container uses carries an orange *Unused* badge, so you know what is safe to delete before deleting anything. Type a few letters in the search box (here, my own `cavo789/` images), tick the unused ones, **Remove**; or use **Prune** to clean them up in one go (`docker image prune`, from the browser). The *Pull image* form at the top is `docker pull` without a terminal.

<BrowserWindow url="https://localhost:9443">
  ![Portainer's Image list filtered on cavo, three images flagged Unused, with the Pull image form above](./images/images_list.webp)
</BrowserWindow>

### Stacks: Deploy a compose.yaml From the Browser

The one page lazydocker has no equivalent for is **Stacks**. Click **Add stack**, give it a name, keep the **Web editor** option, and paste in the exact `compose.yaml` from <Link to="/blog/ollama-installation">my Ollama installation article</Link>. Click **Deploy the stack**: Portainer runs it as if you had typed `docker compose up --detach` yourself, and from then on that stack shows up as a single unit, with its own containers, logs and an *Editor* tab to change the YAML and redeploy.

<AlertBox variant="tip" title="Good for onboarding, not for source of truth">
Deploying via pasted YAML is convenient for spinning something up fast, but the actual `compose.yaml` files still live in `~/tools/*` on disk, tracked the way I've always tracked them. Treat Portainer's Stacks editor as a launcher and inspector, not as the place those files permanently live.
</AlertBox>

## Docker Desktop, lazydocker, Portainer: Who Does What

On Windows, Docker usually arrives through <Link to="/blog/install-docker">Docker Desktop</Link>, and it has to stay installed and running: it is what provides the Docker engine itself, inside its WSL2 virtual machine. Portainer runs *on* that engine, it does not replace it. What you can forget is Docker Desktop's **window**: everything you used to open it for day to day (the container list, logs, restart, a shell, deleting old images) is in Portainer, in a browser tab.

| Need | Docker Desktop | <Link to="/blog/lazydocker">lazydocker</Link> | Portainer |
| --- | --- | --- | --- |
| Provides the Docker engine | ✅ | ❌ | ❌ |
| WSL2 VM limits (CPU, memory, disk) | ✅ | ❌ | ❌ |
| Containers, images, volumes, networks | ✅ | ✅ | ✅ |
| Logs, stats, shell in a container | ✅ | ✅ | ✅ |
| Deploy a `compose.yaml` from the UI | ❌ | ❌ | ✅ Stacks |
| Reachable from another device (phone, colleague) | ❌ | ❌ | ✅ |
| Several Docker hosts in one place | ❌ | ❌ | ✅ |
| Several users, each with a login | ❌ | ❌ | ✅ |

So in a normal day, the split looks like this:

- **Docker Desktop**: started with Windows, then left alone. I open its window only to change a resource limit, or to <Link to="/blog/wsl-docker-vhdx-cleanup">reclaim the disk space its build cache eats</Link>.
- **lazydocker**: when I'm already in a terminal and want a two-second glance.
- **Portainer**: a pinned browser tab, for everything else. It is the one I give a colleague, open from my phone, or use to deploy a stack without a keyboard.

<AlertBox variant="info" title="No Docker Desktop at all? Portainer works the same">
Docker Desktop is not the only way to run Docker on Windows: Docker Engine can be installed straight inside a WSL2 distribution, which is the usual answer when [Docker's licensing terms for larger organizations](https://www.docker.com/pricing/) rule Desktop out. In that setup there is no Docker GUI at all, and Portainer fills exactly that gap, with the same `compose.yaml` as above.
</AlertBox>

## Under the Hood (skip this if you just want to use it)

### A Word on Exposure

Portainer's own login screen is real authentication — unlike Ollama's bare API, which <Link to="/blog/anythingllm-chat-with-your-docs">I flagged before</Link> as having none at all. Still, `9443` reachable only from your LAN is a very different exposure than `9443` reachable from the internet. If you ever want to check on containers from outside the house, put it behind the same mesh VPN (Tailscale, WireGuard) rather than forwarding the port on your router.

### Managing Another Machine

The **Add Environments** card of the first-run wizard (also under *Environment-related > Environments* in the left menu) connects Portainer to *another* Docker host: a home server, a NAS, a second PC. Your own machine is already there as `local`; adding it a second time only gives you two tiles for the same Docker.

<BrowserWindow url="https://localhost:9443">
  ![The Environment Wizard listing the environment types: Docker Standalone, Docker Swarm, Podman, Kubernetes and ACI](./images/environment_types.webp)
</BrowserWindow>

For a plain Docker host, tick **Docker Standalone** and click **Start Wizard**. Scroll down to the **Name** field and give the machine a name you will recognize on the Home page (`computer-christophe`, say). The **Portainer API server URL** is the address the agent on that machine will use to call your Portainer back.

The **Test connectivity** button gives you a one-line `docker run` to check that before going any further:

<BrowserWindow url="https://localhost:9443">
  ![The Test connectivity dialog with the docker run command for portainer/agent](./images/test_connectivity.webp)
</BrowserWindow>

<AlertBox variant="caution" title="localhost inside a container is the container itself">
Run that command as shown, with `https://localhost:9443`, and it fails with `connection refused`: inside the `portainer/agent` container, `localhost` means the container, not your PC. To test against the Portainer running on the same machine, point it at `host.docker.internal`, which `--add-host=host.docker.internal:host-gateway` maps to your host:

<Terminal source="./files/terminal_connectivity_check.txt" wrap={true} />

On a real remote machine, use the LAN IP of the PC running Portainer instead, both in this command and in the **Portainer API server URL** field.
</AlertBox>

## Key Takeaways

<StepsCard
  variant="remember"
  title="Portainer quick reference"
  steps={[
    { content: "**Official image, no build step** — `portainer/portainer-ce:lts` plus the Docker socket is the whole setup" },
    { content: "**Create the admin account promptly** — the initial setup window is short; a missed one just needs a restart" },
    { content: "**Stacks deploy compose.yaml through the browser** — convenient for a quick launch, but the files on disk stay the source of truth" },
    { content: "**Get Started, not Add Environments** — your own Docker is already connected as `local`; Add Environments is for other machines" },
    { content: "**Docker Desktop stays, its window doesn't** — it provides the engine; Portainer replaces the GUI you used to open every day" },
    { content: "**Pick per audience** — lazydocker for yourself at a terminal, Portainer for anyone else, or yourself from a phone" },
    { content: "**Keep it LAN-only or behind a VPN** — its login is real auth, but that's not a reason to expose it to the internet directly" }
  ]}
/>

## Conclusion

Between <Link to="/blog/lazydocker">lazydocker</Link> and Portainer, I now have the same Docker visibility from two different rooms — a terminal pane when it's just me, a browser tab when it isn't. What's still missing is a name for either of them: right now both sit behind a raw port on a raw IP I have to remember or look up. That's the piece the next article closes: <Link to="/blog/traefik">Traefik</Link> gives each service its own hostname, such as `https://portainer.localhost`.
