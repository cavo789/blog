---
slug: traefik
title: "Traefik, Finally Understood: One Name Per Docker Service Instead of One Port"
authors: [christophe, claude]
image: /img/v2/traefik.webp
mainTag: docker
tags: [docker, self-hosted, security]
date: 2026-12-17
description: "Traefik is a reverse proxy that watches the Docker socket and routes by hostname instead of port, reacting to container labels with no config file to reload. This article breaks it down to the four concepts that actually matter — entrypoints, providers, routers, services — then wires it up in front of Portainer and Open WebUI on a real home network."
language: en
ai_assisted: true
updates:
  - date: 2026-12-28
    note: "Plain HTTP now redirects to HTTPS, the password hash is generated with Docker, and a new table maps each symptom (404, 504, 401) to its cause."
---

![Traefik, Finally Understood: One Name Per Docker Service Instead of One Port](/img/v2/traefik.webp)

<!-- cspell:ignoreCase serverstransport traefik htpasswd mkcert websecure entrypoints middlewares serversTransport loadbalancer arpa openwebui -->

<TLDR>
Traefik is a reverse proxy that watches the Docker socket the same way lazydocker and Portainer do, but instead of showing you containers, it routes HTTP requests to them — by hostname, not by port — reacting live to labels on each container with nothing to reload. This article skips straight past "here's a YAML file, copy it" and builds the four-concept mental model that actually explains *why* those labels work, then applies it to two real services already running on my machine: <Link to="/blog/portainer">Portainer</Link> and Open WebUI from <Link to="/blog/ollama-installation">my Ollama article</Link>.
</TLDR>

Over the past year, I tried to understand Traefik two or three times, each time by reading a tutorial, and each time I closed the tab with an example I could copy but not explain. What finally made me sit down and do it for real was the Windows hosts file: I work in WSL, and every new service meant one more line in `C:\Windows\System32\drivers\etc\hosts`, a file you cannot even save unless you are a local administrator of the PC. This article is the one I wish I'd read the first time: not another recipe to copy, but the small set of ideas that makes every recipe make sense afterward.

<!-- truncate -->

## Seeing It Route

A container with three labels (`traefik.enable=true`, a `Host()` rule and `tls=true`) and nothing else — no config file, no restart — and Traefik already routes to it by name:

<Terminal source="./files/terminal_routing_proof.txt" typewriter />

The request left in plain HTTP, was redirected to HTTPS (`X-Forwarded-Proto: https`), and came back with `X-Forwarded-Host`/`X-Forwarded-Server` headers proving it was actually proxied, not served directly — and the router list from Traefik's own API shows one router per container, each discovered from that container's labels, nothing hand-configured.

<AlertBox variant="note" title="API output shown here, not a browser screenshot">
This is `curl` against Traefik's own API rather than a screenshot of the dashboard — the dashboard at `https://traefik.localhost` (covered further down) shows the identical router, service and rule, rendered as a table instead of JSON.
</AlertBox>

## The Problem It Actually Solves

Right now, on my machine, every Docker service I run lives at its own IP:port combination: Ollama's API on `11434`, Open WebUI on `4000`, <Link to="/blog/portainer">Portainer</Link> on `9443`, this Docusaurus dev server on `3000`. Each one is a fact I have to remember, or look up, or bookmark. Add a new service, and it's one more port competing for a number I haven't used yet.

Traefik's job is to sit in front of all of them, be the *only* thing listening on the standard web ports (`80`/`443`), and decide where each incoming request actually goes based on the hostname the browser asked for — `portainer.localhost` goes one place, `ollama.localhost` goes another, all through the exact same door.

<AlertBox variant="tip" title="*.localhost: no hosts file, no admin rights">
Every name ending in `.localhost` already points to your own machine (`127.0.0.1`) — the name is reserved for exactly that (RFC 6761), and Chrome, Edge and Firefox resolve it themselves, without asking DNS and without reading the hosts file. So `portainer.localhost`, `ollama.localhost` or `anything-you-like.localhost` work the moment Traefik routes them: **there is nothing to add to `C:\Windows\System32\drivers\etc\hosts`**, and therefore no local administrator rights needed. Under WSL2, the ports Docker publishes on `80`/`443` are forwarded to Windows' `localhost`, so the Windows browser reaches them directly.
</AlertBox>

