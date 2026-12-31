---
slug: docker-vhdx-guard
title: "Docker Keeps Filling My Disk: Two Scheduled Tasks to Stop It"
authors: [christophe, claude]
image: /img/v2/docker-vhdx-guard.webp
series: Docker Desktop - Keep your disk under control
mainTag: windows
tags: [docker, windows, wsl]
date: 2026-12-31
description: "Two PowerShell scripts, no admin rights: a daily Docker cleanup, and a guard that stops Docker before docker_data.vhdx blocks Windows."
ai_assisted: true
updates:
  - date: 2026-12-31
    note: "Added a screenshot of the warning shown by docker-guard.ps1."
---

![Docker Keeps Filling My Disk: Two Scheduled Tasks to Stop It](/img/v2/docker-vhdx-guard.webp)

<!-- cspell:ignoreCase VHDX vhdx fstrim diskpart USERPROFILE LOCALAPPDATA -->

<TLDR>
`docker-prune.ps1` cleans Docker every day at 8:00, or later if the PC was off. `docker-guard.ps1` checks the disk every 15 minutes: it cleans when space runs low and, as a last resort, stops Docker. Both scripts install their own scheduled task, without admin rights.
</TLDR>

This morning, my `C:` drive had less than 600 MB left. The culprit, for the fifth time, was `docker_data.vhdx`, the virtual disk where Docker Desktop stores everything.

Compacting that file requires admin rights, which I don't have on my work laptop. And it is the end-of-year break: my IT colleagues can't connect to my PC for another, oh my god, *six days*.

So I got myself out of it alone, with the only option left: **Docker Desktop's *Reset to factory defaults***, which deletes every image, container and volume. I have already explained <Link to="/blog/wsl-docker-vhdx-cleanup">how to do it without losing your volumes</Link>.

There won't be a sixth time. Here are the two scheduled tasks that now keep my `.vhdx` under control, and stop Docker before it can block Windows again. No admin rights needed.

<!-- truncate -->

## What the Two Tasks Do

<!-- AUTHOR-CHECK(screenshot): screenshot of the Yes/No window of docker-guard.ps1, to place right after the table -->

| Situation | What happens | Script |
| --- | --- | --- |
| Every day at 8:00 | Old build cache and old unused images are removed | `docker-prune.ps1` |
| `.vhdx` above 80 GB, or less than 40 GB free on `C:` | Full cleanup, once a day at most, then a warning | `docker-guard.ps1` |
| Less than 15 GB free on `C:` | Docker is stopped and a question appears on screen | `docker-guard.ps1` |

Containers and volumes are never removed.

When the `.vhdx` exceeds 80 GB, `docker-guard.ps1` shows this warning:

![The Docker guard warning: docker_data.vhdx is 106.2 GB, 142.5 GB free on C:, unused images and build cache were pruned](./images/docker-guard-warning.webp)

## Why a Prune Alone Is Not Enough

- **The file does not shrink.** `docker prune` frees space *inside* the `.vhdx`. Docker reuses it, but Windows gets nothing back until the file is compacted.
- **A disk can fill up in the middle of the day**, between two cleanups. Something has to watch it.
- **Docker Desktop's *Disk usage limit* is not for WSL 2.** The [documentation](https://docs.docker.com/desktop/settings-and-maintenance/settings/) lists it for Mac, Linux and Windows with Hyper-V.
- **The build cache limit only covers the build cache.** The `defaultKeepStorage` value in *Settings → Docker Engine* is a good one to keep, but images, containers and <Link to="/blog/docker-volumes">volumes</Link> ignore it.

## Script 1: the Daily Cleanup

Save this script as `docker-prune.ps1` in your user folder, `$env:USERPROFILE` in PowerShell (run `explorer $env:USERPROFILE` to open it):

<Snippet filename="docker-prune.ps1" source="./files/docker-prune.ps1" defaultOpen={false} />

Then let it create its scheduled task:

```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\docker-prune.ps1" -Install
```

