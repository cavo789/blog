---
slug: makefile-help
title: Linux Makefile - Adding a help screen
date: 2023-12-25
description: Implement a beautiful and clear help screen in your Linux Makefile. A simple guide to automatically list all targets, descriptions, and create grouped sections.
authors: [christophe]
image: /img/v2/makefile.webp
mainTag: makefile
tags:
  - linux
  - makefile
language: en
updates:
  - date: 2026-12-28
    note: "This blog no longer uses a makefile: the links now point to its last version."
review_date: 2026-07-30
---
![Linux Makefile - Adding a help screen](/img/v2/makefile.webp)

<TLDR>
This article shows how to add a self-documenting help screen to a Makefile: add a `default: help` target so running bare `make` shows it, define a `help:` target that parses `##`-prefixed comments after each target name to print a description, and group related targets under `##@ Section Name` headers for a clean, categorized command list.
</TLDR>

By using a makefile, as you already know, you can gather in one place a lot of *actions* like `make bash`, `make build`, `make deploy`, ... just like I did for years on this blog (see [the last version of my makefile](https://github.com/cavo789/blog/blob/de5e26f692f84869df2f58ccc2a4b5de6837d7d5/makefile)). *Not convinced yet that you need one? Read <Link to="/blog/makefile-using-make">Linux Makefile - When to use a makefile</Link> first.*

What's really nice is being able to type `make` at the command line without any other options and then get a screen with lists of existing commands and a short one-line explanation.

That's what we'll be looking at in this article.

<!-- truncate -->

## What you will get

Type `make`, alone, and this is the screen your project answers with by the end of this article:

<Terminal typewriter wrap={false} source="./files/terminal-1.txt" />

Every target, its one-line description, grouped under section headers — and all of it read from the makefile itself, so it can never fall out of date with the commands it documents.

Three ingredients get you there: a `default:` target, a `help:` target that parses the file, and a `##` comment after each target name.

## The starting point

For the demo, please start a Linux shell and run `mkdir -p /tmp/makefile && cd $_` to create a folder called `makefile` in your Linux temporary folder and jump in it.

Please create a new file called `makefile` with this content:

<Snippet filename="makefile" source="./files/makefile" />

<AlertBox variant="danger">
The indentation in a makefile **SHOULD BE** made using tabs and not spaces, this is crucial. So please make sure, if your file didn't work, you know what to do.

</AlertBox>

That file contains a few *targets* (=actions) and a simple `printf` statement to display a text. Except for echoing something into the console, that `makefile` does nothing.

<Details label="`make` is not installed yet?">

We will use `GNU make` so you need to have it.

Please run `which make` in your Linux console to check if `make` is already installed. If so, you will get, for example, `/usr/bin/make` as a result.

If you got `make not found`, please run `sudo apt-get update && sudo apt-get -y install make` to install it.

</Details>

## Adding the default action

We're ready to start our implementation.

We have to do three things for this:

1. Add a `default: help` action
2. Add a `help:` target (a target is, in Make terminology, an action)
3. Edit each target and add a small description.

### Step 1 - Adding the default action

In the absence of a `default:` action defined in the file, as in your example, the first action will be executed.

So, right now, if you run `make` (without any other arguments), you'll get the *Start an interactive shell...* message — that's the result of the `bash:` target, the first one in the file.

<Terminal typewriter>
$ make
Start an interactive shell in the Docker container; type exit to quit
</Terminal>

Please edit the file and add the highlighted line below:

<Snippet filename="makefile" source="./files/makefile.part2" />

### Step 2 - Adding the help target

Still in your editor, please add the highlighted block below; the position where you'll copy/paste it is not important but, logically, let's put this new action as the first one since it's the one that will be executed by default.

<Snippet filename="makefile" source="./files/makefile.part3" />

Right now, if you type `make` on your console, you'll get this:

<Terminal typewriter wrap={false}>
Usage:
  make \<target>

  help                  Show the help with the list of commands
</Terminal>

### Step 3 - Add a description for each target

Take a look at your new `help` target: the description *Show the help with the list of commands* is prefixed by a double `#`. This is how to add a description.

<Snippet filename="makefile" source="./files/makefile.part4" />

So, you have to edit your makefile for the last time, and, for each target, add a `## a small, one line, description` text; like below, our final file:

<Snippet filename="makefile" source="./files/makefile.part5" />

And now, by running `make` you'll get a nice help screen:

<Terminal typewriter wrap={false} source="./files/terminal-2.txt" />

As you can see, the order of targets respects the order in your file. `help` is displayed first because it's the first target in the file, so remember to reorder targets in your file based on your logic (e.g., alphabetically).

## Step 4 - Add a subtitle between each "main section"

Imagine you have dozens of targets... It would be nice to group them into sections: everything concerning your application, everything relating to your database, actions of the Code Analysis type, and so on.

To do this, simply add a line with this syntax: `##@ My project` as illustrated below:

<Snippet filename="makefile" source="./files/makefile.part6" />

And here is the final result — the grouped help screen shown at the beginning of this article.

## Take a look at the one I used for this blog

This blog was maintained using such a makefile for years; you can still read [its last version](https://github.com/cavo789/blog/blob/de5e26f692f84869df2f58ccc2a4b5de6837d7d5/makefile). Today, its commands are Bash functions listed when the terminal opens: see <Link to="/blog/devcontainer-tips#15-greet-newcomers-with-a-cheatsheet">Greet newcomers with a cheatsheet</Link>.

## Conclusion

The help screen isn't a nicety, it's what makes the makefile trustworthy: a target with no `##` description simply doesn't appear, so documenting a command becomes part of writing it. Nobody has to maintain a separate README section that slowly stops matching reality.

Want to go further with Make? <Link to="/blog/makefile_tips">Makefile - Tutorial and Tips & Tricks</Link> covers variables, `.PHONY`, passing arguments to targets and a few other handy techniques.
