---
slug: dagger-python
title: Dagger.io - Using dagger to automate your CI workflows
date: 2024-12-26
description: Automate your CI/CD workflows with Dagger.io and Python. Quickly run code quality tools (Pylint, Black, Ruff) and test your entire pipeline locally to simplify integration.
authors: [christophe]
image: /img/v2/dagger.webp
mainTag: code-quality
tags:
  - code-quality
  - github
  - gitlab
language: en
updates:
  - date: 2026-12-27
    note: "Updated Dagger from 0.15.1 to 0.21.12 and replaced the Debian Buster base image, which could no longer be built. Added a warning about Dagger 1.0."
  - date: 2026-08-09
    note: "Restructured for time-to-value: the local pipeline proof now comes before the setup steps."
  - date: 2026-07-30
    note: "Fixed dead link: Dagger GitLab docs moved from /integrations/gitlab to /ci/integrations/gitlab."
---
<!-- cspell:ignore pylint,pyproject,stopit,randint,workdir,pylintrc,docparams,mccabe,mypy -->
<!-- cspell:ignore hadolint,xvfz,aaaaaargh,dind,dood,usermod -->
<!-- markdownlint-disable-file MD010 -->

![Dagger.io - Using dagger to automate your CI workflows](/img/v2/dagger.webp)

<TLDR>
This article walks through "daggerizing" a Python project with Dagger.io so CI steps (Pylint, Black, mypy, Ruff) can be defined once in Python functions and run identically both locally (via a Dockerized `dagger` CLI, wrapped in `make lint`/`make format` targets) and in a remote CI like GitLab — eliminating the slow push-and-pray loop of debugging a `.gitlab-ci.yml` only on the server. It covers `dagger init`, writing pipeline functions, running them concurrently with `run-all`, and configuring the GitLab runner to share the Docker socket.
</TLDR>