<AlertBox variant="tip" title="You don't need to be a local administrator">
Windows lets any user create scheduled tasks for their own account. Open PowerShell normally, not with *Run as administrator*. The task runs under your account, with your rights, and only while you are logged in. The same goes for the second script.
</AlertBox>

Here is what it removes:

| Item | Rule |
| --- | --- |
| Build cache | Unused for more than 7 days |
| Untagged images | All those no container uses, even recent ones |
| Other images | Created more than 7 days ago and used by no container |

<AlertBox variant="caution" title="For images, the 7 days start at creation">
The `until=168h` filter looks at the date the image was **built**, not the date you downloaded it. An `alpine` image pulled yesterday but built a month ago is removed if no container uses it, and Docker downloads it again the next time you need it.
</AlertBox>

### Test It

These commands run a real cleanup, then show the end of the log:

```powershell
Start-ScheduledTask -TaskName "Docker-Daily-Prune"
Get-Content "$env:USERPROFILE\docker-prune.log" -Tail 40
```

The script waits up to 30 minutes for Docker to be ready, so the log may take a moment to fill.

<AlertBox variant="note" title="Coming from my previous article?">
It used to propose a weekly task, `Docker-Weekly-Prune`. The daily one replaces it: `Unregister-ScheduledTask -TaskName "Docker-Weekly-Prune"`.
</AlertBox>

### What If the PC Is Off at 8:00?

By default, Windows skips a missed task. The script installs its own with `-StartWhenAvailable`, so Windows catches up: turn your PC on at 8:50 and the cleanup starts shortly after, often within about ten minutes.

It also sets `-AllowStartIfOnBatteries` and `-DontStopIfGoingOnBatteries`, because a scheduled task does not start on battery by default.

## Script 2: the Guard

Save this one as `docker-guard.ps1`, in the same folder:

<Snippet filename="docker-guard.ps1" source="./files/docker-guard.ps1" defaultOpen={false} />

And install it:

```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\docker-guard.ps1" -Install
```

The three thresholds, `MaxVhdxGB`, `LowFreeGB` and `CriticalFreeGB`, are at the top of the script. Adapt them to your disk, and set `MaxVhdxGB` above the current size of your file: otherwise you get a full cleanup and a warning every day.

<AlertBox variant="note" title="A more radical cleanup">
Unlike the daily task, the guard removes the **whole** build cache and **every** image no container uses, even recent ones.
</AlertBox>

Both scripts expect the default location, `%LOCALAPPDATA%\Docker\wsl\disk\docker_data.vhdx`. If you moved the disk image, change the `$vhdx` variable in each script, and replace `C` in `Get-PSDrive C` with the right drive letter.

### When the Guard Stops Docker

Stopping Docker frees nothing, but it keeps the file from growing until Windows is blocked. You still have enough room to react, without calling IT.

The script then asks whether you want to back up your volumes:

- **Yes**: Docker starts again and the guard pauses for 2 hours. It resumes by itself.
- **No**, or no answer within 10 minutes: Docker stays stopped.

You can also pause the guard yourself, for as long as you need:

```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\docker-guard.ps1" -Pause -PauseHours 4
```

<AlertBox variant="info" title="Docker Desktop version">
The guard relies on `docker desktop stop` and `docker desktop start`, which need Docker Desktop 4.37 or newer.
</AlertBox>

## If the File Is Already Too Big

My <Link to="/blog/wsl-docker-vhdx-cleanup">article on `docker_data.vhdx`</Link> covers both ways out: compaction if you have admin rights, which keeps your data, or a factory reset if you don't, with two shell functions to save and restore your volumes.

## Remove the Tasks

```powershell
Unregister-ScheduledTask -TaskName "Docker-Daily-Prune"
Unregister-ScheduledTask -TaskName "Docker-Guard"
```

## Conclusion

My disk filled up five times because I only acted once it was full, and the fifth time nobody could help me. Now the daily cleanup slows the growth, and the guard stops Docker while Windows still has room to work.

To see what really takes the space on your machine, start with `docker system df -v`, or browse it with <Link to="/blog/lazydocker">lazydocker</Link>.
