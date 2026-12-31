<#
.SYNOPSIS
    Prevents Docker Desktop (WSL 2 backend) from filling the C: drive.
    No admin rights required.

.DESCRIPTION
    Meant to run every 15 minutes. Does nothing while everything is fine.

    Level 1 - CLEAN: docker_data.vhdx is large, or C: is getting low.
        Prunes the build cache and the images no container uses.
        Runs at most once a day.

    Level 2 - STOP (last resort): C: is almost full.
        Pruning frees space INSIDE docker_data.vhdx but does not shrink the
        file, so it gives nothing back to C:. Stopping Docker is then the only
        way to be sure the file stops growing before Windows is blocked.

    Containers and volumes are never removed.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\docker-guard.ps1 -Install
    Creates (or replaces) the scheduled task.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\docker-guard.ps1 -Pause
    Pauses the guard for 2 hours, e.g. to back up volumes before a reset.
    It resumes by itself.
#>
param(
    [switch]$Install,
    [switch]$Pause,
    [int]$PauseHours = 2,
    [string]$TaskName = 'Docker-Guard',
    [int]$MaxVhdxGB = 80,    # Level 1: clean when the vhdx is larger than this
    [int]$LowFreeGB = 40,    # Level 1: clean when C: has less free space than this
    [int]$CriticalFreeGB = 15 # Level 2: stop Docker when C: has less than this
)

# --- Installation -----------------------------------------------------------

if ($Install) {
    $arguments = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$PSCommandPath`""
    $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arguments

    # Start now, then repeat every 15 minutes
    $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date) `
        -RepetitionInterval (New-TimeSpan -Minutes 15)

    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable `
        -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
        -MultipleInstances IgnoreNew

    Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger `
        -Settings $settings -Force -ErrorAction Stop | Out-Null

    Write-Host "Scheduled task '$TaskName' installed: runs every 15 minutes."
    exit 0
}

# --- Pause ------------------------------------------------------------------

$pauseFile = Join-Path $env:USERPROFILE 'docker-guard.paused'

# The file holds the date and time when the guard resumes
function Set-Pause {
    Set-Content -Path $pauseFile -Value (Get-Date).AddHours($PauseHours).ToString('s')
}

if ($Pause) {
    Set-Pause
    Write-Host "Docker guard paused for $PauseHours hours. It will resume by itself."
    exit 0
}

if (Test-Path $pauseFile) {
    $resumeAt = (Get-Content $pauseFile -TotalCount 1) -as [datetime]
    if ($resumeAt -gt (Get-Date)) { exit 0 }
    Remove-Item $pauseFile
}

# --- Helpers ----------------------------------------------------------------

$vhdx = Join-Path $env:LOCALAPPDATA 'Docker\wsl\disk\docker_data.vhdx'
$logFile = Join-Path $env:USERPROFILE 'docker-guard.log'
$stampFile = Join-Path $env:USERPROFILE 'docker-guard.last-clean'

function Write-Log([string]$Message) {
    $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $Message"
    Add-Content -Path $logFile -Value $line -Encoding UTF8
}

function Show-Warning([string]$Message) {
    # Closes by itself after 10 minutes; 4144 = warning icon + always on top
    (New-Object -ComObject WScript.Shell).Popup($Message, 600, 'Docker guard', 4144) | Out-Null
}

function Get-FreeGB {
    return [math]::Round((Get-PSDrive C).Free / 1GB, 1)
}

# --- Checks -----------------------------------------------------------------

if (-not (Test-Path $vhdx)) { exit 0 }

# When Docker is not running the file cannot grow: nothing to do
docker info *> $null
if ($LASTEXITCODE -ne 0) { exit 0 }

$size = [math]::Round((Get-Item $vhdx).Length / 1GB, 1)
$free = Get-FreeGB

# --- Level 2: last resort, stop Docker --------------------------------------

if ($free -lt $CriticalFreeGB) {
    Write-Log "CRITICAL: $free GB free on C:, vhdx = $size GB. Stopping Docker Desktop."
    docker desktop stop 2>&1 | ForEach-Object { Write-Log "  $_" }

    if ($LASTEXITCODE -eq 0) {
        $status = 'Docker Desktop was stopped to keep Windows usable.'
    }
    else {
        Write-Log "  FAILED (exit code $LASTEXITCODE)"
        $status = 'Docker Desktop could NOT be stopped: quit it manually now.'
    }

    # Yes/No question, closes by itself after 10 minutes.
    # 4148 = Yes/No buttons + warning icon + always on top; 6 = "Yes" was clicked
    $question = "Only $free GB free on C: (docker_data.vhdx = $size GB).`n$status`n`n" +
        "Do you want to back up your volumes now?`n`n" +
        "Yes = start Docker again and pause this guard for $PauseHours hours`n" +
        "No = leave Docker as it is"
    $answer = (New-Object -ComObject WScript.Shell).Popup($question, 600, 'Docker guard', 4148)

    if ($answer -eq 6) {
        Set-Pause
        Write-Log "Paused for $PauseHours hours, starting Docker Desktop."
        docker desktop start 2>&1 | ForEach-Object { Write-Log "  $_" }
        if ($LASTEXITCODE -ne 0) {
            Write-Log "  FAILED (exit code $LASTEXITCODE)"
            Show-Warning 'The guard is paused, but Docker did not start: open Docker Desktop from the Start menu.'
        }
    }
    exit 1
}

# --- Level 1: clean, at most once a day -------------------------------------

if ($size -gt $MaxVhdxGB -or $free -lt $LowFreeGB) {
    $today = Get-Date -Format 'yyyy-MM-dd'
    if ((Test-Path $stampFile) -and (Get-Content $stampFile -TotalCount 1) -eq $today) { exit 0 }
    Set-Content -Path $stampFile -Value $today

    Write-Log "CLEAN: vhdx = $size GB, $free GB free on C:."

    # Remove the whole build cache, then every image no container uses
    docker builder prune -a -f 2>&1 | ForEach-Object { Write-Log "  $_" }
    docker image prune -a -f 2>&1 | ForEach-Object { Write-Log "  $_" }

    # Show what still takes space (containers, volumes...)
    docker system df 2>&1 | ForEach-Object { Write-Log "  $_" }

    Show-Warning ("docker_data.vhdx = $size GB, $free GB free on C:.`n" +
        "Unused images and build cache were pruned. Docker can reuse that space, " +
        "but the file itself did not shrink.`n`nDetails: $logFile")
}

exit 0
