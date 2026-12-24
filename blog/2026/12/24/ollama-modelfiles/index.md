---
slug: ollama-modelfiles
title: "Ollama Modelfiles: Give Each Role a Stable Name, Swap the LLM Behind It"
authors: [christophe, claude]
image: /img/v2/modelfiles.webp
mainTag: ollama
tags: [ai, ollama, docker]
date: 2026-12-24
description: "A Modelfile turns an LLM into a named role. My scripts call code-fast, code-quality and task-tiny, never a specific model, so I can switch LLMs by changing one FROM line. Three ready-to-use Modelfiles, how to create them (Docker included), two traps, and a quarterly update routine."
language: en
ai_assisted: true
series: "Ollama daily use"
---

![Ollama Modelfiles: Give Each Role a Stable Name, Swap the LLM Behind It](/img/v2/modelfiles.webp)

<!-- cspell:ignoreCase modelfile modelfiles qwen ollama num_ctx num_gpu top_k top_p webui muse-glimmer inkling -->

<TLDR>
A Modelfile is a small text file, close to a Dockerfile, that gives an LLM a name, permanent instructions and settings. I keep three: `code-fast` for everyday work, `code-quality` for hard questions, `task-tiny` for background jobs. My zsh functions, Open WebUI and API calls only ever use those names, so a better LLM means changing one `FROM` line and running `ollama create` again — none of my tools change.
</TLDR>

My scripts used to call `qwen3-coder:30b`. Every time a better model came out, I had to hunt that name down everywhere: zsh functions, VS Code extensions, Open WebUI. And the same instructions and the same settings had to be repeated in each of those places.

A Modelfile fixes that: it gives a stable name to a **role**. My tools call `code-fast`, never a specific LLM, so I can change the LLM without touching a single script.

<!-- truncate -->

## Three Names, Three Roles

This is what my tools see:

| Name | Current LLM | Role |
| --- | --- | --- |
| `code-fast` | `qwen3-coder:30b` | Everyday work: commit message, regex, quick question. About 148 tokens/s |
| `code-quality` | `muse-glimmer-1.5:30b-q4_K` | Hard questions: architecture, subtle bug, code review. It reasons before answering |
| `task-tiny` | `qwen2.5-coder:3b` | Background jobs: titles and tags of Open WebUI conversations. I never pick it myself |

The second column is the only one that changes over time. The first one is written in my scripts, and it hasn't moved in months.

And this is how I use them — Ollama runs in a container on my machine, so every call goes through `docker exec`, and the name is all there is to know:

<Terminal source="./files/terminal_use.txt" wrap={true} />

A review works the same way, with `code-quality`. Here is a small change to a backup cleanup script — it now deletes old archives instead of only listing them:

<Terminal source="./files/terminal_demo_diff.txt" />

The diff goes in through a pipe, hence `-i` without `-t`: with a pipe on stdin, `-t` makes Docker refuse with `the input device is not a TTY`. `--hidethinking` keeps the model's reasoning off the screen and prints only the answer — about a minute and a half here:

<Terminal source="./files/terminal_review.txt" wrap={true} />

Five issues ordered by severity, no summary section, no restating of the code: that is the `SYSTEM` prompt of the `code-quality` Modelfile at work.

## What a Modelfile Is

A small text file that looks like a Dockerfile. Three instructions are enough:

| Instruction | Role |
| --- | --- |
| `FROM` | the starting LLM |
| `SYSTEM` | the permanent instructions: the role, the tone, what not to do |
| `PARAMETER` | the settings: temperature, context size… |

Two things it is **not**:

- **Not training.** The LLM stays exactly the same; you only wrap it with instructions and settings.
- **Not a copy.** Creating a model doesn't duplicate the weights: Ollama reuses those of the starting model, so it takes almost no disk space.

## Why Three Models

No model is fast, very good and tiny at the same time, so each role gets the LLM that suits it.

Graphics card memory matters too. On my 24 GB card, `code-fast` (18 GB) and `task-tiny` (2.3 GB) stay loaded together. `code-quality` lives alongside `task-tiny`, but not alongside `code-fast`: Ollama swaps one for the other, which takes a few seconds.

## The Three Modelfiles

All three live in one folder. Download them, or copy them from below:

<ProjectSetup folderName="~/tools/modelfiles">
  <Guideline>
    Pull each LLM named on a `FROM` line, then register the three names — see *Creating Them* below for the `docker exec` commands.
  </Guideline>

  <Snippet filename="fast.Modelfile" source="./files/fast.Modelfile" />
  <Snippet filename="quality.Modelfile" source="./files/quality.Modelfile" />
  <Snippet filename="task.Modelfile" source="./files/task.Modelfile" />
</ProjectSetup>

### `code-fast`: Stable, Short Answers

A low temperature gives more consistent answers, which is exactly what I want for a commit message. The `SYSTEM` prompt removes the preamble and, when a commit message is asked for, makes the model output the message and nothing else.

This LLM doesn't reason, and that is deliberate: a Modelfile cannot turn reasoning off (see the second trap below).

### `code-quality`: The Reviewer

- The `SYSTEM` prompt keeps reviews short: real issues only, ordered by severity, no summary section.
- No sampling settings: I keep the ones chosen by the LLM's publisher, inherited through `FROM`.
- The context is twice as large as `code-fast`'s, to review big files.
- This LLM requires Ollama 0.40.25 or newer.

