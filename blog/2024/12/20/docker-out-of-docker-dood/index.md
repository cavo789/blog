---
slug: docker-out-of-docker-dood
title: Docker-out-of-Docker aka DooD
date: 2024-12-20
description: Master Docker-out-of-Docker (DooD) to run Docker commands inside a container. A practical guide covering setup for root and secure unprivileged users via Docker socket mounting.
authors: [christophe]
image: /img/v2/docker_tips.webp
mainTag: docker
tags:
  - docker
  - linux
language: en
updates:
  - date: 2026-08-09
    note: "Restructured for time-to-value: the proof that DooD works now comes before the setup steps."
  - date: 2025-08-03
    note: Corrections based on Metin Y.
---
<!-- cspell:ignore phplint,dind,dood,groupid,johndoe,addgroup,adduser,getent,metin,meyay -->

![Docker-out-of-Docker aka DooD](/img/v2/docker_tips.webp)

<TLDR>
This article shows the Docker-out-of-Docker (DooD) technique — running Docker commands from inside a container by mounting the host's `/var/run/docker.sock` — first as root (straightforward) and then as an unprivileged user, which additionally requires adding the container user to a `docker` group matching the host's `docker` group ID via `group_add` in `compose.yaml`.
</TLDR>

In very exceptional situations, you may need to be able to run Docker commands from a Docker container. Wait? What?

Imagine this situation: you're running a PHP container, everything is fine and, you wish to run a code quality tool like, let's start easy, `phplint` (<Link to="/blog/php-jakzal-phpqa/#php-parallel-lint">see this article for deeper info</Link>). You don't want to install phplint because you know a very cool Docker image that already contains it (think of **[jakzal/phpqa](https://hub.docker.com/r/jakzal/phpqa)**)

So, you're inside a container and you wish to run another container.

Another example: you're still inside a container and you wish to access the list of running containers, already installed Docker images, volumes, ... (think of [portainer](https://www.portainer.io/))

Let's see in this article how to create your own Docker image, running as root or not, and configure it to allow docker requests.

*The most common real-world use of this technique is a CI pipeline whose job needs to run `docker run`; that's the subject of <Link to="/blog/gitlab-docker-out-of-docker">GitLab - Running Docker-out-of-Docker in your CI</Link>.*

We'll use the **Docker-out-of-Docker also called `DooD`** technique: mounting the host's Docker socket (`/var/run/docker.sock`) and running the Docker CLI inside the container.

<!-- truncate -->

## The Result: Docker Commands, Run From Inside a Container

Once the host's Docker socket is mounted into a container, `docker` commands run from inside it reach the host's daemon directly — no Docker-in-Docker install needed:

![Docker version](./images/version.webp)

`docker image list` works too, from inside the container, listing every image already present on the host. The rest of this article builds the `Dockerfile` and `compose.yaml` behind this, then shows the same trick with a non-root user.

## Why It Works

- The container never runs its own Docker daemon — it only talks to the one already running on the host, over the shared `/var/run/docker.sock`.
- That socket is just a Unix file: mounting it into the container is enough, no privileged mode, no full Docker-in-Docker setup.
- Any Docker CLI installed in the container becomes a client of the host's daemon — `docker version`, `docker ps`, `docker image list` all "just work" once the socket is there.

## Installation

Like always, we'll build a fully working example.

We need two files, a `Dockerfile` and a `compose.yaml`, in a temporary folder:

<ProjectSetup folderName="/tmp/dood">
  <Guideline>
    Now, please run 'docker compose up --detach --build'.
  </Guideline>
  <Snippet filename="Dockerfile" source="./files/Dockerfile" />
  <Snippet filename="compose.yaml" source="./files/compose.yaml" />
</ProjectSetup>

We'll create our Docker image and create a container with this single command: `docker compose up --detach --build`.

And, now, we'll jump in the container by running: `docker compose exec dood /bin/sh`.

By running `docker version` in the container, you get the output shown above. Now to check if you can access the list of images installed on your host (which is in theory impossible), please run `docker image list` and ... it works.

### Docker-out-of-Docker (DooD) is enabled; cool but why?

To check *why*, reopen your `compose.yaml` file and put the `volumes` entry in comment as illustrated below:

<Snippet filename="compose.yaml" source="./files/compose.part2.yaml" />

If you're still in the container, please type `exit` to go back to your host console.

From there, rebuild the image and the container by running again `docker compose up --detach --build && docker compose exec dood /bin/sh`.

Once in the container's console, type `docker version` again and boum.

<Terminal typewriter source="./files/terminal-1.txt" />

It didn't work anymore.

<AlertBox variant="highlyImportant" title="DooD should be able to access the Docker daemon">
As you can see, you should share your Docker socket (i.e. the file called `/var/run/docker.sock` on your host) with the container.
</AlertBox>

Type `exit` again, quit the container, update the `compose.yaml` file again like before (remove the commented lines) and run `docker compose up --detach --build && docker compose exec dood /bin/sh` again.