## Four Concepts, Not a Config File

Every Traefik tutorial throws a chunk of labels at you before explaining what they mean. Here's the meaning first.

<StepsCard
  variant="steps"
  title="The four ideas behind every Traefik label"
  steps={[
    { content: "**Entrypoints** — the ports Traefik itself listens on. Two, almost always: `web` (`:80`) and `websecure` (`:443`)." },
    { content: "**Providers** — where Traefik gets its routing rules from. The Docker provider watches the Docker socket and reacts to container labels directly — no file to edit, no reload to trigger." },
    { content: "**Routers** — a rule (`Host(...)`, `PathPrefix(...)`) deciding *which* incoming requests this entry matches." },
    { content: "**Services** — the actual backend: which container, which port, forwarded to once a router matches." }
  ]}
/>

<AlertBox variant="coreConcept" title="The actual 'aha'">
A label on a container isn't configuration *for* Traefik — it *is* a router-plus-service definition. You're not editing Traefik when you add a label; you're telling the Docker provider "here's one more thing to notice." That's the entire trick behind "no restart needed."
</AlertBox>

## Setting Traefik Up

First, a shared Docker network — this is what lets Traefik reach containers defined in *other* compose projects (Portainer's, Open WebUI's) without them all living in one giant file:

<Terminal source="./files/terminal_network.txt" />

Then Traefik itself, in its own folder, `~/tools/traefik/`:

<ProjectSetup folderName="~/tools/traefik">
  <EmptyFolder name="certs" />
  <Guideline>
    Before starting Traefik, put your own password hash in compose.yaml and generate the certificate in certs/ (the next two sections), then run `docker compose up --detach`.
  </Guideline>
  <Snippet filename="compose.yaml" source="./files/compose.yaml" defaultOpen={true} />
  <Snippet filename="dynamic/tls.yaml" source="./files/dynamic/tls.yaml" />
</ProjectSetup>

<AlertBox variant="highlyImportant" title="The Docker socket is powerful, even mounted :ro">
`/var/run/docker.sock` is mounted for the same Docker-out-of-Docker reason as in <Link to="/blog/docker-out-of-docker-dood">my DooD article</Link> and every other tool in this mini-series. Don't read too much into the `:ro` suffix: it protects the socket *file*, not the Docker API behind it. Traefik only *reads* container labels, but a process that took control of its container could still start, stop or remove anything through that socket. That is fine on your own machine; before exposing Traefik to the Internet, put a filtering socket proxy between the two.
</AlertBox>

<AlertBox variant="note" title="exposedbydefault=false matters">
Without this flag, Traefik would auto-create a router for *every* container running on your machine, whether you labeled it or not. Setting it to `false` flips that around: nothing is routed unless it explicitly opts in with `traefik.enable=true`. Small flag, big difference in what "the aha" from earlier actually protects you from.
</AlertBox>

Two more flags in that file save you a puzzling error each:

- **`providers.docker.network=proxy`** — a container can sit on several networks, and Open WebUI will: its own project's, plus `proxy`. Without this flag, Traefik picks one of its addresses at random, and picks again each time a container starts or stops. When it lands on a network it is not part of, the browser waits 30 seconds, then gets a `504 Gateway Timeout`.
- **`entrypoints.web.http.redirections`** — sends everything arriving on port `80` to `443`. Typing `portainer.localhost` without `https://` then works, instead of ending on a 404, because every router in this article only answers in HTTPS.

### The Dashboard, Behind Real Auth

The command args above enable `--api.dashboard=true`, but notice there's no `--api.insecure=true` anywhere — that flag exposes the dashboard with zero authentication, which is fine for a five-minute test and a bad idea for anything left running. Instead, the dashboard gets its own router, pointing to Traefik's built-in `api@internal` service, with a basic-auth middleware attached, same as any other proxied service.

Generate the password hash with `htpasswd`. It ships with the official Apache image, so there is nothing to install:

