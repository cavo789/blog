---
slug: act-github-actions-locally
title: "act: Run Your GitHub Actions Locally Before You Push"
authors: [christophe, claude]
image: /img/v2/github_act.webp
mainTag: github
tags: [github, docker, code-quality, tests]
date: 2026-11-30
description: "Stop pushing 'fix CI' commits. act runs your GitHub Actions workflows in local Docker containers, so a formatting or lint failure shows up in seconds, and no commit is needed."
ai_assisted: true
---

![act: Run Your GitHub Actions Locally Before You Push](/img/v2/github_act.webp)

<TLDR>
Testing a GitHub Actions workflow normally means committing, pushing and waiting, then doing it all again for every small mistake. `act` reads your `.github/workflows` files and runs the jobs in local Docker containers, so you get the answer in seconds with nothing pushed. This article uses a Prettier and ESLint workflow in a disposable container, then applies it to your own repository.
</TLDR>

`fix CI`. `fix CI again`. `really fix CI`. `please`. We've all left this kind of history in a branch, each commit followed by a few minutes of watching a spinner, only to learn that a single word in a YAML file was wrong.

By the end of this article, you will run your workflow on your own machine, and you will only push it once it's green.

<!-- truncate -->

## Seeing It in Action with Docker

*Already know act? [Skip to using it on your own repository](#use-it-on-your-own-repository) — this chapter is only a throwaway container to try it risk-free.*

A small project with a real workflow: one job checks the formatting with Prettier, another one runs ESLint. No push and no GitHub account here, just one command:

<Terminal source="./files/terminal_act.txt" />

That's the same message you'd have read in the GitHub interface, minus the commit, the push and the wait. To try it, this image contains `act` and that project. Create it in `/tmp/act`:

<ProjectSetup folderName="/tmp/act">
  <Snippet filename="Dockerfile" source="./files/Dockerfile" defaultOpen={false} />
  <Guideline>
    Now, please run 'docker build -t act-demo .' to build the Docker image then 'docker run --rm -it -v /var/run/docker.sock:/var/run/docker.sock act-demo' to open a shell in the ephemeral container.
  </Guideline>
</ProjectSetup>

<AlertBox variant="warning" title="The Docker socket gives full control">
Mounting `/var/run/docker.sock` gives this container control over your Docker daemon, and therefore over your machine. `act` itself needs that access wherever it runs. Only run workflows that you trust: a local `run:` step is real code, and it runs on your machine.
</AlertBox>

See what's available, then run one job, and finally the whole workflow:

<Terminal source="./files/terminal_demo_list.txt" />

Now fix the code, as you would in your editor, and run it again:

<Terminal source="./files/terminal_demo_fix.txt" />

Two green jobs, and you still haven't committed anything: `act` copies your working folder as it is.

## Why It Feels Like the Real CI

- `act` reads your workflow file itself, so there's nothing to translate: jobs, steps, `uses:` and `needs:` keep their meaning.
- Each job runs in its own container, which is why your local tools and your `PATH` can't hide a missing dependency.
- It's a simulation of the runner, not the runner: the image you choose decides which tools exist, and some GitHub-specific features behave differently or are missing.

If you've read my article on <Link to="/blog/dagger-python">Dagger</Link>, the goal will sound familiar, but the mechanism is different. Dagger has you rewrite the steps as portable code, whereas `act` replays your existing GitHub syntax, unchanged. There's nothing to migrate.

## Use It on Your Own Repository

### Give act a permanent home

`/tmp/act` was only for the demo: it vanishes at the next reboot, and its image carries a demo project you don't need. For your own projects, keep a Dockerfile with `act` alone in `~/tools/act`, so the image can be rebuilt any time (new machine, `docker image prune`, a new `act` version):

<ProjectSetup folderName="~/tools/act">
  <Snippet filename="Dockerfile" source="./files/tools/Dockerfile" defaultOpen={false} />
</ProjectSetup>

Build it under its final name, `act-cli`:

<Terminal source="./files/terminal_build_cli.txt" wrap={true} />

Then, from the root of any project, where `.github/` lives:

<Terminal source="./files/terminal_cli_list.txt" wrap={true} />

That's this blog's repository: four workflow files, seven jobs, read in a second without pushing anything.

Everything after `act-cli` is passed to `act`: `-l` lists the jobs, `-j lint` runs one of them. `--network host` lets the jobs reach the cache and artifact servers that `act` opens in its own container.

### Optional: make it an `act` command

*Happy with the `docker run` line above? Skip to [the options](#the-options-you-need).*

That command is long. One shell function turns it into a plain `act`, available in every folder. It gets its own file in a folder your shell loads at startup, the same organisation as in <Link to="/blog/modular-zsh-workflow">my modular ZSH workflow</Link>: your rc file stays short, and removing the tool is deleting one file.

<Snippet filename="act.sh" source="./files/act.sh" defaultOpen={true} />

The code is the same for zsh and bash; only the folder and the loader differ.

<Tabs groupId="shell">
<TabItem value="zsh" label="zsh" default>

**1. Create the file** in `~/.zsh/fns/`:

<ProjectSetup folderName="~/.zsh/fns">
  <Snippet filename="act.zsh" source="./files/act.sh" defaultOpen={false} />
</ProjectSetup>

**2. Load the folder from `~/.zshrc`.** Already done if you followed one of my <Link to="/series/ollama-daily-use">"Ollama daily use"</Link> articles. Otherwise, add at the end of `~/.zshrc`:

```zsh title="~/.zshrc"
for fn_file in ~/.zsh/fns/*.zsh; do
  source "$fn_file"
done
```

**3. Open a new terminal** (or run `exec zsh`).

</TabItem>
<TabItem value="bash" label="bash">

**1. Create the file** in `~/.bash/fns/`:

<ProjectSetup folderName="~/.bash/fns">
  <Snippet filename="act.sh" source="./files/act.sh" defaultOpen={false} />
</ProjectSetup>

**2. Load the folder from `~/.bashrc`.** Add at the end of `~/.bashrc` (the `-r` test keeps an empty folder from printing an error):

```bash title="~/.bashrc"
for fn_file in ~/.bash/fns/*.sh; do
  [[ -r "$fn_file" ]] && source "$fn_file"
done
```

**3. Open a new terminal** (or run `exec bash`).

</TabItem>
</Tabs>

Check that the shell knows the function: `type act` must answer `act is a shell function`. The function mounts the **current folder** as `/workspace`, so run it from the root of your project.

If the image is missing, the function doesn't fail with a cryptic Docker error, it tells you how to rebuild it:

```text
Error: the Docker image "act-cli" does not exist on this machine.

How to continue:
  1. docker build -t act-cli "${HOME}/tools/act"
  2. Run your act command again.
```

And if `~/tools/act/Dockerfile` is gone too, the message points back to this article to get it again.

<AlertBox variant="caution" title="It shadows a native act">
The function is called `act`, so it takes precedence over an `act` binary installed locally, with Homebrew or `gh extension install nektos/gh-act` for instance. If you install it natively one day, remove the function or rename it.
</AlertBox>

### The options you need

The rest of this chapter writes `act …`. Without the function, put the `docker run … act-cli` line in its place.

| You want to | Command |
| --- | --- |
| Run one job | `act -j lint` |
| Simulate a pull request | `act pull_request` |
| See the plan, with no execution | `act -n` |
| Provide secrets from a file | `act --secret-file .secrets` |
| Choose the runner image | `act -P ubuntu-latest=<image>` |
| Pass artifacts between jobs (`upload-artifact`, `download-artifact`) | `act --artifact-server-path /tmp/artifacts` |

`actions/cache` works as is: `act` runs its own cache server. `upload-artifact` and `download-artifact` fail unless you start the artifact server with `--artifact-server-path`.

### Example: this blog's quality checks

This blog's repository, [cavo789/blog](https://github.com/cavo789/blog), has a real `quality.yml`, the source of four of the jobs listed above. `-W` limits `act` to that file:

<Terminal source="./files/terminal_quality_list.txt" wrap={true} />

Run the `lint` job with the default runner image, `act -j lint`, and it fails on a step that passes on GitHub:

<Terminal source="./files/terminal_quality_fail.txt" wrap={true} />

The script calls `git`, and `node:24-bookworm-slim` doesn't ship it, while GitHub's runner does. That's the **runner image** at work: the slim image only fits workflows that need Node alone. `catthehacker/ubuntu:act-latest`, a popular image made for `act`, has `git` but no `yarn`, so `setup-node` fails one step later. The non-slim `node:24-bookworm` has both:

<Terminal source="./files/terminal_quality_ok.txt" wrap={true} />

When a job fails locally and passes on GitHub, look at the runner image first.

Typing `-P` at every run gets old fast. `act` reads a `.actrc` file at the root of the project, one option per line, and the project's file wins over the default one baked into the image. This blog's repository has this one, committed with the workflows:

```text title=".actrc"
-P ubuntu-latest=node:24-bookworm
```

From now on, a plain `act -j lint` uses the right image, for you and for anyone who clones the project.

And a plain `act`, with no option, plays the `push` event: every job of every workflow triggered by a push starts at once, each in its own container:

<Terminal source="./files/terminal_act_all.txt" wrap={true} />

Five jobs, and one of them is the **deploy**, the <Link to="/blog/github-action">workflow that publishes this blog</Link>. Here it can't reach the server, because GitHub's secrets aren't on this PC and its SSH variables are empty, but that's luck, not a safeguard. Name the job (`-j lint`) or the workflow (`-W .github/workflows/quality.yml`) while you work, and protect the deployment itself, as shown below.

### Example: a deploy workflow

`act` doesn't simulate the steps: it runs them. A deploy workflow run with `act` deploys, exactly as it would on GitHub. Here is a project with a single deploy job:

<Terminal source="./files/terminal_deploy_list.txt" wrap={true} />

Its job reads secrets, such as an SSH key and a host name, that were created in GitHub's web interface.

<AlertBox variant="warning" title="GitHub's secrets stay on GitHub">
The values entered under *Settings → Secrets and variables → Actions* can't be read back, neither in the interface nor through the API. `act` has no access to them: without a `.secrets` file, every `secrets.X` is an empty string, and the job fails at its first connection. To run it locally, you have to supply each value yourself, in a `.secrets` file (`NAME=value`, one per line, the same names as on GitHub), added to your `.gitignore`.
</AlertBox>

First, look at the plan without executing anything:

<Terminal source="./files/terminal_deploy_plan.txt" wrap={true} />

Then fire the same event as a `git push` would:

<Terminal source="./files/terminal_deploy_run.txt" wrap={true} />

`act workflow_dispatch` triggers it as the **Run workflow** button would, and `act -j deploy` runs the job whatever the event.

<AlertBox variant="danger" title="This is a real deployment">
With real credentials in `.secrets`, the job connects to your server and deploys **your working folder as it is**, uncommitted changes included. GitHub would have deployed the pushed commit. Commit first, or keep `-n` until you're sure.
</AlertBox>

If you never want to deploy from your PC, say so in the workflow itself, rather than relying on the right `.secrets` file being there or not. `act` sets the `ACT` variable in every job, and GitHub doesn't, so this step is skipped locally and runs on GitHub:

```yaml title=".github/workflows/deploy.yml"
      - name: Deploy
        if: ${{ !env.ACT }}
        run: ./deploy.sh
```

Every step before it still runs (build, tests, packaging), so you still check everything up to the deployment itself. The same condition fits a Slack notification or a publication to a registry.

If a step needs `secrets.GITHUB_TOKEN`, which GitHub creates on its own, provide it yourself: `-s GITHUB_TOKEN="$(gh auth token)"`.

## A Workflow You Can Reuse

The example above is deliberately small, but the pattern scales. Stylelint, shellcheck, or the <Link to="/blog/python-qa">Python quality tools</Link> are simply more jobs in the same file, and each can be run alone with `act -j`. This is especially comfortable while you are writing a new workflow: change a line, run the job, read the result, without a single noise commit in your branch.

It complements a <Link to="/blog/git-precommit">pre-commit hook</Link> rather than replacing it. The hook checks the commit quickly, and `act` tells you if the pipeline itself is right.

## Conclusion

At the beginning of this article, testing a workflow meant four commits and a lot of waiting. With `act`, the feedback now arrives in seconds, and your history only contains the commit that matters. GitHub's run remains the final judge, since a local simulation can't reproduce everything, but it will mostly confirm what you already know. The next time you touch a file in `.github/workflows`, run `act` first; your branch history will thank you.