Back to the console's container, you can thus run commands like `docker ps` to get the list of running containers on the host and f.i. stop some (f.i. `docker container stop 68e41eee2efd`; only possible if Dood is correctly configured).

## More Demos: Running the Container as an Unprivileged User

It was working without too many difficulties because we were root. We've started the container as root. Just type `whoami` in the container to validate this. You can also type `id -u` to see that your user ID is `0` (root).

And you know, it's a bad idea to run containers as root so let's create a specific user.

To do this, we need to update our files.

<Snippet filename="Dockerfile" source="./files/Dockerfile.part2" />

<Snippet filename="compose.yaml" source="./files/compose.part3.yaml" />

Now, build this new image and jump in the container using, always the same, this command: `docker compose up --detach --build && docker compose exec dood /bin/sh`.

By typing `whoami` we can see that we're no more root but `johndoe` with user ID 1000 (`id -u`) and group ID 1000 (`id -g`).

Since we're still sharing our `/var/run/docker.sock` in our yaml file, we're expecting that Docker-out-of-Docker still works; right?

Let's try: `docker ps` to obtain the list of containers.

<Terminal typewriter>
$ docker ps
permission denied while trying to connect to the Docker daemon socket at unix:///var/run/docker.sock: Get "http://%2Fvar%2Frun%2Fdocker.sock/v1.51/containers/json": dial unix /var/run/docker.sock: connect: permission denied
</Terminal>

Everything seems OK but ... why?

To be able to run Dood with an unprivileged user, you should take care about this: your user should be members of the host `docker` group. And `compose.yaml` comes with an easy way to do this.

Please update your `compose.yaml` by adding the two lines below.

<Snippet filename="compose.yaml" source="./files/compose.part4.yaml" />

Jump in the container once more: `docker compose up --detach --build && docker compose exec dood /bin/sh`

And try `docker ps` again; it works. You can now have access to all Docker commands again like `docker image list`.

## Under the Hood (skip this if you just want to use it)

<AlertBox variant="caution" title="Still didn't work?">
It should work. If not, please make sure you've the latest Docker version (the one I've used for this tutorial is Docker Desktop v4.42.1).

Inside your container, please run `ls -alh /var/run/docker.sock` to look at the permissions of the Docker socket inside the container. You'll see the file is owned by the `root` user **BUT SHOULDN'T BE** owned by `root`. If you see `root` for both the user and the group, you've found why it didn't work. Your unprivileged user isn't a member of the `root` group, but is indeed a member of the `docker` group (the one having group ID `1001`).

By running `ls -alh /var/run/docker.sock`, you should see `1001` (or `docker`) for the group.

</AlertBox>

### What is this group 1001?

As said, to be able to run DooD as an unprivileged user, you should be a member of the `docker` group on the host (not the `docker` group you can retrieve in the container).

One way to retrieve that ID is to run `getent group docker | cut -d: -f3`.  You'll most probably see `1001` since it's the standard ID for that group.

<AlertBox variant="note">
As you've seen, I've not hardcoded the ID in the proposed yaml file but I've defined an operating system variable called `DOCKER_GROUPID` and, if that variable didn't exist, I'm using value `1001`.

</AlertBox>

So, to make the script robust, we just need to initialize the `DOCKER_GROUPID` variable before building the image:

<Terminal typewriter>
$ DOCKER_GROUPID="$(getent group docker | cut -d: -f3)" docker compose up --detach --build && docker compose exec dood /bin/sh
</Terminal>

### DooD's security limits

Mounting `/var/run/docker.sock` is convenient, but be honest with yourself about what it grants: any process able to reach that socket can ask the host's daemon to start a new container with almost any mount or privilege it wants — including one that mounts the host's root filesystem. In practice, DooD access is root-equivalent access to the host, group membership or not. Reserve it for trusted contexts (your own dev machine, a CI runner you control) — never expose it to a container running third-party or untrusted code.

## Conclusion

Running Docker-out-of-Docker in a container running as root is quite easy — you just need to install `docker` while building the image and mount your Docker socket.

It's not so easy if you're using an unprivileged user, but it becomes easy once you've found the right way: using the `group_add` property and retrieving the ID of the local `docker` group.

<AlertBox variant="note">
Don't try `group_add` with `docker` (the group name) instead of the ID; it won't work.

</AlertBox>

The most common place this technique earns its keep is a CI runner: see <Link to="/blog/gitlab-docker-out-of-docker">GitLab - Running Docker-out-of-Docker in your CI</Link> for the GitLab-specific setup. For an everyday-desktop use of the same socket mount, <Link to="/blog/lazydocker">lazydocker in a container</Link> puts a live dashboard of every host container one command away.

## Special thanks 🙏

Thanks to Metin Y. ([meyay](https://forums.docker.com/u/meyay/summary)) who has notified me about an error in the terminology I've used. In my first version, I referred to the technique I describe here as *Docker-in-Docker (dind)*; this was incorrect.

By mounting the host's Docker socket (`/var/run/docker.sock`), it's the **Docker-out-of-Docker** technique.
