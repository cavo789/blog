<#
.SYNOPSIS
    Prevents Docker Desktop (WSL 2 backend) from filling the C: drive.
    No admin rights required.

.DESCRIPTION
    Meant to run every 15 minutes. Does nothing while everything is fine.

    Level 1 - CLEAN: C: is getting low, or docker_data.vhdx is large and has
        grown since the last clean. Prunes the build cache and the images no
        container uses. Runs at most once a day.

    Level 2 - STOP (last resort): C: is almost full.
        Pruning frees space INSIDE docker_data.vhdx but does not shrink the
        file, so it gives nothing back to C:. Stopping Docker is then the only
        way to be sure the file stops growing before Windows is blocked.

    Containers and volumes are never removed.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\docker-guard.ps1 -Install
    Creates (or replaces) the scheduled task, with the thresholds given.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\docker-guard.ps1 -Pause -PauseHours 5
    Pauses the guard for 5 hours, e.g. to back up volumes before a reset.
    It resumes by itself.
#>
param(
    [switch]$Install,
    [switch]$Pause,
    [ValidateRange(1, 72)][int]$PauseHours = 2,
    [string]$TaskName = 'Docker-Guard',
    [int]$MaxVhdxGB = 80,     # Level 1: the vhdx is "large" above this size
    [int]$MinGrowthGB = 5,    # Level 1: growth since the last clean that justifies a new one
    [int]$LowFreeGB = 40,     # Level 1: clean when C: has less free space than this
    [int]$CriticalFreeGB = 15 # Level 2: stop Docker when C: has less than this
)

$intervalMinutes = 15
$popupTitle = 'Docker guard'
$popupSeconds = 600
$popupWarning = 48 + 4096        # Warning icon + always on top
$popupYesNo = $popupWarning + 4  # Same, with Yes/No buttons
$popupYes = 6

$vhdx = Join-Path $env:LOCALAPPDATA 'Docker\wsl\disk\docker_data.vhdx'
$logFile = Join-Path $env:USERPROFILE 'docker-guard.log'
$stampFile = Join-Path $env:USERPROFILE 'docker-guard.last-clean'
$pauseFile = Join-Path $env:USERPROFILE 'docker-guard.paused'

# --- Helpers ----------------------------------------------------------------

function Write-Log([string]$Message) {
    # Add-Content fails in PowerShell 5.1 when another process has the file open
    $maxAttempts = 5
    $retryDelayMs = 200
    $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $Message"

    for ($attempt = 1; $attempt -le $maxAttempts; $attempt++) {
        $stream = $null
        try {
            $stream = [System.IO.FileStream]::new($logFile, [System.IO.FileMode]::Append,
                [System.IO.FileAccess]::Write, [System.IO.FileShare]::ReadWrite)
            $writer = [System.IO.StreamWriter]::new($stream, [System.Text.Encoding]::UTF8)
            $writer.WriteLine($line)
            $writer.Flush()
            return
        }
        catch [System.IO.IOException] { Start-Sleep -Milliseconds $retryDelayMs }
        finally { if ($stream) { $stream.Dispose() } }
    }
    Write-Warning "Log file is locked, line skipped: $line"
}

function Invoke-Docker([string[]]$Arguments) {
    # Logs the output; returns $true when the command succeeded
    Write-Log "> docker $Arguments"
    docker @Arguments 2>&1 | ForEach-Object { Write-Log "  $_" }
    if ($LASTEXITCODE -eq 0) { return $true }
    Write-Log "  FAILED (exit code $LASTEXITCODE)"
    return $false
}

function Show-Popup([string]$Message, [int]$Type = $popupWarning) {
    return (New-Object -ComObject WScript.Shell).Popup($Message, $popupSeconds, $popupTitle, $Type)
}

function Set-Pause {
    # The file holds the end of the pause, so every later run sees the same one
    Set-Content -Path $pauseFile -Value (Get-Date).AddHours($PauseHours).ToString('s')
}

function Test-Paused {
    if (-not (Test-Path $pauseFile)) { return $false }
    $until = [datetime]::MinValue
    $isDate = [datetime]::TryParse((Get-Content $pauseFile -TotalCount 1), [ref]$until)
    if ($isDate -and $until -gt (Get-Date)) { return $true }
    Remove-Item $pauseFile
    return $false
}

