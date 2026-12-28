---
slug: docker-socket-proxy
title: "Docker Socket Proxy: Let Traefik Read Your Containers, Not Control Them"
authors: [christophe, claude]
image: /img/v2/docker-socket-proxy.webp
mainTag: docker
tags: [docker, self-hosted, security]
date: 2026-12-28
description: "Mounting /var/run/docker.sock with :ro does not make Docker read-only: a container can still stop, create or delete the others. A socket proxy placed in front of Traefik or Portainer answers 403 to everything they do not need."
language: en
ai_assisted: true
draft: true
---

![Docker Socket Proxy: Let Traefik Read Your Containers, Not Control Them](/img/v2/docker-socket-proxy.webp)

<!-- cspell:ignoreCase traefik haproxy tecnativa portainer curlimages websecure entrypoints lazydocker -->

<TLDR>
Tools such as Traefik and Portainer mount `/var/run/docker.sock`, and the `:ro` suffix gives a false sense of safety: it protects the socket file, not the Docker API behind it. A socket proxy is a small container that sits between the tool and the socket and only lets through the requests you allow. This article puts one in front of <Link to="/blog/traefik">Traefik</Link>, then uses the same trick to get a Portainer that can look at everything and change nothing.
</TLDR>

On my machine, Traefik starts with Docker and never stops. It listens on ports `80` and `443`, so it is the first program to receive whatever comes in, and it holds the Docker socket: the key to every other container. All it does with that key is read a few labels. The volume line ends with `:ro`, so it looks like Traefik can only read.

It can do much more than that. Let's see what `:ro` really allows, then give Traefik the only thing it needs: the right to read.

<!-- truncate -->

## Read-Only, Really?

Here is a container called `web`, and a second one that received the Docker socket with `:ro`. The second asks Docker to stop the first:

<Terminal source="./files/terminal_readonly_socket.txt" wrap={true} typewriter />

`204` is Docker's way of saying "done", and `web` is dead. Now the same request, sent through a socket proxy:

<Terminal source="./files/terminal_proxy.txt" wrap={true} />

`403 Forbidden`, and `web` is still running.

## Why It Works

- **`:ro` applies to a file, not to a conversation.** The socket is a door to the Docker daemon. Read-only means nobody can delete or replace the door; you can still walk through it and give orders.
- **Every Docker command is an HTTP request.** `docker ps` is a `GET`, `docker stop` is a `POST`, `docker rm` is a `DELETE`. A program that reads the method and the address can therefore tell "looking" from "touching".
- **Only the proxy holds the socket.** Traefik no longer has the file at all. It talks to the proxy over a private Docker network that no other container joins.

## Putting the Proxy in Front of Traefik

I use [`tecnativa/docker-socket-proxy`](https://github.com/Tecnativa/docker-socket-proxy): a ready-made image, nothing to build, configured with environment variables only.

The starting point is the `~/tools/traefik` folder from <Link to="/blog/traefik">my Traefik article</Link>. Four things change in `compose.yaml`:

1. a new `socket-proxy` service, the only one that mounts the socket;
2. a new `socket` network, marked `internal`, that Traefik and the proxy share;
3. a `providers.docker.endpoint` flag, so Traefik asks the proxy;
4. the `docker.sock` volume of Traefik, removed.

<Snippet filename="~/tools/traefik/compose.yaml" source="./files/compose.yaml" defaultOpen={true} />

Copy your own password hash back into the last label, then run `docker compose up --detach`. Your sites answer as before, and new containers are still discovered on their own, without a restart.

Two commands confirm the change: Traefik no longer sees the socket, and its requests now appear in the proxy's log.

<Terminal source="./files/terminal_check.txt" wrap={true} />

<AlertBox variant="caution" title="Never publish the proxy's port">
Port `2375` has no password and no encryption. Do not add a `ports:` section to `socket-proxy`, and do not connect other containers to the `socket` network: whoever reaches that port gets everything the proxy allows.
</AlertBox>

## A Portainer That Can Only Look

<Link to="/blog/portainer">Portainer</Link> is different: starting, stopping and deleting is its job. Put a read-only proxy in front of your own Portainer and you lose half of its buttons. But a *second* Portainer, for a colleague who only needs to read the logs or check that a container is healthy, is a good use of the same idea:

<ProjectSetup folderName="~/tools/portainer-viewer">
  <Guideline>
    Run `docker compose up --detach`, get the setup token with `docker logs portainer-viewer 2>&1 | grep setup_token`, then browse to https://localhost:9444 and create the admin account.
  </Guideline>
  <Snippet filename="compose.yaml" source="./files/portainer.yaml" defaultOpen={true} />
</ProjectSetup>

Containers, images, volumes, networks and logs are all there. A request to stop a container gets the same `403` as above, even for the Portainer administrator: the refusal comes from the proxy, not from Portainer's own user rights.

<AlertBox variant="highlyImportant" title="POST=1 gives the keys back">
The proxy also accepts `POST=1`, which looks like the way to protect a full Portainer. Combined with `CONTAINERS=1`, it allows creating a container that mounts the whole disk of the host, and therefore reading or changing any file on it as root. For a tool that must manage Docker, the proxy is not a protection: a strong password and a port closed to the Internet are.
</AlertBox>

## What the Proxy Still Lets Through

Reading is not harmless. To route requests, Traefik needs `CONTAINERS=1`, and that section includes the full description of every container, environment variables included:

<Terminal source="./files/terminal_env.txt" wrap={true} />

The same section gives access to the logs of every container, and to the files inside them. So the proxy stops a hacked Traefik from stopping, deleting or creating containers; it does not hide your secrets from it. For those, prefer a file mounted in the one container that needs it over an environment variable.

## Under the Hood (skip this if you just want to use it)

The image is HAProxy, a well-known load balancer, with about forty lines of rules. Any method other than `GET` or `HEAD` is refused unless `POST=1`, then the address is compared with the sections you opened. Three are open by default, because nearly every tool needs them and they reveal little: `EVENTS`, `PING` and `VERSION`. The event stream is what lets Traefik notice a new container at once.

To find out which sections another tool needs, start with none, use the tool, and look for `403` in `docker logs socket-proxy`: each line shows the address that was refused. Open that section, and only that one.

The `3.4` tag is rebuilt every week. This container holds the key to your machine, so for a server, replace the tag with the exact image you tested, in the form `tecnativa/docker-socket-proxy@sha256:…`; `docker images --digests` displays the value.

## Conclusion

The two letters at the end of the volume line look like a protection, and they stop nothing. The fix is one more container and one flag: Traefik keeps reading its labels, and the day someone finds a hole in it, `docker stop`, `docker rm` and `docker run` are out of reach. If a tool only needs to look, give it a proxy; if it needs to act, keep it off the Internet. To see how sharing the socket works in the first place, and why so many tools ask for it, continue with <Link to="/blog/docker-out-of-docker-dood">Docker-out-of-Docker</Link>.