<AlertBox variant="warning" title="Written for Dagger 0.x">
Dagger 1.0 changed the way a project is initialized: `dagger init --sdk=python`, used below, no longer exists in that version. This tutorial pins Dagger 0.21.12, the version its commands were tested with. For Dagger 1.0, please follow the [official documentation](https://docs.dagger.io/).

</AlertBox>

**Be careful, it's a bomb.** Docker has revolutionized the world; let's not be afraid to say it loud and clear, and most probably [Dagger.io](https://dagger.io/), created by the same people as Docker, will follow in its footsteps.

Dagger.io aims to be a tool that lets you execute steps of a workflow in exactly the same way as a **CI/CD** (**Continuous Integration / Continuous Delivery**) system like the ones of GitHub, GitLab, Jenkins, ... does.

But what is a CI? It's a step carried out by your server once you've pushed a new version of your project. During a CI, you can validate the syntax of your code, make sure it conforms (e.g. to formatting rules), run code quality analysis tools such as checking that you don't have any undeclared or untyped variables or dead code (e.g. a function you no longer use).

During a CI, you can also launch your unit tests and run them each time you push out a new version of your project.

The aim of the CI is to ... **crash as soon as something isn't in the expected state**; e.g. you've forgotten a `;`, you've got a violation (spaces used instead of tabs), a unit test no longer works, etc. So the aim of CI is to guarantee that your code is excellent.

<!-- truncate -->

## The Result: A Working Pipeline, No YAML, No Push

Once Dagger is wired into a small Python project, `dagger init` scaffolds a working pipeline in about two minutes — no CI server involved, no `.gitlab-ci.yml` to push and wait on:

<Terminal typewriter source="./files/terminal-4.txt" />

And the pipeline is immediately callable, right there on your machine:

<Terminal typewriter source="./files/terminal-3.txt" />

Two sample functions (`container-echo`, `grep-dir`) already exist out of the box — proof that a Dagger pipeline is just Python functions you can run locally. The rest of this article turns those samples into real Pylint/Black/mypy/Ruff steps, then wires the exact same pipeline into a GitLab CI.

## Why It Works

- CI steps are plain Python functions — no YAML DSL to learn, no syntax that only exists on the server.
- The exact same function runs on your laptop and inside GitLab/GitHub: same container, same output, no more surprises after a push.
- Dagger runs everything inside a container it controls, so the tools your pipeline needs (Pylint, Black, mypy, Ruff, ...) are pinned and reproducible, not "whatever happens to be on the runner."
- Functions compose: call one to lint, or call a `run-all` function to fire lint/format/type-check/ruff concurrently and stop at the first failure.
- The old push → wait → read the log → guess → push again loop can be exercised entirely offline, before anything ever reaches the server.

## Installation

During this tutorial, we'll **daggerize** a repository, i.e. we'll start from zero, create a small Python script, create a Dagger Docker image, then initialize our project to use Dagger.

Let's create a temporary folder for Dagger and jump in it: `mkdir /tmp/dagger && cd $_`.

Please create there a Python script in a subfolder `src` and let's call it `src/main.py`:

<Snippet filename="src/main.py" source="./files/main.py" />

Amazing application to tell us, random, *Hello world* or *Bonjour le monde!*

### Our objectives

Every time we will push our codebase to our versioning application (like GitLab), we want to:

- Run [Pylint](https://pypi.org/project/pylint/), *Lint python scripts using Pylint - Run analyses your code without actually running it*,
- Run [Black](https://black.readthedocs.io/en/stable/), *Format the script using Black*,
- Run [Mypy](https://github.com/python/mypy/), *Mypy is a program that will type check your Python code* and
- Run [Ruff](https://github.com/astral-sh/ruff), *an extremely fast Python linter and code formatter*

(I've covered these four tools in detail in <Link to="/blog/python-qa">Python - Code Quality tools</Link>.)

These steps are fired in our CI (GitLab, GitHub, ...) every time we push our code and, to do the same actions locally, we need to create f.i. some make actions (`make lint`, `make format`, ...).

### We want Dagger

![Dagger](./images/dagger.webp)

No surprise there; at some point we have to install Dagger. Install? Ouch no; we're not going to install it because, being Docker lovers, we're going to use Docker and create our Dagger image.

Please create a new subfolder called `.docker` and in that folder, a file called `Dockerfile`:

<Snippet filename=".docker/Dockerfile" source="./files/Dockerfile" />

We need to build our image so let's run `docker build -t dagger_daemon -f .docker/Dockerfile .`

### Daggerize our application

As said above, we need to create some stuff to *daggerize* our application.

To do this, we have to run the `dagger init` command and since we're using a Docker image where `dagger` is the entry point, the command to start is: `docker run -it --rm -v /var/run/docker.sock:/var/run/docker.sock -v .:/app/src dagger_daemon init --sdk=python --source=./.pipeline`

<AlertBox variant="info" title="Let's understand this long command line:">
* by using `-it` we will interact (if needed) with the container and we'll allocate a TTY terminal i.e. get the output of running command just like if we've started it on our machine,
* you've to share your local `/var/run/docker.sock` with the container because Dagger will use Docker-out-of-Docker (aka `DooD`) and for this reason, the container should be able to interact with your instance of Docker (`-v /var/run/docker.sock:/var/run/docker.sock`) and
* you've to mount your local current folder with the container (`-v .:/app/src`).
* `dagger_daemon` is the name of our image
* `init --sdk=python --source=./.pipeline` is the Dagger command to start

</AlertBox>

It'll take around two minutes to download and initialize Dagger (for the first time). By looking at your file system, you'll see, oh, the owner is `root` and not you — that's the file listing shown above.

Please run `sudo chown -R christophe:christophe .` (and replace my first name with your Linux username).

Let's look at the tree structure:

```tree expanded=true showJSX=false debug=false
.
├── LICENSE
├── dagger.json
└── .pipeline
    ├── pyproject.toml
    ├── sdk
    ├── src
    │   └── src
    │       ├── __init__.py
    │       └── main.py

```

Remember, `dagger` has been defined as our entrypoint (see our `Dockerfile`) so, to get the help screen of Dagger, simply run `docker run -it --rm -v /var/run/docker.sock:/var/run/docker.sock -v .:/app/src dagger_daemon call --help` — you'll get the same function list shown at the top of this article (this first time it'll take more time since Dagger needs to build the pipeline).

## More Demos

### Create our linting function

Functions are defined in the `.pipeline/src/src/main.py` file.

Please open that file and add a new function like below:

<Snippet filename=".pipeline/src/src/main.py" source="./files/main.part2.py" />

Save the file and run `docker run -it --rm -v /var/run/docker.sock:/var/run/docker.sock -v .:/app/src dagger_daemon call --help` again. See, we've our new function:

<Terminal typewriter source="./files/terminal-2.txt" />

And we also get the list of parameters for our lint function `docker run -it --rm -v /var/run/docker.sock:/var/run/docker.sock -v .:/app/src dagger_daemon call lint --help`:

<Terminal typewriter source="./files/terminal-1.txt" />

Now, back to the `.pipeline/src/src/main.py` and replace the entire file (we don't need sample functions) with this content:

<Snippet filename=".pipeline/src/src/main.py" source="./files/main.part3.py" />

We'll thus remove the two sample functions and we'll implement our linting function. We'll also define the `src` folder as the default one so we don't need to add `--source src` anymore when calling dagger.

By running `docker run -it --rm -v /var/run/docker.sock:/var/run/docker.sock -v .:/app/src dagger_daemon call lint` we'll then ask the pipeline to run our linter (Pylint here) on our current folder.

Since it's the first time, Dagger will need to make some initializations (like installing PyLint) then we'll get the output:

![Partial output - Pylint](./images/pylint.webp)

Yes! PyLint worked and alerted us about a missing module docstring.

Edit `src/main.py` and add some valid module docstring (or just ignore that warning):

<Snippet filename="src/main.py" source="./files/main.part4.py" />

Running `docker run -it --rm -v /var/run/docker.sock:/var/run/docker.sock -v .:/app/src dagger_daemon call lint` again will congratulate us now with a score of 10/10.

Edit the `src/main.py` file again, f.i. make a typo by updating the line `else:` and remove the final `:` and the linter won't be happy anymore.

<AlertBox variant="info">
We've successfully created our first task and we've successfully fired it on our machine.

</AlertBox>

### Create a makefile

It becomes quite difficult to remember all these `docker xxx` commands, no? Let's simplify this by creating a `makefile` (if you're new to this, read <Link to="/blog/makefile-using-make">Linux Makefile - When to use a makefile</Link> first).

Thanks to the following `makefile`, we'll be able to just run `make build` to create our Dagger Docker image and `make lint` to run the lint function.

You'll also have a `make bash` action to jump into an interactive shell (type `exit` to quit the shell and come back to your host console). Easy, no?

And `make help` will show the Dagger help screen.

<Snippet filename="makefile" source="./files/makefile" />

### Formatting the code using Black

Edit the `.pipeline/src/src/main.py` file and add this new function:

<Snippet filename=".pipeline/src/src/main.py" source="./files/main.part5.py" />

So, from now, you can run `dagger call format` (from inside the container i.e. run `make bash` first) or `docker run -it --rm -v /var/run/docker.sock:/var/run/docker.sock -v .:/app/src dagger_daemon call format` (from your host).

### Towards the universe and infinity

Ok, we've now two tasks and we've to implement a lot more. We can do a lot of copy/paste or take time to start thinking:

1. It would be nice to not specify every time the source folder,
2. It would be nice to start all tasks at once, asynchronously
3. It would be nice to have a configuration folder where we'll store configuration files

We need to make a little change to our Docker image:

<Snippet filename=".docker/Dockerfile" source="./files/Dockerfile.part2" />

This done, run `make build` to create a fresh Docker image with `anyio` installed.

Now, we'll update the `.pipeline/src/src/main.py` file and add some more new functions:

<Snippet filename=".pipeline/src/src/main.py" source="./files/main.part6.py" />

This new file comes with a lot of changes:

We've defined two global variables called `source` and `config`. So, now, we don't pass the `source` folder to the lint function anymore (local parameter) but just need to set it once (global parameter). We've also added a `config` folder to be able to tell Dagger where our configuration files are stored.

<Snippet filename=".pipeline/src/src/main.py" source="./files/main.part7.py" />

We have two new functions called `mypy` and `ruff` and a last one called `run_all`:

<Snippet filename=".pipeline/src/src/main.py" source="./files/main.part8.py" />

That one will start all the four functions concurrently and will wait until one fails or the four succeed.

## Under the Hood (skip this if you just want to use it)

### Configuration files

Before running these new functions, we need to create some configuration files.

<Snippet filename=".config/.pylintrc" source="./files/.pylintrc" />

<Snippet filename=".config/black.toml" source="./files/black.toml" />

<Snippet filename=".config/mypy.ini" source="./files/mypy.ini" />

<Snippet filename=".config/pyproject.toml" source="./files/pyproject.toml" />

<Snippet filename="makefile" source="./files/makefile.part2" defaultOpen={false} />

### Implementing a GitLab CI using Dagger

Let's go back to our objective: to simplify the pipeline process both at CI level (GitLab, GitHub, etc.) and locally.

We've just done the local part, let's tackle the remote CI.

For the next chapters, I'll suppose you're using a self-hosted GitLab server.

#### Allowing the GitLab runner to access Docker

I'm not an expert in GitLab runner configuration but the following configuration is working for me. I've detailed that setup, and the folder-sharing pitfall coming with it, in <Link to="/blog/gitlab-docker-out-of-docker">GitLab - Running Docker-out-of-Docker in your CI</Link>.

Do an SSH connection to your GitLab runner server and edit the `/etc/gitlab-runner/config.toml` file (you should be root). Just add `/var/run/docker.sock:/var/run/docker.sock` for the `volumes` property:

<Snippet filename="/etc/gitlab-runner/config.toml" source="./files/config.toml" />

Also, make sure the Linux user used by your GitLab runner (default username is `gitlab-runner`) is part of the `docker` group. This is done by running `sudo usermod -aG docker gitlab-runner` in the CLI (see [https://docs.gitlab.com/ee/ci/docker/using_docker_build.html#use-the-shell-executor](https://docs.gitlab.com/ee/ci/docker/using_docker_build.html#use-the-shell-executor)).

<AlertBox variant="info">
Official Gitlab documentation about [volumes](https://docs.gitlab.com/runner/configuration/advanced-configuration.html#volumes-in-the-runnersdocker-section).

</AlertBox>

To check if it's working, run `sudo su gitlab-runner` to switch to that user and run `docker info` and `docker image list` and check if it works. If yes, then your user is part of the Docker group.

#### Configure your CI

Please create a GitLab repository, push your existing project there.

Now, please create a file called `.gitlab-ci.yml` with this content:

<Snippet filename=".gitlab-ci.yml" source="./files/.gitlab-ci.yml" />

And push the changes to GitLab. The presence of the `.gitlab-ci.yml` file will tell GitLab to instantiate a pipeline after each commit and, here in our example, to start the four jobs.

<AlertBox variant="info" title="Docker Socket Binding">
The provided example is using the technique called **Docker Socket Binding**: we don't need to define the `DOCKER_HOST` variable for instance as we can see in [the official Dagger documentation](https://docs.dagger.io/ci/integrations/gitlab). Indeed, if not specified, `DOCKER_HOST` is set to `unix:///var/run/docker.sock` ([doc](https://docs.gitlab.com/runner/configuration/advanced-configuration.html#the-runnersdocker-section)).

Since we've shared the Docker daemon (`/var/run/docker.sock`) in our GitLab `/etc/gitlab-runner/config.toml` configuration file, we've allowed the CI to access the socket.

</AlertBox>

But, you can also use the asynchronous mode since we've implemented a `run-all` feature:

<Snippet filename=".gitlab-ci.yml" source="./files/.gitlab-ci.yml.part2" />

## Conclusion

We've built a custom Dagger Docker image, daggerized an existing project, and defined four functions (`lint`, `format`, `mypy` and `ruff`) plus a `run-all` one to start them all concurrently. `make` actions spare us from remembering the long Docker CLI commands, and the exact same functions now also run inside a GitLab CI, sharing the Docker socket with the runner.

The push → wait → read the log → guess → push again loop from the introduction is gone: everything that fires in CI can be exercised and debugged locally first, in seconds, not minutes on a remote server.

If you haven't already, read <Link to="/blog/python-qa">Python - Code Quality tools</Link> for more detail on Pylint, Black, mypy and Ruff themselves.