function Install-GuardTask {
    $arguments = '-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass ' +
        "-File `"$PSCommandPath`" -PauseHours $PauseHours -MaxVhdxGB $MaxVhdxGB " +
        "-MinGrowthGB $MinGrowthGB -LowFreeGB $LowFreeGB -CriticalFreeGB $CriticalFreeGB"
    $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arguments
    $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date) `
        -RepetitionInterval (New-TimeSpan -Minutes $intervalMinutes)
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable `
        -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew

    Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger `
        -Settings $settings -Force -ErrorAction Stop | Out-Null
}

function Test-CleanNeeded([double]$Size, [double]$Free) {
    # Stamp file: date of the last clean, then the vhdx size at that time
    $stamp = @(if (Test-Path $stampFile) { Get-Content $stampFile })
    if ($stamp.Count -gt 0 -and $stamp[0] -eq (Get-Date -Format 'yyyy-MM-dd')) { return $false }
    if ($Free -lt $LowFreeGB) { return $true }
    if ($Size -le $MaxVhdxGB) { return $false }
    if ($stamp.Count -lt 2) { return $true }

    # The file never shrinks by itself: without growth, cleaning again is useless.
    # A smaller file means Docker was reset since then.
    $lastSize = [double]$stamp[1]
    return ($Size -lt $lastSize) -or ($Size -ge $lastSize + $MinGrowthGB)
}

function Invoke-Clean([double]$Size, [double]$Free) {
    Set-Content -Path $stampFile -Value (Get-Date -Format 'yyyy-MM-dd'), "$Size"
    Write-Log "CLEAN: vhdx = $Size GB, $Free GB free on C:."

    $cacheOk = Invoke-Docker 'builder', 'prune', '-a', '-f'
    $imagesOk = Invoke-Docker 'image', 'prune', '-a', '-f'
    Invoke-Docker 'system', 'df' | Out-Null  # What still takes space

    $result = 'Cleaning FAILED, at least partly.'
    if ($cacheOk -and $imagesOk) {
        $result = 'Unused images and build cache were pruned. Docker can reuse that ' +
            'space, but the file itself did not shrink.'
    }
    Show-Popup ("docker_data.vhdx = $Size GB, $Free GB free on C:.`n$result`n`n" +
        "Details: $logFile") | Out-Null
}

function Stop-DockerDesktop([double]$Size, [double]$Free) {
    Write-Log "CRITICAL: $Free GB free on C:, vhdx = $Size GB. Stopping Docker Desktop."
    $status = 'Docker Desktop could NOT be stopped: quit it manually now.'
    if (Invoke-Docker 'desktop', 'stop') {
        $status = 'Docker Desktop was stopped to keep Windows usable.'
    }

    $answer = Show-Popup -Type $popupYesNo -Message (
        "Only $Free GB free on C: (docker_data.vhdx = $Size GB).`n$status`n`n" +
        "Do you want to back up your volumes now?`n`n" +
        "Yes = start Docker again and pause this guard for $PauseHours hours`n" +
        'No = leave Docker as it is')
    if ($answer -ne $popupYes) { return }

    Set-Pause
    Write-Log "Paused for $PauseHours hours, starting Docker Desktop."
    if (-not (Invoke-Docker 'desktop', 'start')) {
        Show-Popup ('The guard is paused, but Docker did not start: ' +
            'open Docker Desktop from the Start menu.') | Out-Null
    }
}

# --- Main -------------------------------------------------------------------

if ($Install) {
    Install-GuardTask
    Write-Host "Scheduled task '$TaskName' installed: runs every $intervalMinutes minutes."
    exit 0
}
if ($Pause) {
    Set-Pause
    Write-Host "Docker guard paused for $PauseHours hours. It will resume by itself."
    exit 0
}
if ((Test-Paused) -or -not (Test-Path $vhdx)) { exit 0 }

# When Docker is not running the file cannot grow: nothing to do
docker info *> $null
if ($LASTEXITCODE -ne 0) { exit 0 }

$size = [math]::Round((Get-Item $vhdx).Length / 1GB, 1)
$free = [math]::Round((Get-PSDrive C).Free / 1GB, 1)

if ($free -lt $CriticalFreeGB) {
    Stop-DockerDesktop -Size $size -Free $free
    exit 1
}
if (Test-CleanNeeded -Size $size -Free $free) { Invoke-Clean -Size $size -Free $free }
exit 0