<Terminal source="./files/terminal_htpasswd.txt" wrap={true} />

<AlertBox variant="caution" title="Escape every dollar sign">
Compose files treat `$` as the start of a variable substitution. Paste the hash straight from `htpasswd` into `compose.yaml` and every `$` needs to become `$$`, or Compose silently mangles the hash into something that will never match your password. The placeholder in the snippet above already shows the doubled form — replace it with your own hash, doubled the same way.
</AlertBox>

### A Locally-Trusted Certificate

Browsers don't trust self-signed certificates, and Traefik generates one for itself by default — fine for testing, an ignorable-but-annoying warning for daily use. [mkcert](https://github.com/FiloSottile/mkcert) fixes that cheaply: it creates a local Certificate Authority, adds it to your system's trust store once, and issues certificates your browser accepts without complaint.

<Terminal source="./files/terminal_mkcert.txt" wrap={true} />

Each hostname is listed by name: browsers refuse a wildcard sitting directly on top of a reserved name like `*.localhost`. Routing a new service later means adding its name to that list and running the command again.

<AlertBox variant="important" title="On WSL2, Windows must trust the certificate too">
`mkcert -install` run in WSL only registers the authority on the Linux side, while your browser runs on Windows. Import the root CA there once: <Link to="/blog/docker-localhost-ssl#bonus---install-the-mkcert-root-ca-in-your-browser">my article about SSL on localhost</Link> gives the command.
</AlertBox>

This is exactly what the `providers.file` block in the command args is for — a *second* provider, running alongside the Docker one, for the config that isn't tied to any single container's labels. The certificate is the first piece: the `dynamic/tls.yaml` file created above tells Traefik where to find it.

Bring Traefik up: `docker compose up --detach`.

## Routing a Real Service: Open WebUI

Back in `~/tools/ollama` — the folder from <Link to="/blog/ollama-installation">my Ollama article</Link> — the `open-webui` service needs two additions: join the `proxy` network, and carry the labels that describe its router and service. (Once it answers at a clean hostname, <Link to="/blog/open-webui-advanced">the advanced Open WebUI tour</Link> is a natural next stop.)

<Snippet filename="compose_webui.yaml (excerpt)" source="./files/labels-openwebui.yaml" />

`docker compose up --detach` again in that folder, and `https://ollama.localhost` now reaches Open WebUI — no port number, no hosts file, no security warning, over TLS.

## Routing a Trickier One: Portainer

Open WebUI was the easy case: Traefik terminates TLS, and talks to the backend over plain HTTP on port `8080` internally. <Link to="/blog/portainer">Portainer</Link> is one wrinkle harder — the port we have been using, `9443`, speaks HTTPS, with Portainer's own self-signed certificate. (Portainer also listens in plain HTTP on `9000` inside its container, but many backends leave you no such choice, so let's do it the way that works everywhere.)

In `~/tools/portainer/compose.yaml`, the file from that article, add this to the `portainer` service:

<Snippet filename="compose.yaml (excerpt)" source="./files/labels-portainer.yaml" />

The label only *references* a servers transport; it cannot declare one. Traefik v3 accepts that declaration from the file provider only, so it goes next to `tls.yaml`, in `~/tools/traefik/dynamic/` — a label-only version fails with `servers transport not found` and the router stays disabled:

<Snippet filename="dynamic/transports.yaml" source="./files/dynamic/transports.yaml" />

<AlertBox variant="important" title="Why loadbalancer.server.scheme and serversTransport show up here">
This is the **Services** concept from earlier, just with one more knob: telling Traefik the backend itself is HTTPS (`scheme=https`), and that its certificate won't validate against any public authority, so skip that check for *this one backend* (`serversTransport` + `insecureSkipVerify`). It's not a new idea — it's the same "which container, which port" service definition, extended to say "and by the way, speak HTTPS to it, and don't worry about its cert."
</AlertBox>

Same pattern: `docker compose up --detach` in `~/tools/portainer`, and `https://portainer.localhost` replaces the raw `https://<host>:9443` you'd been typing (or bookmarking) since the previous article.

## Reaching the Services From Another Device

