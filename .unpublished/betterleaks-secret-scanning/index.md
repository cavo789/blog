---
slug: betterleaks-secret-scanning
title: "Betterleaks: That Token You Deleted Is Still in Your Git History"
authors: [christophe, claude]
image: /img/v2/secrets.webp
mainTag: git
tags: [git, security, docker, github, gitlab, code-quality]
date: 2026-12-28
description: "Deleting a leaked token in a new commit doesn't remove it from Git. Betterleaks, the successor of Gitleaks, finds it in your history and can tell you whether it still works."
ai_assisted: true
draft: true
---

![Betterleaks: That Token You Deleted Is Still in Your Git History](/img/v2/secrets.webp)

<TLDR>
Removing a secret in a new commit leaves it in the history, readable by anyone who can clone the repository. Betterleaks, the successor of Gitleaks, scans every commit and tells you which file, line, commit and author are involved. On request, it also asks the provider whether the secret still works. It runs from its Docker image, and the same tool can refuse a commit or fail your CI.
</TLDR>

You paste an API token into a config file to test something quickly. You commit, you push, and ten seconds later you see it. Aaaargh. No panic: you delete the line, commit "remove token", push again, and the file is clean. Problem solved?

No. The token is still one `git log -p` away. By the end of this article, you will be able to find these forgotten secrets in any repository and stop new ones from getting in.

<!-- truncate -->

## Seeing It in Action with Docker

*Already convinced? [Skip to scanning your own repository](#scan-your-own-repository) — this chapter is only a throwaway container to try it risk-free.*

This is the story above, replayed in a small demo repository. The current folder holds a single harmless file, yet Betterleaks finds the token in a commit from the past:

<Terminal source="./files/terminal_demo.txt" />

It's a GitHub personal access token, in `config.py`, line 1, in commit `468e1e2`. To reproduce this yourself, this image contains Betterleaks and that exact repository (with a fake token):

<ProjectSetup folderName="betterleaks-demo">
  <Snippet filename="Dockerfile" source="./files/Dockerfile" defaultOpen={false} />
</ProjectSetup>

From that folder, build the image, start it and run the scan:

<Terminal source="./files/terminal_demo_run.txt" />

## Why It Catches What a Quick grep Misses

- Its default rules know the shape of the credentials used by many providers, so you don't have to think of a search term.
- It reads the patch of every commit, including lines that no longer exist in your files.
- It needs no account and no AI model, and a normal scan is local: your secrets stay on your machine.

## Scan Your Own Repository

From the root of any repository:

<Terminal source="./files/terminal_scan_repo.txt" wrap={true} />

`--redact` hides the secret in the output, which is what you want if that output ends up in a log or a screenshot. The command returns `0` when the repository is clean and `1` when it finds something, and this is what lets a hook or a CI job react.

Prefer a local command? `brew install betterleaks` works too.

<AlertBox variant="danger" title="A leaked secret must be revoked">
If a real secret shows up, **revoke it first** at its provider and create a new one. Rewriting the history comes afterward, if at all: forks, clones and caches may already have the old commits.
</AlertBox>

## Does the Secret Still Work?

On an old repository, you may get twenty findings, and the first question is which ones are urgent. Add `--validate` and Betterleaks asks each provider. Here is the end of the report for the fake token of the demo:

<Terminal source="./files/terminal_validate.txt" />

GitHub refused the token, so it's dead. A `VALID` status is the one that should make you drop everything else. With `--analyze`, you also get the identity and the permissions behind a valid secret, when its provider is supported.

<AlertBox variant="caution" title="Validation sends the secret over the network">
To check a secret, Betterleaks has to use it: it's sent to its provider, from your machine. Only do this with repositories you are responsible for. The short form of `--validate` is `-v`, which many tools use for "verbose", so watch out for that reflex.
</AlertBox>

## Ignore What You Have Checked

Some findings are harmless, like a fake key in a test. For a single line, add a `betterleaks:allow` comment at the end of it. For a whole folder, put this file at the root of the repository:

<Snippet filename=".betterleaks.toml" source="./files/betterleaks.toml" defaultOpen={true} />

This file is never loaded automatically, so name it in the command:

<Terminal source="./files/terminal_scan_repo_config.txt" wrap={true} />

## Stop It Before the Commit

Finding an old leak is good; never creating one is better. This Git hook sends only what you are about to commit to Betterleaks:

<Snippet filename=".git/hooks/pre-commit" source="./files/pre-commit" defaultOpen={true} />

Make it executable with `chmod +x .git/hooks/pre-commit`. From now on, a commit containing a token is refused, and you can fix it while it's still private. If you already use <Link to="/blog/git-precommit">the `pre-commit` framework</Link>, the Betterleaks repository provides ready-made hooks for it.

Rules see the known shapes, and that's their strength and their limit. For a password that looks like ordinary text, <Link to="/blog/ollama-git-precommit">a local LLM check before each commit</Link> is a good complement: one is fast and predictable, while the other understands context.

## The Safety Net in CI

A hook lives on one machine and can be skipped, so also run the scan on the server. On GitHub Actions, `fetch-depth: 0` is the important line, since a shallow clone would hide the older commits:

<Snippet filename=".github/workflows/betterleaks.yml" source="./files/github-workflow.yml" defaultOpen={true} />

On GitLab CI, `GIT_DEPTH: "0"` plays the same role, and the image can be used directly:

<Snippet filename=".gitlab-ci.yml" source="./files/gitlab-ci.yml" defaultOpen={true} />

## Docker Images Remember Too

A `RUN rm` in a Dockerfile has the same flaw as your "remove token" commit: the file is still in the previous layer. Betterleaks reads every layer, as well as the build commands stored in the image. Replace `my-image` with the name of one of your local images:

<Terminal source="./files/terminal_container.txt" wrap={true} />

`--confidence high` leaves out the doubtful findings, such as the commented examples in the configuration files of the base image. If a secret is needed during the build, <Link to="/blog/docker-use-ssh-during-build">Docker build secrets</Link> keep it out of the layers.

## Coming from Gitleaks? (skip this if you never used it)

The author of Gitleaks <Link to="https://github.com/gitleaks/gitleaks">declares it feature complete</Link>: it will only receive security patches, and the new work happens in Betterleaks. Your current setup keeps working, so there is no emergency. When you do switch, these are the changes to plan for:

| With Gitleaks | With Betterleaks 2 |
| --- | --- |
| `gitleaks dir` | `betterleaks fs` |
| `gitleaks git --staged` | `git diff --cached` piped into `betterleaks stdin --git-diff` |
| `-v` shows the findings | Findings are always shown; `-v` **validates** them online |
| `.gitleaks.toml` is found automatically | Use `--config`; an `[allowlist]` section is refused and becomes a `prefilter` or `filter` |
| `.gitleaksignore` is found automatically | Use `--ignore-file`; the fingerprints must be generated again |
| SARIF, CSV and JUnit reports | JSON and JSONL only |

Remove `-v` from your scripts before the first run. Your `gitleaks:allow` comments, on the other hand, are still understood. The <Link to="https://github.com/betterleaks/betterleaks/blob/main/docs/v2_migration.md">official migration guide</Link> covers the rest.

## Conclusion

At the beginning of this article, deleting a line felt like the end of the problem. Now you know that Git remembers, and you can ask it in one command what it remembers about your secrets. Run the scan once on your oldest repository, because it's the one most likely to surprise you. Then add the hook, so that you never have to run that scan with a knot in your stomach again.