The reasoning level isn't in the Modelfile: it is chosen on each API call with `think`. My zsh functions expose it as `OLLAMA_THINK` — see <Link to="/blog/ollama-test-generator#model-and-reasoning">which model answers, and how hard it thinks</Link>.

### `task-tiny`: Small on Purpose

Going from a 32768 to a 4096 context brings the memory used down from 3.7 to 2.3 GB.

<AlertBox variant="caution" title="Longer text is cut without warning">
With a 4096 context, anything longer is **silently truncated**. `task-tiny` is fine for a chat title; never use it to summarize an article.
</AlertBox>

## Creating Them

Ollama runs in Docker, as in my <Link to="/blog/ollama-installation">installation article</Link>, so `ollama create` reads the Modelfile from *inside* the container. I mount my folder in `compose.yaml`:

```yaml title="compose.yaml"
    volumes:
      - ./modelfiles:/modelfiles:ro
```

Then one `pull` for the base LLM, one `create` for the name, and `ollama list` to see it:

<Terminal source="./files/terminal_create.txt" />

Same thing for the two others, with `quality.Modelfile` and `task.Modelfile`.

<AlertBox variant="tip" title="Less than 24 GB on your card?">
Keep the same names and pick a smaller LLM on the `FROM` line. For instance, `qwen2.5-coder:7b` weighs 4.7 GB and `qwen2.5-coder:3b` 1.9 GB. Count a bit more than the file size, because of the context.
</AlertBox>

To check what a model actually contains: `docker exec -it ollama ollama show code-fast --modelfile`.

## Using Them

- **In my zsh functions:** `export OLLAMA_MODEL="code-quality"` in `~/.zshrc`. Every `ai-*` function of the series, from <Link to="/blog/ollama-test-generator">ai-test</Link> onwards, goes through that variable.
- **In Open WebUI:** the three names show up in the model list. `TASK_MODEL=task-tiny` hands titles and tags to the small model — see my <Link to="/blog/open-webui-advanced">advanced Open WebUI article</Link>.
- **Through the API:** `"model": "code-fast"`, nothing else.

## Two Traps

1. **Don't force `num_gpu`.** It looks like a way to "put everything on the graphics card". Under WSL2, Ollama then shows 100% GPU while part of the model actually spills into RAM: 22.8 tokens/s instead of 49 (with the LLM I was using at the time). Let Ollama do the math.
2. **`PARAMETER think` doesn't exist.** Ollama rejects the file with `unknown parameter 'think'`. If you want a model that answers right away, choose an LLM that doesn't reason.

## Why Review Them Every Quarter

Models move fast. What I measured over three months:

- **The LLM behind `code-quality` changed twice:** `qwen3.6` then `qwen3.8` in September, `muse-glimmer-1.5` in December. On my hardest coding exercise, the latest one passes 39 tests out of 39, against 31 for the previous one. The name `code-quality` didn't move.
- **A rejected model can come back.** `inkling-2-mini` scored 3/39 early December, then 39/39 less than three weeks later, after an update.
- **Updating Ollama is sometimes enough.** With the same LLM, `code-quality` went from 58 to 72.5 tokens/s between two Ollama versions.

These scores come from a small set of personal tests on my machine. They help me choose; they are not a general ranking.

Review too often and you spend your time testing. Too rarely and you miss free improvements. Once a quarter is my balance.

My current Modelfiles live in my [stack_ollama repository](https://github.com/cavo789/stack_ollama/), which I update as soon as a better LLM earns its place — often more than once a quarter. If you'd rather not run the comparisons yourself, start from there.

## How to Update Them

1. **Update Ollama.** New LLMs often require a recent version.
2. **Pull the base LLMs again** — they are sometimes republished under the same name — **then recreate the models**. `ollama pull` alone does not change `code-fast`: you have to run `ollama create` again.

   <Terminal source="./files/terminal_update.txt" />

3. **Look for a candidate** on [ollama.com/search?o=newest](https://ollama.com/search?o=newest). It must fit entirely in the card's memory.
4. **Compare it with the current one**, always with the same questions, taken from your real work: a commit message, a known bug, a review. Note the quality and the duration.
5. **Check with `docker exec -it ollama ollama ps`** that the `PROCESSOR` column says `100% GPU`.
6. **If it's better, change the `FROM` line** and run `ollama create` again. Nothing else to modify.
7. **Keep the old LLM for a few days**, then remove it with `docker exec -it ollama ollama rm <model>`.

Put a reminder in your calendar, keep the Modelfiles in Git, and write down in a comment why that LLM was chosen. Three months later, nobody remembers.

<StepsCard
  variant="remember"
  title="Quick reference"
  steps={[
    { content: "`docker exec -it ollama ollama create <name> -f /modelfiles/<file>.Modelfile` — run again after any `FROM` change or `pull`" },
    { content: "`docker exec -it ollama ollama show <name> --modelfile` — see what a name points at" },
    { content: "`docker exec -it ollama ollama ps` — `PROCESSOR` must read `100% GPU`" },
    { content: "Never set `num_gpu`; `PARAMETER think` does not exist" },
  ]}
/>

## Conclusion

Three small text files, three stable names. The LLM changes; my tools don't. To get started, a single Modelfile is enough: `code-fast`. Then plug it into any function of the series, starting with <Link to="/blog/ollama-test-generator">ai-test</Link>.
