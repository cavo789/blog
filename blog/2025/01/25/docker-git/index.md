---
slug: docker-git
title: Docker - Install and use Git in a container just like you do on your host
date: 2025-01-25
description: Improve your dev workflow! Learn to install and set up Git inside your Docker container by sharing your host's configuration and SSH key, allowing you to run all Git commands without exiting the container.
authors: [christophe]
image: /img/v2/git.webp
mainTag: docker
tags:
  - devcontainer
  - docker
  - git
  - ssh
language: en
review_date: 2026-07-30
---
![Docker - Install and use Git in a container just like you do on your host](/img/v2/git.webp)

<TLDR>
Streamline your development workflow by running Git commands directly inside your Docker container. This guide shows you how to install Git in your container and configure it to use your host machine's Git settings and SSH keys. By mounting your local `.gitconfig` and `.ssh` directory into the container, you can `git clone`, `git commit`, and `git push` from within your development environment, eliminating the need to switch back to your host for version control tasks.
</TLDR>

So, no need to tell it anymore, I'm doing everything in Docker containers even coding (since I'm coding using devcontainers) but ... till now, I was using `git` on my host only.

I mean, I need `git` on my host because I should be able to clone a repository. But the question is: should I use git from my host except for `git clone`? Can I work in my container and from there do actions like a `git push`?

My current workflow is: from my host, I'm cloning a repo on my disk then I build Docker image(s), run container(s) and jump in it (like starting my devcontainer). I start too a console in my container to start processes, work on files, ...

From time to time, I push my changes to my versioning system (like Gitlab/GitHub) and here is the point: I need to exit my devcontainer (or use another console), go back to my host and run, from my host, commands like `git add . && git commit -m "feat: The great feature I'm working on it" && git push`.

Let's see how to improve this process and be able to run `git` commands from inside our container.

*Sharing your SSH key with a **running container**, as we do here, is not the same problem as using it during the **build** of an image; that second case is covered in <Link to="/blog/docker-use-ssh-during-build">Docker secrets - Using your SSH key during the build process</Link>. And the `.gitconfig` we're about to mount is the one described in <Link to="/blog/git-config">Git - Some tips for your .gitconfig file</Link>.*

<!-- truncate -->

<!-- TODO(author): capture a real terminal transcript showing `git --version` then `git config --list` run from inside the container, with the host's `.gitconfig` values visible — not reproducible in this session (requires a live Docker daemon and the reader's own SSH key/.gitconfig). -->

## Why It Works

- Your `.gitconfig` and SSH key are **mounted**, not copied, into the container — read-only for the key — so there's nothing to keep in sync and nothing extra baked into the image.
- `git` runs *inside* the container but authenticates and identifies commits exactly as it would on your host, because it's reading the same files.

## Creating a demo container

Like always, we'll build a fully working example.

We need two files, a `Dockerfile` and a `compose.yaml`, in a temporary folder:

<ProjectSetup folderName="/tmp/git">
  <Guideline>
    Now, please run 'docker compose up --detach --build'.
  </Guideline>
  <Snippet filename="Dockerfile" source="./files/Dockerfile" />
  <Snippet filename="compose.yaml" source="./files/compose.yaml" />
</ProjectSetup>

<AlertBox variant="caution" title="I assume your current ssh key is called id_ed25519">
Please run `ls -alh ${HOME}/.ssh/` on your host and check if you've a file `id_ed25519` there. It's your SSH private key. Perhaps you aren't using that file but another one called `id_rsa`. If so, please update the `compose.yaml` file and replace there `id_ed25519` by `id_rsa`.

</AlertBox>

## Running it

We'll create our Docker image and create a container with this single command: `docker compose up --detach --build`.

And, now, we'll jump in the container by running: `docker compose exec docker_git /bin/sh`.

As first check, simply run `git --version` to check if `git` is well installed (which is the case).

## Sharing your configuration

Take a look to the `compose.yaml` file you've created previously.

We've the following line:

```yaml
- ${HOME}/.gitconfig:/root/.gitconfig
```

This tells Docker to share (mount) our local `${HOME}/.gitconfig` file (i.e. our configuration file) with the container. Since, in this example, we're running the container as root, we need to put `/root/.gitconfig` as the target.

<AlertBox variant="info">
If you don't know yet what is this file, just type `cat ${HOME}/.gitconfig` in the console to see its content; it's your git configuration settings.

</AlertBox>


Let's check if it works still in the console inside the container, please run `git config --list` in your container's shell. You'll see the same configuration you've on your host machine. The sharing has worked as expected.

<AlertBox variant="caution">
In case, for instance, your container is running as `john_doe`, the line has to be `- ${HOME}/.gitconfig:/home/john_doe/.gitconfig` in the yaml file.

</AlertBox>


## Share your credentials

Take a look once more to the `compose.yaml` file.

We've this line:

```yaml
- ${HOME}/.ssh/id_ed25519:/root/.ssh/id_ed25519:ro
```

Think to replace `id_ed25519` by the name of the key you're using like f.i. `id_rsa` if needed.

<AlertBox variant="info">
Same remark as previously, update the target path to match your user's home directory in the container if needed.

</AlertBox>

So, since we've already shared both our configuration file and our SSH key, you can, from inside the container, run a git command like `git clone git@your_private_repo` and, as mentioned in the introduction, work on your codebase then run `git add . && git commit -m "feat: The great feature I'm working on it" && git push`.

## Conclusion

From now, you can use any git commands inside your container.

If you've followed the tutorial here above, you can now perfectly do `git clone <<your_private_repo>>` from inside the container and it'll work.

To go further, take a look on the <Link to="/blog/git-precommit">Git - pre-commit hooks</Link> article to learn how to configure your container to run hooks before committing files.
