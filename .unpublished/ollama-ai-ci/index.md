---
slug: ollama-ai-ci
title: "ai-ci: Ask a Local LLM Why Your GitHub Actions Run Failed"
authors: [christophe, claude]
image: /img/v2/ollama-ai-ci.webp
mainTag: ai
tags: [github, gitlab, ai, ollama, zsh]
date: 2026-12-31
description: "A zsh function that finds the failed GitHub Actions jobs of your latest commit, reads their logs with the GitHub CLI, and asks a local Ollama model what broke and how to fix it. A GitLab version is included."
language: en
ai_assisted: true
draft: true
series: "Ollama daily use"
---

![ai-ci: Ask a Local LLM Why Your GitHub Actions Run Failed](/img/v2/ollama-ai-ci.webp)

<!-- AUTHOR-CHECK(screenshot): la bannière affiche encore « GitLab CI Triage » et le logo GitLab — la refaire pour GitHub Actions. -->

<!-- cspell:ignoreCase ai-ci ollama zshrc gitlab -->

<TLDR>
`ai-ci` finds the failed GitHub Actions jobs of your latest commit, reads their logs with the GitHub CLI, and asks a local Ollama model what broke and how to fix it. No browser, no token to create, and the logs are sent to no AI service. A variant does the same for GitLab.
</TLDR>

"Run failed", says the e-mail from GitHub. So I open the browser, find the run, find the red job, unfold the red step, and scroll through hundreds of lines to reach the two that matter. The fix itself often takes less time than finding out what to fix.

With `ai-ci`, I type one command in the terminal where I've just pushed, and I read a short explanation instead.

<!-- truncate -->

## What `ai-ci` Does for You

Here is a real failure of this blog, a check on the code files of my articles. The run is designated by its number, the one at the end of its web address:

<Terminal source="./files/terminal_ci.txt" typewriter />

The log of that job is almost 500 lines long, with 252 warnings and only two errors. The answer names the two files and the two lines.

Most of the time, you don't need the number:

| Command | What it explains |
| --- | --- |
| `ai-ci` | The failed jobs of the latest commit of the current branch |
| `ai-ci main` | The same, for another branch |
| `ai-ci 50005245526` | One precise run, even an old one |

When everything is green, it says so in one line and stops.

## Why It Works

- **It looks at a commit, not at a run.** One push often starts several workflows. The most recent one can be green and hide a red one, so `ai-ci` checks them all.
- **It sends the useful part of the log only.** A small model reads 6,000 characters better than 60,000, provided the error is in there.
- **It only reads.** Nothing is restarted or changed on GitHub.
- **The model runs on your machine.** A log can contain server names or internal paths: it goes from GitHub to your computer, and to no one else.

## Installing It

You need zsh, `curl`, `jq`, and an Ollama server you can reach: see <Link to="/blog/ollama-installation">installing Ollama</Link> if you don't have one yet. The only new tool is the GitHub CLI, `gh`:

<Prerequisite
  name="gh"
  install="sudo apt update && sudo apt install gh jq -y"
  check="gh --version"
/>

On macOS, it's `brew install gh jq`. Then log in once; `gh` keeps the access for you, so there is no token to create or to store in `~/.zshrc`:

```bash
gh auth login
```

**1. Create the files.** Every function of this series lives in its own file in `~/.zsh/fns/`. The one-liner below creates that folder and the two files, or you can download the ZIP. `_ollama.zsh` is the foundation the whole series shares: if an earlier article already gave it to you, the copy here is the same file.

<ProjectSetup folderName="~/.zsh/fns">
  <Snippet filename="_ollama.zsh" source="./files/_ollama.zsh" defaultOpen={false} />
  <Snippet filename="ai-ci.zsh" source="./files/ai-ci.zsh" defaultOpen={false} />
</ProjectSetup>

**2. Load the folder from `~/.zshrc`.** Already done if you followed an earlier article of this series. Otherwise, add these lines at the end of `~/.zshrc` — they source every `.zsh` file in the folder, so the next function you add needs no change here:

```zsh title="~/.zshrc"
for fn_file in ~/.zsh/fns/*.zsh; do
  source "$fn_file"
done
```

**3. Open a new terminal** (or run `exec zsh` in the current one), and check that the shell knows the new function:

```zsh
type ai-ci
```

`ai-ci is a shell function from …/ai-ci.zsh` means you're ready. `ai-ci not found` means step 2 is missing.

From then on, `ai-ci --help` tells you what the function does, what to do before the first use, and which settings you can change.

The function is also registered in the menu of the series: `ai` lists it, and `ai ci` runs it.

## When the Answer Is Too Vague

`ai-ci` uses `code-fast` by default, a name you <Link to="/blog/ollama-modelfiles">create yourself with a Modelfile</Link> or replace with any model from `ollama list`. For a difficult failure, ask a stronger model and let it think:

```bash
OLLAMA_MODEL=code-quality OLLAMA_THINK=high ai-ci
```

Both settings work for every function of the series; see <Link to="/blog/ollama-test-generator#model-and-reasoning">which model answers, and how hard it thinks</Link>.

The model only sees the log. It finds the message and the file at fault well; the fix it suggests is a lead to check, not a patch to apply blindly.

## Using GitLab Instead?

`ai-ci-gitlab` does the same job for the latest pipeline of a branch. Add this file next to the two others:

<Snippet filename="~/.zsh/fns/ai-ci-gitlab.zsh" source="./files/ai-ci-gitlab.zsh" defaultOpen={false} />

It works with gitlab.com and with a self-hosted GitLab: the address comes from the `origin` remote of your repository. It uses the GitLab API directly, so it needs a personal access token with the `read_api` scope, which can read but never write. Give it an expiry date:

```bash title="~/.zshrc"
export GITLAB_TOKEN="glpat-xxxxxxxxxxxxxxxxxxxx"
```

<AlertBox variant="caution" title="Behind a company VPN">
The command needs GitLab **and** Ollama at the same time. Many company VPNs cut access to your home network: if Ollama runs on another computer at home, it can't be reached while the VPN is on. With Ollama on the computer you're working on, there is no problem.
</AlertBox>

## Under the Hood (skip this if you just want to use it)

The end of a GitHub job log is not where the error is. After a failure, GitHub still runs its cleanup steps, which write enough lines to push the error out of the last 6,000 characters. The function therefore cuts the log after its last `##[error]` line, the marker GitHub writes when a step fails.

A linter adds a second difficulty: it can print its errors first, then hundreds of warnings. When the log is too long, the earlier lines that mention an error are placed before the end of the log, and the warnings are left out of that list.

If a job fails and its log is empty, it has probably expired: GitHub deletes logs after 90 days by default.

## Conclusion

The e-mail still says "Run failed", but I no longer go hunting for two lines among five hundred. I type `ai-ci`, read three sentences, and open the right file.

It's even better when the run doesn't fail at all: <Link to="/blog/act-github-actions-locally">act runs your GitHub Actions locally</Link>, before you push. And for an error that comes from your own terminal rather than from the CI, <Link to="/blog/ollama-ai-explain">ai-explain</Link> does the same job.
