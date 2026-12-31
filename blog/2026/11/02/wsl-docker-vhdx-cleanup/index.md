---
slug: wsl-docker-vhdx-cleanup
title: "Docker Build Cache Ate 180 GB — Here's How to Get Them Back"
description: "Docker's build cache accumulates silently inside WSL2's VHDX virtual disk — and Windows never reclaims that space on its own. Here is the full fix: three common steps, then one compaction method that depends on whether you have local admin rights."
authors: [christophe, claude]
image: /img/v2/docker-shrink-vhdx.webp
series: Docker Desktop - Keep your disk under control
mainTag: wsl
tags: [docker, windows, wsl]
date: 2026-11-02
ai_assisted: true
updates:
  - date: 2026-12-26
    note: "sparseVhd is ignored by WSL 2.6 to 3.0.1 and experimental since 3.0.2: the reset and prevention sections now say so. Fixed the name of the 267011 task result."
  - date: 2026-12-31
    note: "Added the docker-backup and docker-restore shell functions, which save and restore every volume around a factory reset. The Windows scheduled task moved to its own article. The article no longer suggests sparseVhd and explains why to leave it off. Step 1 now also covers stopped containers, unused images and anonymous volumes. The VHDX path can be filled in once for the whole article."
---

![Docker Build Cache Ate 180 GB — Here's How to Get Them Back](/img/v2/docker-shrink-vhdx.webp)

<!-- cspell:ignoreCase VHDX vhdx diskpart sparseVhd wslconfig fsutil compacted reclaimable nsenter fstrim wslexec Lxss BasePath CanonicalGroupLimited -->

<TLDR>
Docker's build cache accumulates inside WSL2's `.vhdx` virtual disk — and that disk only grows, never shrinks on its own. The fix is three steps anyone can run (prune, trim, shutdown), then one compaction step whose method depends on local admin rights. Without admin, Docker Desktop's *Reset to factory defaults* creates a fresh `.vhdx` — no IT ticket needed. With admin, `diskpart` or `Optimize-VHD` compact the existing file in place. Two shell functions, `docker-backup` and `docker-restore`, save and restore your volumes around that reset. Either way, a regular prune slows the file's growth. Leave `sparseVhd` off: sparse disks have been reported corrupted, notably when the Windows drive fills up.
</TLDR>

Windows is at 2 GB free. Nothing on Windows itself explains it — no large downloads, no recent installs. The culprit is a file that doesn't appear in Explorer's disk usage: `docker_data.vhdx`, the virtual disk where Docker Desktop stores everything it builds.

`docker system df` reveals the real situation:

<Terminal source="./files/df_before.txt" />

2,842 build cache entries, 180 GB, accumulated silently across months of normal Docker use.

<!-- truncate -->

Before doing anything, confirm how large the `.vhdx` file actually is on disk. Open PowerShell and run:

```powershell
Get-ChildItem "$env:LOCALAPPDATA\Docker\wsl\disk\" -Filter "*.vhdx" |
    Select-Object Name, FullName, @{n='SizeGB';e={[math]::Round($_.Length/1GB,2)}}
```

<Terminal source="./files/vhdx_list.txt" />

The `FullName` column gives the exact path of your file. Paste it here, and every command of this article that needs it is adapted for you:

<Vars
  vhdxPath={"C:\\Users\\your-name\\AppData\\Local\\Docker\\wsl\\disk\\docker_data.vhdx"}
  labels={{ vhdxPath: "Full VHDX path" }}
/>

`SizeGB` is the number to watch — 288 GB here, against an actual Docker content of roughly 90–110 GB.

If the `disk\` folder is empty, open Docker Desktop → the gear icon → **Resources → Advanced**: the *Disk image location* field shows the parent folder; the VHDX sits one level deeper, in the `disk` subfolder.

![Docker Desktop Resources → Advanced — the Disk image location field shows the parent folder of docker_data.vhdx](./images/docker_resources.webp)

## After the Fix

Once the cache is pruned and the VHDX compacted, the Build Cache row of `docker system df` is empty:

<Terminal source="./files/df_after.txt" />

And `docker_data.vhdx`, which was 288 GB in Windows Explorer, is down to its actual content. Explorer reflects the change immediately after the compaction.

## Why Pruning Alone Is Not Enough

Four facts explain the gap between "Docker freed 180 GB" and "Windows still shows 2 GB free":

- **WSL2 stores all Docker data in a single `.vhdx` file.** Images, containers, volumes, build cache — everything lives inside `docker_data.vhdx`. Docker doesn't write to `C:\` directly.
- **The VHDX only grows.** When Docker adds data, the file gets larger. When Docker deletes data, the blocks are marked free *inside* the virtual filesystem, but the `.vhdx` file stays the same physical size.
- **`docker builder prune` frees blocks; it does not compact the disk.** After the prune, 180 GB are available inside the virtual filesystem. Windows still sees the same 288 GB file.
- **`fstrim` is the bridge.** After a prune, the blocks freed inside ext4 are not zeroed — they are just marked unallocated in the filesystem. The `.vhdx` layer has no way to know those blocks are empty until `fstrim` explicitly signals it. Without `fstrim`, the compact step finds nothing to remove and the file does not shrink.

## Step 1 — Clean Up Docker

The build cache is the main offender here, but not the only one: in the `docker system df` output above, 61.71 GB of images are reclaimable too. Everything you remove now is space the compaction can give back to Windows, so clean up in this order:

```bash
docker container prune -f   # stopped containers
docker image prune -a -f    # images no container uses
docker volume prune -f      # anonymous volumes no container uses
docker builder prune -a -f  # the whole build cache
```

Containers come first because a stopped container still holds its image and its volumes: as long as it exists, the next two commands skip them. The `-f` flag skips the confirmation prompt; leave it out to be asked before each deletion.

On the machine of this article, the last command alone freed 180 GB:

<Terminal source="./files/builder_prune.txt" />

Here is what each command costs you:

| Removed | How you get it back |
| --- | --- |
| Stopped containers | `docker compose up` recreates them, but files written inside the container, outside a volume, are lost |
| Unused images | Pulled or built again the next time you need them; an image made with `docker commit` is lost |
| Anonymous volumes | You don't: their content is lost |
| Build cache | Rebuilt by the next, slower, build |

<AlertBox variant="warning" title="Start the containers you want to keep">
A project you stopped yesterday counts as unused. Start it before the cleanup, and its containers, images and volumes are all left alone. Run `docker ps -a` to see what is stopped.
</AlertBox>

<Link to="/blog/docker-volumes">Named volumes</Link>, where databases usually live, are **not** touched: since Docker 23, `docker volume prune` only removes anonymous ones. List the named volumes no container uses with `docker volume ls -f dangling=true`, and delete those you recognize one by one with `docker volume rm <volume-name>`. Avoid `docker volume prune -a`, which deletes them all.

Run `docker system df` again before moving on: the Build Cache row must read `0B`, and the *RECLAIMABLE* column should be close to zero for the images and containers.

## Step 2 — Tell the VHDX Which Blocks Are Free (fstrim)

Docker knows the blocks are free. The `.vhdx` does not. `fstrim` punches holes in the virtual disk, signalling which blocks are now empty so the compact step can physically remove them:

```powershell
docker run --rm --privileged --pid=host alpine nsenter -t 1 -m -- fstrim -av
```

Run this in PowerShell or Windows Terminal — **not inside WSL**. It starts a container, enters the Docker Desktop VM's root namespace, and runs `fstrim` on all mounted filesystems.

<Terminal source="./files/fstrim.txt" />

<AlertBox variant="tip" title="The trimmed numbers can exceed your disk size — that is normal">
A VHDX has a *virtual* size (what the VM sees, often 1 TB or more) and a *physical* size (the actual file on Windows, here 288 GB). `fstrim -av` scans the entire virtual space and reports discards against that logical volume. The actual space returned to Windows is revealed only after the compact step.
</AlertBox>

## Step 3 — Shut Down Docker and WSL

Save any open work in VSCode, then quit Docker Desktop from the systray (right-click → *Quit Docker Desktop*).

Wait until the Docker Desktop process is completely gone:

```powershell
Get-Process "Docker Desktop" -ErrorAction SilentlyContinue
```

Run this until it returns nothing — empty output means the process has exited. Then check WSL:

```powershell
wsl --list --running
```

If the list is not empty:

```powershell
wsl --shutdown
```

The expected output of `wsl --list --running` afterwards is `There are no running distributions.`

<AlertBox variant="danger" title="Shut down Docker Desktop before wsl --shutdown">
Docker Desktop manages several WSL distributions internally. Calling `wsl --shutdown` while Docker Desktop is still stopping leaves the WSL service in a broken state. The only fix is a full Windows reboot. Always quit Docker Desktop first and wait for `Get-Process "Docker Desktop"` to return nothing.
</AlertBox>

## Compact the VHDX — Choose Your Path

Steps 1–3 are the same for everyone. The compaction step depends on your rights on the machine.

<QuickJump
  title="Your situation"
  links={[
    { label: "I have local admin rights", to: "#compact-admin" },
    { label: "I don't have local admin rights", to: "#compact-non-admin" },
  ]}
/>

I hit this problem on my work laptop where I don't have local admin rights. My IT colleague took remote control and ran the `diskpart` sequence under the admin path. Once he disconnected, I followed the non-admin path to set up the safeguards — so it doesn't repeat.

### I Have Local Admin Rights {#compact-admin}

<AlertBox variant="danger" title="Docker Desktop and WSL must be fully stopped">
Compacting an open VHDX file corrupts it. Verify that `wsl --list --running` returns `There are no running distributions.` and that Docker Desktop is not visible in the systray before running anything below.
</AlertBox>

First check whether the Hyper-V PowerShell module is available on your machine:

```powershell
Get-Module -ListAvailable Hyper-V
```

#### Option A — Optimize-VHD (no diskpart needed)

If the command returned a module entry:

<Terminal>
Optimize-VHD -Path "%%vhdxPath=C:\Users\your-name\AppData\Local\Docker\wsl\disk\docker_data.vhdx%%" -Mode Full
</Terminal>

On some corporate machines `Optimize-VHD` still requires the Hyper-V Administrators group even when the module is present. If it errors with "Access denied", use Option B instead.

#### Option B — diskpart

Open an elevated PowerShell (right-click → *Run as administrator*), then type `diskpart` and run the four commands one at a time:

```powershell
diskpart
```

<Terminal>
select vdisk file="%%vhdxPath=C:\Users\your-name\AppData\Local\Docker\wsl\disk\docker_data.vhdx%%"
attach vdisk readonly
compact vdisk
detach vdisk
exit
</Terminal>

`attach vdisk readonly` opens the file read-only — no data is modified. The `compact` step shows a progress percentage climbing to 100%. Expect anywhere from a few minutes on a fast NVMe to over an hour on a large, slow disk.

Once the compact completes, the `.vhdx` file shrinks and Explorer reflects the reclaimed gigabytes immediately. Start Docker Desktop and everything works exactly as before.

### I Don't Have Local Admin Rights {#compact-non-admin}

Without local admin, neither `diskpart` nor `Optimize-VHD` is available directly. Both paths below start from Docker Desktop's **Troubleshoot** panel (gear icon → Troubleshoot):

![Docker Desktop Troubleshoot panel — Clean up data removes selected Docker objects; Reset to factory defaults recreates the VHDX from scratch](./images/docker_troubleshoot.webp)

If IT can spare five minutes, send your colleague the four `diskpart` commands from the [admin path above](#compact-admin) with your own path filled in. The sequence is safe and reversible: `attach vdisk readonly` opens the file read-only, `compact vdisk` removes the empty blocks, `detach vdisk` releases it.

Otherwise, Docker Desktop's *Reset to factory defaults* deletes `docker_data.vhdx` and creates a fresh one. The new file starts small, and the habits from the [Prevention](#prevention) section slow its growth. Check first that `.wslconfig` does not contain `sparseVhd=true`: [here is why](#sparsevhd).

<AlertBox variant="danger" title="The factory reset deletes all local Docker data">
Images, containers, and volumes are removed. Everything pulled from a public registry rebuilds with `docker compose up`. Save your volumes with `docker-backup`, below, before proceeding.
</AlertBox>

#### Before the reset — save what you cannot rebuild {#save-volumes}

Two functions do the work from a WSL terminal: `docker-backup` writes one archive per volume to `C:\docker-backup`, and `docker-restore` puts them all back after the reset. Your distribution needs Docker Desktop's WSL integration (gear icon → **Resources → WSL integration**).

Each function gets its own file in a folder your shell loads at startup, as in <Link to="/blog/modular-zsh-workflow">my modular ZSH workflow</Link>:

<Tabs groupId="shell">
<TabItem value="zsh" label="zsh" default>

**1. Create the files** in `~/.zsh/fns/`:

<ProjectSetup folderName="~/.zsh/fns">
  <Snippet filename="docker-backup.zsh" source="./files/docker-backup.sh" defaultOpen={false} />
  <Snippet filename="docker-restore.zsh" source="./files/docker-restore.sh" defaultOpen={false} />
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

**1. Create the files** in `~/.bash/fns/`:

<ProjectSetup folderName="~/.bash/fns">
  <Snippet filename="docker-backup.sh" source="./files/docker-backup.sh" defaultOpen={false} />
  <Snippet filename="docker-restore.sh" source="./files/docker-restore.sh" defaultOpen={false} />
</ProjectSetup>

**2. Load the folder from `~/.bashrc`.** Add at the end of `~/.bashrc`:

```bash title="~/.bashrc"
for fn_file in ~/.bash/fns/*.sh; do
  [[ -r "$fn_file" ]] && source "$fn_file"
done
```

**3. Open a new terminal** (or run `exec bash`).

</TabItem>
</Tabs>

Check that the shell knows them: `type docker-backup` must answer that it is a function. Then save everything:

<Terminal source="./files/terminal_docker_backup.txt" />

`docker-backup` **stops every running container** first, so that a database is not archived in the middle of a write. Continue with the reset only when every volume shows `OK`.

The archives need room, and `C:` is the drive that is full. Check it with `df -h /mnt/c`, and pass another folder if you have a second drive: `docker-backup /mnt/d/docker-backup`.

<AlertBox variant="danger" title="Your archives may contain secrets">
A volume can hold passwords or tokens, and the archive keeps them in clear text. Don't share it, and don't put it in a synchronized folder such as OneDrive.
</AlertBox>

Images from public registries and stopped containers do not need saving — they rebuild in minutes from their Dockerfiles. The only exception is an image created with `docker commit` (runtime changes captured without a Dockerfile); if you have one, save it with `docker save <image>:<tag> -o /mnt/c/docker-backup/<image>.tar` before proceeding.

#### Run the reset

Docker Desktop → the gear icon → **Troubleshoot** → **Reset to factory defaults**.

#### Restore your saved data

Start with the volumes, **before** any `docker compose up`: a project started first creates its own files in the volume, and the restore would mix both.

<Terminal source="./files/terminal_docker_restore.txt" />

`docker-restore` restores every archive in the folder, so first remove the ones you no longer need. It takes the same optional folder: `docker-restore /mnt/d/docker-backup`.

If you saved an image, load it back:

```bash
docker load -i /mnt/c/docker-backup/<image>.tar
```

Rebuild everything else with `docker compose up` in each project folder. Compose warns that a volume `already exists but was not created by Docker Compose`; it uses your restored data all the same.

#### Delete the backup

Open your applications first and check that your data is really there: until then, these archives are your only copy. Then delete the folder, which takes space on `C:` and may hold secrets:

```bash
ls -lh /mnt/c/docker-backup
rm -r /mnt/c/docker-backup
```

If you saved to another folder, use that path instead.

## Prevention {#prevention}

The fix works, but without action the `.vhdx` grows back within months. Two layers of defense, and one setting to leave alone.

### 1. Daily size check in your terminal

This function displays a one-line warning on your first terminal open of the day when the `.vhdx` exceeds 150 GB. Like the backup functions, it gets its own file:

<Tabs groupId="shell">
<TabItem value="zsh" label="zsh" default>

**1. Create the file** in `~/.zsh/fns/`:

<ProjectSetup folderName="~/.zsh/fns">
  <Snippet filename="vhdx_warn.zsh" source="./files/vhdx_warn.sh" defaultOpen={false} />
</ProjectSetup>

**2. Load the folder from `~/.zshrc`**, unless it is already done:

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
  <Snippet filename="vhdx_warn.sh" source="./files/vhdx_warn.sh" defaultOpen={false} />
</ProjectSetup>

**2. Load the folder from `~/.bashrc`**, unless it is already done:

```bash title="~/.bashrc"
for fn_file in ~/.bash/fns/*.sh; do
  [[ -r "$fn_file" ]] && source "$fn_file"
done
```

**3. Open a new terminal** (or run `exec bash`).

</TabItem>
</Tabs>

The date-stamped flag file in `~/.cache/` ensures the check runs at most once per day. Adjust the `150` threshold to match your disk situation.

### 2. Automatic prune with Windows scheduled tasks

A check only warns you; a scheduled task acts. Windows Task Scheduler can prune Docker every day, and stop Docker before the `.vhdx` fills the drive, without admin rights. Both PowerShell scripts are in a dedicated article: <Link to="/blog/docker-vhdx-guard">Docker Keeps Filling My Disk: Two Scheduled Tasks to Stop It</Link>.

Docker reuses the space a prune frees inside the `.vhdx`, so as long as you prune regularly, compacting the file again is optional.

### Don't enable sparseVhd {#sparsevhd}

You will find this advice in many places: add `sparseVhd=true` to `.wslconfig`, so that new disks give their free space back to Windows by themselves. **Don't do it.**

<AlertBox variant="danger" title="A sparse disk can cost you your data">
From WSL 2.5.6 to 3.0.1, Microsoft blocked this mode behind an `--allow-unsafe` flag, with this message: *"Sparse VHD support is currently disabled due to potential data corruption."* WSL 3.0.2 [removed that barrier](https://github.com/microsoft/WSL/pull/41726), but still calls sparse disks experimental, and corruption is still being reported.
</AlertBox>

Two open reports concern situations very close to the one in this article:

- [Issue 41837](https://github.com/microsoft/WSL/issues/41837): the Windows drive fills up, and WSL then refuses to open the disk, with `ERROR_FILE_CORRUPT`.
- [Issue 42581](https://github.com/microsoft/WSL/issues/42581): after five weeks of creating and deleting many small files, the disk is so fragmented that Windows refuses new writes, with 528 GB still free. The reply from a WSL contributor: for such a workload on NTFS, *"it's best to disable sparse mode"*.

If `sparseVhd=true` is already in your `C:\Users\<your-name>\.wslconfig`, remove the line and run `wsl --shutdown` after quitting Docker Desktop. That only protects the disks created from now on. To know whether your current Docker disk is sparse:

```powershell
fsutil sparse queryflag "$env:LOCALAPPDATA\Docker\wsl\disk\docker_data.vhdx"
```

`NOT set as sparse` is the answer you want. If it says `This file is set as sparse`, [back up your volumes](#save-volumes) now; a factory reset then recreates the disk without that mode.

## If Something Goes Wrong

### `Wsl/Service/E_UNEXPECTED` — the WSL service is stuck

This error surfaces when `wsl --shutdown` was called while Docker Desktop was still stopping. **The fix is a full Windows reboot.** No WSL command will help at this point. After the reboot, your distribution starts normally.

### Verify your VHDX files after a reboot

Check that the VHDX files are intact before starting Docker Desktop again:

```powershell
Get-ChildItem HKCU:\Software\Microsoft\Windows\CurrentVersion\Lxss |
  ForEach-Object { Get-ItemProperty $_.PSPath } |
  Select-Object DistributionName, BasePath
```

For Docker Desktop's data disk specifically:

<Terminal source="./files/cmd_check_vhdx_size.txt" />

A non-zero file size and a Docker Desktop that starts normally confirm nothing is corrupted.

## Conclusion

Docker build cache accumulates silently and Windows never reclaims the space on its own. Three steps — prune, trim, shutdown — are the same for everyone. The compaction method then depends on a single question: do you have local admin? With admin, `diskpart` or `Optimize-VHD` compact the existing file in place. Without admin, *Reset to factory defaults* in Docker Desktop creates a fresh `.vhdx`, and `docker-backup` and `docker-restore` carry your volumes across it. Either way, a regular prune slows the file's growth.

For a visual overview of what is accumulating before you decide what to prune, <Link to="/blog/lazydocker">lazydocker</Link> shows every container, image and volume at a glance from a single terminal pane. The <Link to="/blog/zsh-docker-functions">ZSH Docker functions</Link> I use daily — `dex`, `dstop`, `dnuke` — make the "what is safe to prune?" question trivial: `dnuke` does a full teardown including volumes for a project you are done with, in one command. And if the disk problem is deeper than cache — the WSL distribution itself needs to move to a larger drive — <Link to="/blog/move-wsl-to-another-location">moving a WSL distribution to another location</Link> covers the export-import path.
