---
slug: markdown-lint
title: Markdown linter - solve formatting issue in md files
date: 2024-02-03
description: Automatically solve Markdown formatting issues with the markdownlint tool and Docker. Learn how to check, configure, and use the --fix flag for consistent, clean .md files.
authors: [christophe]
image: /img/v2/clean_code.webp
series: code quality
mainTag: code-quality
tags:
  - code-quality
  - makefile
  - markdown
  - vscode
language: en
updates:
  - date: 2026-12-28
    note: "This blog no longer uses a makefile: the example now links to the archived version."
review_date: 2026-07-30
---
![Markdown linter - solve formatting issue in md files](/img/v2/clean_code.webp)

<TLDR>
This article shows how to lint and auto-fix Markdown files using the `peterdavehello/markdownlint` Docker image: scanning a project, ignoring folders like `vendor` or `node_modules` via `.markdownlint_ignore`, disabling specific rules via `.markdownlint.json`, and applying automatic fixes with the `--fix` flag, wired up as a `make lint` target.
</TLDR>

You are writing Markdown `.md` files (and you're so right) and you just wish to check (and autofix) some issues like having multiple blank lines, mixing bullet types (`-` and `*` in the same document), using a `#` title followed by `###` (i.e. you forget the level `##`) and many more.

There is a tool for this: Markdown lint and, a Docker image `peterdavehello/markdownlint`.

Let's learn how to use it.

*Like every linter, it's most useful when you don't have to think about it: <Link to="/blog/git-precommit">Git - pre-commit-hooks</Link> lists a `markdownlint` hook that runs on every commit.*

<!-- truncate -->

By running `docker run --rm -v .:/md peterdavehello/markdownlint markdownlint .` you'll scan your current folder (recursively), search for any Markdown files and get the list of errors if any.

And the list can be huge if you're using dependencies like, for PHP, the `vendor` folder or `node_modules` for npm/yarn. Just ignore them.

## Ignore some files/folders

Create a file called `.markdownlint_ignore` in the root directory of your project with this content:

<Snippet filename=".markdownlint_ignore" source="./files/.markdownlint_ignore" />

This time, please run `docker run --rm -v .:/md peterdavehello/markdownlint markdownlint --ignore-path .markdownlint_ignore .`.

The list will probably be better and only contains your files.

## Ignore some errors

You can ignore some detected errors like the use of inline HTML by creating a file called `.markdownlint.json`. You can find an example on [https://github.com/DavidAnson/markdownlint/blob/main/.markdownlint.json](https://github.com/DavidAnson/markdownlint/blob/main/.markdownlint.json). See [https://github.com/DavidAnson/markdownlint/blob/main/doc/Rules.md](https://github.com/DavidAnson/markdownlint/blob/main/doc/Rules.md) for more information.

To use your configuration file, now, please run `docker run --rm -v .:/md peterdavehello/markdownlint markdownlint --config .markdownlint.json --ignore-path .markdownlint_ignore .`.

## Some errors can be fixed automagically

Some errors can be fixed automagically like multiple empty lines or by trimming extra spaces at the end of lines.

The flag here is `--fix` but, pay attention, since fixes will update files you should also provide the `--user $(id -u):$(id -g)` flag so files will be updated but will still be owned by you.

## Put all together

The final instruction becomes: `docker run --rm --user $(id -u):$(id -g) -v .:/md peterdavehello/markdownlint markdownlint --fix --config .markdownlint.json --ignore-path .markdownlint_ignore .` and that's the one I used to run every time I published this blog.

## Make it easy

You don't need to remember the entire command of course. Using a <Link to="/blog/tags/makefile">Makefile</Link> in your project, you can then create a new `target` where you put the command.

Here is [the `make lint` target](https://github.com/cavo789/blog/blob/e44dcbad2c43c95bdfa67f74e5fc09eab0f1215c/makefile#L38-L41) this blog used when this article was written. Today, a <Link to="/blog/git-precommit">pre-commit hook</Link> does the same job on every commit.