`.localhost` has one limit: it always means *this* machine — the "one machine versus the whole network" question <Link to="/blog/accessing-ollama-across-your-local-network">my Ollama network article</Link> answers for Ollama. Your phone, or a colleague's laptop, asking for `portainer.localhost` lands on itself, not on your PC. For that, the services need a name other devices can resolve, and that is what `home.arpa` is for.

`home.arpa` is a domain reserved for home and small-office networks (RFC 8375): it will never exist on the public Internet, so a name like `portainer.home.arpa` cannot collide with a real website. Unlike `.localhost`, nothing resolves it on its own, so every device needs to be told where it points — through a local DNS server such as Pi-hole (once, for the whole network), or through the hosts file of each device (which brings back the admin-rights problem).

On the Traefik side, the change is one more rule per router — ``Host(`portainer.localhost`) || Host(`portainer.home.arpa`)`` — plus the new name in the `mkcert` command. That is a separate article.

## Under the Hood (skip this if you just want to use it)

### The Dashboard, as the Debugging Tool

Browse to `https://traefik.localhost` (basic-auth prompt, then the dashboard) to see exactly what Traefik discovered: every router, which rule it matched, which service it points to, and whether that service is currently reporting healthy. When a label typo means a route silently doesn't work, this page — not guessing, not re-reading YAML — is where the answer actually is.

### When a Route Doesn't Answer

The status code already tells you where to look:

| What you see | Likely cause | Fix |
| --- | --- | --- |
| `404` right after starting a container, then it works | The image has a health check (Open WebUI does) and Traefik ignores a container until it is *healthy* | Wait; `docker ps` shows `(health: starting)` |
| `404`, and the router is missing from the dashboard | No `traefik.enable=true` on the container | Add the label, then `docker compose up --detach` |
| `404`, and the router is *disabled* in the dashboard | It references a middleware or a servers transport that does not exist, often a typo | The router's page names the missing one |
| `504` after 30 seconds | Traefik uses the container's address on a network it cannot reach | Put the container on `proxy`, and keep `providers.docker.network=proxy` |
| `401` with the right password | A `$` left single in the hash | Double every `$` in `compose.yaml` |
| A change in `dynamic/` has no effect | One invalid YAML file blocks the reload of the whole folder | `docker logs traefik` names the file and the line |

### Three Tools, One Socket

<AlertBox variant="info" title="lazydocker, Portainer, Traefik — same socket, three jobs">
All three tools in this mini-series read from the same Docker socket, and none of them replace another. <Link to="/blog/lazydocker">lazydocker</Link> answers "what's happening right now, from my terminal." <Link to="/blog/portainer">Portainer</Link> answers the same question from a browser, for anyone. Traefik doesn't answer that question at all — it answers "how does a request even find the right container," so the other two (and everything else) get one clean hostname instead of one more port to remember.
</AlertBox>

## Key Takeaways

<StepsCard
  variant="remember"
  title="Traefik quick reference"
  steps={[
    { content: "**A label is a router+service definition**, not configuration for a separate config file — that's what makes label-based routing reload-free" },
    { content: "**`exposedbydefault=false`** — nothing gets routed unless a container explicitly opts in with `traefik.enable=true`" },
    { content: "**Two entrypoints cover almost everything** — `web` (:80) and `websecure` (:443); everything else is a router rule choosing between backends" },
    { content: "**Two providers can run together** — Docker for container-driven routes, file for the one static piece (the TLS certificate) that isn't tied to any container" },
    { content: "**`.localhost` names need no hosts file** — the browser resolves them to your own machine, no admin rights required" },
    { content: "**A self-signed backend needs a `serversTransport`** — declared in the file provider, referenced from the label with `@file`" }
  ]}
/>

## Conclusion

The part that finally made Traefik click wasn't a longer YAML file — it was realizing there are only four ideas underneath all of it, and that a label is just a compact way of writing two of them (a router and a service) directly onto the container they describe. Everything past that — the dashboard auth, the certificate, the self-signed backend wrinkle — is an extension of the same four ideas, not a fifth one. Now, every new container I stand up gets one `Host()` label instead of one more port I'd otherwise have to remember, or explain to someone else over chat.
