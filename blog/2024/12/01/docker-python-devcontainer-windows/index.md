---
slug: docker-python-devcontainer-windows
title: Docker - Easy setup of Python under Windows
date: 2024-12-01
description: Easily set up a Python development environment on Windows using Docker and VSCode devcontainers. Start coding instantly without installing Python locally.
authors: [christophe]
image: /img/v2/devcontainer.webp
series: Coding using a devcontainer
mainTag: python
tags:
  - devcontainer
  - docker
  - python
language: en
review_date: 2026-07-30
updates:
  - date: 2026-12-27
    note: "The default Python version of the Dockerfile is now 3.13, as in the .docker.env file."
---
<!-- cspell:ignore PYTHONDONTWRITEBYTECODE,PYTHONUNBUFFERED,HISTFILE -->
<!-- cspell:ignore addgroup,adduser,keyscan,hadolint,gecos,endregion -->
<!-- cspell:ignore bashhistory,groupid,commandhistory,pylint,synchronised,hexa -->
<!-- cspell:ignore mypy,pylance -->
![Docker - Easy setup of Python under Windows](/img/v2/devcontainer.webp)

<TLDR>
This article ports the earlier Linux Python devcontainer setup to Windows: the same `Dockerfile`, `compose.yaml`, `.docker.env` and `.devcontainer/devcontainer.json` files are reused unchanged, but GNU Make is replaced with a `make.bat` DOS batch script so commands like `make build`, `make up`, `make bash`, and `make devcontainer` work identically from an MS-DOS prompt — giving a Python coding environment with no local Python install.
</TLDR>

In a <Link to="/blog/docker-python-devcontainer">previous article</Link>, I've provided some files to be able to quickly create a Python environment under Linux. Today, let's play and use the exact same files but this time under Windows.

Today's challenge is easy: create a Python environment on my Windows machine without having to install Python, of course, and without having to configure VSCode. Just run some magic and, voilà, as a Python newcomer, I can start coding without first losing time configuring my computer.

*As soon as you write real code in it, add the tools from <Link to="/blog/python-qa">Python - Code Quality tools</Link>: they run inside the container too, so your Windows machine stays untouched.*

<!-- truncate -->

So, in the <Link to="/blog/docker-python-devcontainer">Docker - Python devcontainer</Link> blog post, I've provided a few files and we'll reuse them, unchanged, in this article. Assume they're already sitting in a project folder on your machine and you've opened an MS-DOS console positioned there — here's what happens when you run the same commands as under Linux, straight from DOS.

## Time to start

All the commands below should be started from a MS-DOS command prompt and you should be located in your project's folder (`cd %USERPROFILE%\Documents\Python`).

### Build the Python Docker image

The first thing to do, only once, is to create the Docker image. This is done by running `make build`:

![Building the Docker image](./images/make_build.webp)

### Create a Docker container

Then, once a day, you have to run `make up`:

![Create a Docker container](./images/make_up.webp)

You have to do this just once a day, i.e. most probably the container will be terminated when you shut down your computer. Just run `make up` the next morning to *wake* it back up.

### Entering the container

If you need to enter your Docker container (started by `make up`), just run `make bash`.

You'll get a different console like the one illustrated below (see the blue whale f.i.). The screenshot below illustrates displaying Python's version number:

![Entering the container](./images/make_bash.webp)

Remember the files we've created in the previous chapter. One file was called `main.py` with a straightforward Python script; let's run it:

![Running main.py](./images/make_bash_main.webp)

You simply need to run the `python` binary followed by the script name to start.

<AlertBox variant="info">
So, you're actually inside a running container (see the blue whale). You should type `exit` to quit the container (the container will still keep running) and return to your MS-DOS console.

</AlertBox>

## Starting VSCode and start your developer journey

Just run `make devcontainer` (in your MS-DOS console; not in a container), you'll start Visual Studio Code inside your Docker container. That feature is called *devcontainer*.

![Running VSCode - Devcontainer](./images/make_devcontainer.webp)

