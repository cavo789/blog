---
slug: navi
title: "navi — Your Command-Line Memory, Searchable with fzf"
description: "navi is an interactive cheatsheet tool. Browse community cheatsheets or write your own .cheat files, filter with fzf, and paste the exact command into your terminal — variables filled in interactively."
authors: [christophe, claude]
image: /img/v2/navi.webp
mainTag: linux
tags: [bash, fzf, linux, zsh]
date: 2026-12-28
ai_assisted: true
updates:
  - date: 2026-12-28
    note: "Added a note: navi is in maintenance mode, and its author now works on ezlo."
---

![navi — Your Command-Line Memory, Searchable with fzf](/img/v2/navi.webp)

<TLDR>
`navi` is an interactive cheatsheet tool that uses fzf to search and execute commands. You write `.cheat` files with descriptions and variable placeholders — navi presents them in a fuzzy-searchable list, asks for variable values interactively, then runs the final command. Think of it as a searchable, executable bookmark system for your most-used commands.
</TLDR>

We all have that Notepad file. You finally find the exact command you were looking for, you know you will need it again one day, so you paste it somewhere safe: a `snippets.txt`, a sticky note, an email to yourself. Six months later, you need it again... and you no longer know which file it is in.

Stop scattering your snippets everywhere. With [`navi`](https://github.com/denisidoro/navi), you save them in a `.cheat` file instead: a plain text file, just like your Notepad one, with a short description above each command.

<!-- truncate -->

Here is what a snippet looks like in a `.cheat` file:

```plaintext
# Inspect environment variables of a container
docker inspect <container> --format '{{range .Config.Env}}{{println .}}{{end}}'
```

Nobody remembers that syntax, and now you don't have to. Type `navi`, then search for "environment":

<Terminal title="user@machine: ~" source="./files/terminal_first_look.txt" />

Press `Enter`: navi asks which container you want, then runs the command.

## Seeing It in Action with Docker

*Already know navi, or just want it on your machine? [Skip straight to the install](#install): this chapter is only a throwaway container to try it risk-free first.*

Before installing anything, try navi in a throwaway container. It comes with two small text files and a cheatsheet of four commands to use on them, so you can run everything safely.

### 1. Create the project

Click on *Generate install script*, then copy and paste the script into your terminal. It creates both files in `/tmp/navi`:

<ProjectSetup folderName="/tmp/navi">
  <Guideline>
    Run `docker build -t navi-demo .` then `docker run --rm -it navi-demo`.
  </Guideline>
  <Snippet filename="Dockerfile" source="./files/Dockerfile" defaultOpen={false} />
  <Snippet filename="demo.cheat" source="./files/demo.cheat" defaultOpen={false} />
</ProjectSetup>

### 2. Build the image and start navi

From that folder, build the image, enter the container, then type `navi`:

<Terminal title="user@machine: /tmp/navi" source="./files/terminal_docker.txt" />

### 3. Read the screen

navi opens a list. **Each line is a command you can run**:

<Terminal title="navi" source="./files/terminal_navi_list.txt" />

From left to right: the tags, what the command does, and the command itself. The `>` on the left marks the selected line, and the `>` at the bottom is the search field. A word between angle brackets, such as `<file>`, is a value navi will ask you for.

### 4. Run your first command

Let's display the first lines of a file, without typing the command:

1. Type `first`: the list shrinks to the matching commands, with *Show the first lines of a file* selected.
2. Press `Enter`. The command needs a `<file>`, so navi lists the files of the folder.
3. Select `fruits.txt` with the arrow keys and press `Enter`.

navi closes and runs `head -n 3 fruits.txt` for you:

<Terminal title="root@container: ~/demo" source="./files/terminal_navi_result.txt" />

That's the whole idea: you searched for *what you wanted to do*, and never had to remember `head` or its `-n` flag.

Start `navi` again and try *Search for a word in a file*. It asks for two values: type `an` for the word and press `Enter`, then pick `fruits.txt`. The answer is `2:banana`.

Prefer to review a command before it runs? The [ZSH integration](#zsh-integration-with-ctrlg) below puts it on your prompt instead.

### 5. Go from 4 to 600 commands

Four commands is a small list. Still in the container, download the cheatsheets shared by the author of navi:

<Terminal title="root@container: ~/demo" source="./files/terminal_demo_repo_add.txt" />

navi asks *Do you want to import all files from this repo?* Keep `Yes` and press `Enter`. The list opens again, this time with about 600 commands for `docker`, `git`, `apt`, `systemctl` and many others. Type `docker` or `git` to see only the matching ones.

You can browse the Docker commands here but not run them: Docker isn't installed in this container.

Press `Esc` to leave navi without running anything. Your terminal then shows the cheatsheets that were just imported, one `.cheat` file per topic:

![The output of navi repo add: the repository is cloned, then the imported .cheat files are listed, such as crontab, systemctl, kubernetes, docker and apt](./images/navi_repo_add.webp)

### 6. Keep only the cheatsheets you need

You will never use all 600 commands: the macOS ones are of no use on Linux, for example. The simplest way is to choose during the import. Run `navi repo add denisidoro/cheats`, but answer `No` this time. navi then lists the files:

1. Type a few letters to filter the list, such as `docker`.
2. Press `Tab` to select the file. Repeat for each one you want.
3. Press `Enter` to import only your selection.

Already imported everything? Each topic is a plain text file, so delete the ones you don't want:

<Terminal title="user@machine: ~" source="./files/terminal_remove_cheats.txt" />

The file name doesn't always match what you see in navi. The first column of the list comes from the line starting with `%` in the file, so search for that text to find which file to delete:

<Terminal title="user@machine: ~" source="./files/terminal_find_cheat.txt" />

You can't break anything: to get a file back, run `navi repo add` again.

Type `exit` to leave the container.

## Install

<AlertBox variant="note" title="navi is in maintenance mode">
navi is stable: it still gets bug fixes, but no new features are planned. Its author now works on [ezlo](https://github.com/denisidoro/ezlo), a more ambitious tool for ZSH, still in its early `0.x` versions. For a simple searchable cheatsheet, navi still does the job.
</AlertBox>

navi needs [`fzf`](https://github.com/junegunn/fzf) to display its list, and stops with an error without it.

**With Homebrew (macOS / Linux)**, which installs `fzf` too:

<Terminal title="user@machine: ~" source="./files/terminal_install_brew.txt" />

With the two other methods, install `fzf` first. On Debian, Ubuntu or WSL:

<Terminal title="user@machine: ~" source="./files/terminal_install_fzf.txt" />

**As a static binary (Linux x86_64):**

<Terminal title="user@machine: ~" wrap={true} source="./files/terminal_install_binary.txt" />

**With cargo (Rust toolchain required):**

<Terminal title="user@machine: ~" source="./files/terminal_install_cargo.txt" />

Check that navi is installed:

<Terminal title="user@machine: ~" source="./files/terminal_version.txt" />

## Download community cheatsheets

Once navi is installed on your own machine, run the same command there. The classics are ready to use, without writing a single line:

<Terminal source="./files/terminal_repo_add.txt" />

To choose from a list of other repositories, run this instead:

<Terminal source="./files/terminal_repo_browse.txt" />

If you start `navi` without any cheatsheet, it shows its own short menu, where *Download default cheatsheets* runs the same `navi repo add` command for you.

<AlertBox variant="note" title="git is required">
navi uses `git` to download the repositories, so it must be installed on your machine.
</AlertBox>

## The .cheat file format

Cheatsheets are plain text files with a simple structure:

```plaintext
% tags, separated, by, commas

# Description of the command
the actual command with <variable_placeholders>

$ variable_name: command that produces the list of valid values
```

Four elements:

1. `%` line: comma-separated tags that group commands in the search results
2. `#` line: human-readable description (this is what you search by)
3. Command line: the actual command, with `<angle_bracket>` placeholders for variables
4. `$` line (optional): for each placeholder, a shell command that produces the list of values to pick from

## Writing your own cheatsheet

The community gives you the classics. Your own `.cheat` file is for the rest: the snippets from your Notepad file, the ones that took you a while to find.

Your cheatsheets go in `~/.local/share/navi/cheats/`. Here is one with three Docker snippets:

<ProjectSetup folderName="~/.local/share/navi/cheats">
  <Snippet filename="docker.cheat" source="./files/docker.cheat" defaultOpen={true} />
</ProjectSetup>

Run `navi` and type `my snippets`: your three commands are there, next to the community ones.

A few things to note:

- The `$ container:` line runs `docker ps` and shows the output as a picker when `<container>` is needed. You select one running container from the live list.
- One `$ container:` line is enough for every command of the file that uses `<container>`.
- A command without a variable, like the list of images, runs directly with no prompts.

## ZSH integration with CTRL+G

The most useful setup: bind navi to a keyboard shortcut so it's accessible from any shell context.

**1. Create the file.** The widget lives in its own file, so your `~/.zshrc` stays clean (see <Link to="/blog/modular-zsh-workflow">my modular ZSH workflow</Link>):

<ProjectSetup folderName="~/.zsh/fns">
  <Snippet filename="navi.zsh" source="./files/navi.zsh" defaultOpen={true} />
</ProjectSetup>

**2. Load the folder from `~/.zshrc`.** Already done if you followed one of my <Link to="/series/ollama-daily-use">"Ollama daily use"</Link> articles. Otherwise, add these lines at the end of `~/.zshrc`, once and for all:

```zsh title="~/.zshrc"
for fn_file in ~/.zsh/fns/*.zsh; do
  source "$fn_file"
done
```

**3. Open a new terminal** (or run `exec zsh`).

Now press `CTRL+G` from any command prompt. The fzf picker opens, you filter and select, and the command appears in-place on your current line — with your cursor at the end, ready to run or edit.

What you have already typed becomes the search. Type `docker`, press `CTRL+G`, and the list only shows the matching commands. The one you select replaces your text; press `Esc` instead and your text stays as it was.

<AlertBox variant="tip" title="navi --print vs direct execution">
`navi --print` outputs the filled command to stdout instead of running it. The widget above uses `--print` and places the result on the prompt line, giving you one last chance to review before pressing Enter. Without `--print`, navi executes immediately.
</AlertBox>

## Optional tip: show the command navi runs

navi works without any configuration, so you can skip this section. By default, it displays only the result, not the command it ran. To see both, create `~/.config/navi/config.yaml`:

<ProjectSetup folderName="~/.config/navi">
  <Snippet filename="config.yaml" source="./files/config.yaml" defaultOpen={true} />
</ProjectSetup>

If you already have this file, add these lines to it by hand: the install script would overwrite it.

Run `navi` again: the command now appears just above its output.

<Terminal title="user@machine: ~" source="./files/terminal_verbose.txt" />

When a command has a variable, you also see the one that produced the list of values, such as `docker ps --format "{{.Names}}"` for `<container>`.

This file can also change the colors, the column widths or the folders where navi looks for your cheatsheets: see the [configuration guide](https://github.com/denisidoro/navi/blob/master/docs/configuration/README.md).

## Organizing cheatsheets

All `.cheat` files in `~/.local/share/navi/cheats/` are loaded automatically. You can create subdirectories:

```plaintext
~/.local/share/navi/cheats/
  docker.cheat
  git.cheat
  ssh.cheat
  work/
    gitlab-ci.cheat
    internal-tools.cheat
```

Repositories added with `navi repo add` get their own subdirectory there, next to your files.

## navi vs aliases

Both solve the "I forget commands" problem. The difference:

| | Aliases | navi |
| -- | --------- | ------ |
| Handles variables | No (or manual) | Yes, with fzf pickers |
| Searchable | No | Yes, full-text |
| Needs a description | No | Yes (the `#` line) |
| Survives across machines | If you sync dotfiles | `.cheat` files in a repo |
| Discoverable | Only if you remember the alias | Always |

Aliases win for very short, fixed commands (`alias ll='ls -la'`). Navi wins for anything with parameters, or anything you run rarely enough to forget.

## Where to go from here

The <Link to="/blog/linux-fzf-introduction">fzf introduction</Link> covers the fundamentals of fuzzy finding that power navi's search. For terminal-based code search where you already know what you're looking for, <Link to="/blog/fzf-ripgrep">FZF + ripgrep</Link> is the complementary tool — find code by content, not by command name.

Your <Link to="/blog/zsh-docker-functions">ZSH Docker functions</Link> (`dex`, `dstop`, `dlogs`) already automate some of what navi's Docker cheatsheets cover. The two approaches complement each other: ZSH functions for your most-used one-liners, navi for the commands you run every few weeks and can never quite remember.

## Conclusion

`navi` is the missing link between knowing a command exists and actually being able to use it. The `.cheat` format is simple enough to write in two minutes, the fzf integration makes searching fast, and the variable system makes it genuinely useful — not just a static text file you have to look up and adapt yourself.

Open your Notepad file, move your first snippet to a `.cheat` file today, bind `CTRL+G`, and see how long it takes before you wonder how you worked without it.
