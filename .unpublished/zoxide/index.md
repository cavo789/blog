---
slug: zoxide
title: "zoxide: A cd Command That Remembers Where You Work"
authors: [christophe, claude]
image: /img/v2/zoxide.webp
mainTag: linux
tags: [bash, fzf, linux, zsh]
date: 2026-12-28
description: "zoxide remembers the folders you visit and takes you back with a few letters: z api instead of cd ~/repositories/customers/acme/api. Try it in Docker, then install it for Zsh or Bash."
language: en
ai_assisted: true
draft: true
series: Modern CLI tools for your terminal
---

![zoxide: A cd Command That Remembers Where You Work](/img/v2/zoxide.webp)

<!-- cspell:ignoreCase zoxide globex ngin frecency -->

<TLDR>
`zoxide` adds a `z` command to your shell. It remembers the folders you visit, then takes you back to any of them with a few letters of the path, giving priority to the ones you use the most. This article shows it at work, lets you try it in a throwaway Docker container, then installs it for Zsh and Bash.
</TLDR>

I type the same paths all day long. `cd ~/repositories/customers/acme/api`, then the website of the same customer, then back to the API. <kbd>TAB</kbd> helps, but I still have to walk through every folder, one level at a time, to reach a place where I was ten minutes ago.

My terminal has seen me go there a hundred times. It could remember! With [zoxide](https://github.com/ajeetdsouza/zoxide), it does: two or three letters are enough to go back.

<!-- truncate -->

## Three Letters Instead of a Full Path

<Terminal title="user@machine: ~" source="./files/terminal_first_look.txt" typewriter />

`z api` went straight to the API folder, four levels down. `z cust web` found the only visited folder with `cust`, then `web`, in its path. And `z -` came back to the previous folder, just like `cd -`.

## Why It Works So Well

- **There is nothing to configure.** No bookmark, no alias: you visit a folder once, even with a plain `cd`, and zoxide knows it.
- **Your habits decide.** When several folders match, zoxide picks the one you visit often and recently. That's why `z api` chose the right customer.
- **You lose nothing.** `z ..`, `z /tmp` or `z ./src` behave exactly like `cd`.

## Seeing It in Action with Docker

*Just want it on your machine? [Skip straight to the install](#installing-zoxide): this chapter is only a throwaway container to try it risk-free first.*

zoxide starts with an empty memory, which makes a poor demo. This image comes with a few projects and some visits already recorded. Click on *Generate install script*, then paste the script into your terminal:

<ProjectSetup folderName="/tmp/zoxide">
  <Guideline>
    Run `docker build -t zoxide-demo .` then `docker run --rm -it zoxide-demo`.
  </Guideline>
  <Snippet filename="Dockerfile" source="./files/Dockerfile" defaultOpen={false} />
</ProjectSetup>

From that folder, build the image and enter the container:

<Terminal title="user@machine: /tmp/zoxide" source="./files/terminal_docker.txt" />

The prompt shows the current folder, so you can follow each jump:

<Terminal title="root@container: ~" source="./files/terminal_session.txt" />

### The last word matters

Run `cd` to return to your home folder, then try to reach the other customer, `globex`:

<Terminal title="root@container: ~" source="./files/terminal_last_word.txt" />

The last word you type must be in the **name of the folder itself**, not only somewhere in its path. `globex` is a parent of `api`, and nobody ever visited `globex` alone. The words before the last one are there to choose between folders with the same name, in the order of the path.

### When you don't remember the name

Type `zi`, with an *i* for *interactive*, to get the list of your folders:

<Terminal title="root@container: /tmp" source="./files/terminal_zi.txt" wrap={false} />

Type a few letters to filter the list, choose with the arrow keys and press <kbd>ENTER</kbd>. The number on the left is the score of the folder: the higher it is, the higher its priority. The list itself is displayed by <Link to="/blog/linux-fzf-introduction">fzf</Link>.

Type `exit` to leave the container.

## Installing zoxide

### 1. Install the program

With Homebrew, on macOS, Linux or WSL:

<Terminal title="user@machine: ~" source="./files/terminal_install_brew.txt" />

`fzf` is only needed by `zi`; `z` works without it.

On Debian or Ubuntu, `apt` has it too, in an older version (0.9.3 on Ubuntu 24.04). It's enough for everything shown here:

<Terminal title="user@machine: ~" source="./files/terminal_install_apt.txt" />

### 2. Enable it in your shell

Add one line at the **end** of the configuration file of your shell. For Zsh, it must come after the line that loads <Link to="/blog/zsh-install">Oh-My-ZSH</Link>:

```zsh title="~/.zshrc"
eval "$(zoxide init zsh)"
```

For Bash:

```bash title="~/.bashrc"
eval "$(zoxide init bash)"
```

Then open a new terminal.

<AlertBox variant="note" title="Already using the z plugin of Oh-My-ZSH?">
It defines a `z` command too. Remove `z` from the `plugins` line of your `~/.zshrc` to keep only one.
</AlertBox>

### 3. Let it learn

On the first day, `z api` answers `no match found`: zoxide has not seen you go there yet. Work as usual, with `cd` or `z`, and each folder you enter is recorded.

## Keeping the List Clean

A folder you don't want to see anymore? Display the list with the scores, then remove it:

<Terminal title="user@machine: ~" source="./files/terminal_remove.txt" />

If you find yourself typing `cd` by reflex, zoxide can also take its place: use `eval "$(zoxide init zsh --cmd cd)"` in your `~/.zshrc`. You then type `cd api`, and `cdi` replaces `zi`.

## zoxide or the repo Function?

In <Link to="/blog/modular-zsh-workflow">my modular ZSH workflow</Link>, I shared `repo`, a function that jumps to a project too. I see them as complementary:

| | `z` | `repo` |
| --- | --- | --- |
| Finds | Any folder you have already visited | Any Git repository, even one never opened |
| Chooses by | Your habits | The name you type |
| Best for | Going back where you work every day | Finding the project you cloned last year |

And when you're looking for a command rather than a folder, <Link to="/blog/atuin-bash-history">Atuin</Link> does the same job for your history.

## Conclusion

The hundred visits my terminal used to forget are now what makes it fast: the more I work in a folder, the fewer letters I need to go back to it. One line in `~/.zshrc`, and nothing to maintain afterwards.

Install it this morning and work as usual. By this afternoon, try `z` followed by the name of your main project: you'll already be there.