In VSCode, you can, if you like this way of working, press <kbd>CTRL</kbd>+<kbd>\`</kbd> to start a terminal (you can also click on the `View` menu then click on `Terminal` menu entry; same thing).

![Using the VSCode Terminal](./images/vscode_terminal.webp)

So, here, if you want to run the `main.py` script, just type `python src/main.py` and press <kbd>Enter</kbd>.

![Running the main.py script from the terminal](./images/vscode_terminal_running.webp)

<AlertBox variant="info">
For Windows users, please note that the container (and thus VSCode) is running in Linux. There are a lot of differences for sure. What you should know is that Linux use `/` as directory separator and not `\` like DOS/Windows. This is why we've typed `src/main.py` and not `src\main.py`.

</AlertBox>

### Can I add Python's addons in VSCode?

For sure, just go to the list of addons (press <kbd>CTRL</kbd>+<kbd>SHIFT</kbd>+<kbd>X</kbd>) and ... as you can see, some are already installed. This is one of the advantages of using a Devcontainer like you do right now (see the `.devcontainer/devcontainer.json` file you've created earlier).

![VScode Addons](./images/vscode_addons.webp)

I'm speaking about magic, but let's go into detail now and see how that file/folder structure is actually created. I could provide you with a ZIP archive, for example, with all the files already created and the structure, but that would be less ... fun, wouldn't it?

## Create a file/folder structure

Please create a folder on your Windows machine, f.i. let's create a folder called `Python` in your documents (in MS-DOS, here is the command to run `mkdir %USERPROFILE%\Documents\Python` and jump in it: `cd %USERPROFILE%\Documents\Python`).

Of course, you can start Windows Explorer, go to your *Documents* folder and create the folder and all the files like that:

![Windows Explorer](./images/explorer.webp)

Please create all required files (the ones from the previous blog post). We have NOT modified these files: we can thus use the exact same files whether we're running under Linux or Windows.

Just add a new file on your Windows folder and copy/paste the content from here below.

Copy/paste the content below in a file on your system called `.devcontainer/devcontainer.json`.

<Snippet filename=".devcontainer/devcontainer.json" source="./files/devcontainer.json" />

Copy/paste the content below in a file on your system called `src/main.py`.

<Snippet filename="src/main.py" source="./files/main.py" />

<Snippet filename="src/requirements.txt">

Yes, an empty file... The file has to be present but right now, we don't need to put any dependencies.

</Snippet>

Copy/paste the content below in a file on your system called `.docker.env` (in Linux world; such files are hidden ones since they start with a dot).

<Snippet filename=".docker.env" source="./files/.docker.env" />

Copy/paste the content below in a file on your system called `compose.yaml`.

<Vars name="app_python" labels={{ name: "Container name" }} />

<Snippet filename="compose.yaml" source="./files/compose.yaml" />

Copy/paste the content below in a file on your system called `Dockerfile`.

<Snippet filename="Dockerfile" source="./files/Dockerfile" />

## Create our DOS batch file

Here the difference with Linux: instead of using GNU Make, we'll simply use a MS-DOS batch script. We'll call it `make.bat` so we can use actions like `make build` or `make up` as we are used to under Linux; but this time, under DOS.

Please create this additional file:

<Snippet filename="make.bat" source="./files/make.bat" />

## Our configuration right now

At this stage, here is our project in VSCode:

![The project in VSCode](./images/vscode_setup.webp)

And here's how we can see it in Windows Explorer:

![Windows Explorer](./images/explorer.webp)

Start a MS-DOS console (i.e. press the <kbd>Windows</kbd> key on your keyboard or click on the Start Menu, then start to type `cmd`)

![Running MS DOS](./images/cmd.webp)

Open the console and go to your project's folder i.e. run `cd %USERPROFILE%\Documents\Python`.

Below is how the project looks right now:

![How the project looks like in DOS](./images/msdos.webp)

## Can I use another version of Python?

For sure, just edit the file called `.docker.env` and you'll find this line: `DOCKER_PYTHON_VERSION=3.13-slim`. Just change the version number, save the file and run `make build` then `make up` and, finally, `make devcontainer` to rebuild everything and use the newer version.
