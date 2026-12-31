<#
.SYNOPSIS
    Daily Docker Desktop cleanup (WSL 2 backend). No admin rights required.

.DESCRIPTION
    - Waits until Docker is ready.
    - Removes build cache unused for more than 7 days.
    - Removes dangling (untagged) images, whatever their age.
    - Removes images created more than 7 days ago that no container uses.
    - Logs the result and warns when docker_data.vhdx becomes too large.

    Containers and volumes are never removed.

    The freed space is reused by Docker, but docker_data.vhdx does not shrink:
    giving the space back to Windows requires compacting it as administrator.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\docker-prune.ps1 -Install
    Creates (or replaces) the scheduled task. Does not run the cleanup.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\docker-prune.ps1
    Runs the cleanup now.
#>
param(
    [switch]$Install,
    [string]$TaskName = 'Docker-Daily-Prune',
    [string]$At = '08:00',
    [int]$RetentionHours = 168,
    [int]$WaitMinutes = 30,
    [int]$WarnSizeGB = 80
)

# --- Installation -----------------------------------------------------------

if ($Install) {
    $arguments = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$PSCommandPath`""

    $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arguments
    $trigger = New-ScheduledTaskTrigger -Daily -At $At

    # StartWhenAvailable: run as soon as possible when the 08:00 start was missed
    $settings = New-ScheduledTaskSettingsSet `
        -StartWhenAvailable `
        -AllowStartIfOnBatteries `
        -DontStopIfGoingOnBatteries `
        -MultipleInstances IgnoreNew `
        -ExecutionTimeLimit (New-TimeSpan -Hours 2)

    Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger `
        -Settings $settings -Force -ErrorAction Stop | Out-Null

    Write-Host "Scheduled task '$TaskName' installed: every day at $At, or later if the PC was off."
    exit 0
}

# --- Helpers ----------------------------------------------------------------

$logFile = Join-Path $env:USERPROFILE 'docker-prune.log'
$vhdx = Join-Path $env:LOCALAPPDATA 'Docker\wsl\disk\docker_data.vhdx'
$script:exitCode = 0

function Write-Log([string]$Message) {
    $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $Message"
    Write-Host $line
    Add-Content -Path $logFile -Value $line -Encoding UTF8
}

function Get-VhdxSizeGB {
    if (Test-Path $vhdx) { return [math]::Round((Get-Item $vhdx).Length / 1GB, 1) }
    return 0
}

function Invoke-Docker([string[]]$DockerArgs) {
    Write-Log "> docker $($DockerArgs -join ' ')"
    & docker @DockerArgs 2>&1 | ForEach-Object { Write-Log "  $_" }
    if ($LASTEXITCODE -ne 0) {
        Write-Log "  FAILED (exit code $LASTEXITCODE)"
        $script:exitCode = 1
    }
}

# --- Cleanup ----------------------------------------------------------------

# Keep the log file small
if (Test-Path $logFile) {
    $lastLines = @(Get-Content $logFile -Tail 2000 -Encoding UTF8)
    Set-Content -Path $logFile -Value $lastLines -Encoding UTF8
}

Write-Log '=== Docker cleanup started ==='

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Log 'The docker command was not found. Aborting.'
    exit 1
}

$deadline = (Get-Date).AddMinutes($WaitMinutes)
while ($true) {
    docker info *> $null
    if ($LASTEXITCODE -eq 0) { break }
    if ((Get-Date) -ge $deadline) {
        Write-Log "Docker was not ready after $WaitMinutes minutes. Aborting."
        exit 1
    }
    Start-Sleep -Seconds 20
}

Write-Log "docker_data.vhdx: $(Get-VhdxSizeGB) GB"

Invoke-Docker @('builder', 'prune', '-a', '-f', '--filter', "until=${RetentionHours}h")
Invoke-Docker @('image', 'prune', '-f')
Invoke-Docker @('image', 'prune', '-a', '-f', '--filter', "until=${RetentionHours}h")
Invoke-Docker @('system', 'df')

$size = Get-VhdxSizeGB
$free = [math]::Round((Get-PSDrive C).Free / 1GB, 1)
Write-Log "docker_data.vhdx: $size GB - free space on C: $free GB"

if ($size -gt $WarnSizeGB) {
    Write-Log "WARNING: docker_data.vhdx is larger than $WarnSizeGB GB."
    $text = "docker_data.vhdx is $size GB ($free GB free on C:).`nPlan a compaction, or back up your volumes and reset Docker Desktop."
    # Closes by itself after 10 minutes; 4144 = warning icon + always on top
    (New-Object -ComObject WScript.Shell).Popup($text, 600, 'Docker cleanup', 4144) | Out-Null
}

Write-Log "=== Docker cleanup finished (exit code $script:exitCode) ==="
exit $script:exitCode
