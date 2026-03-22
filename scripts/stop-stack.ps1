param(
    [int]$BackendPort = 8000,
    [int]$FrontendPort = 5173,
    [switch]$RemoveLogs
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
$RunDir = Join-Path $RootDir ".run"
$LogsDir = Join-Path $RunDir "logs"
$PidFile = Join-Path $RunDir "stack-pids.json"

function Write-Step {
    param([string]$Message)
    Write-Host "[stack] $Message" -ForegroundColor Cyan
}

function Get-ChildProcessIds {
    param([int]$ParentProcessId)

    $allIds = @()
    try {
        $children = Get-CimInstance Win32_Process -Filter "ParentProcessId=$ParentProcessId"
    }
    catch {
        return @()
    }

    foreach ($child in $children) {
        $childId = [int]$child.ProcessId
        $allIds += $childId
        $allIds += Get-ChildProcessIds -ParentProcessId $childId
    }

    return $allIds
}

function Stop-ProcessTree {
    param([int]$ProcessId)

    if ($ProcessId -le 0 -or $ProcessId -eq $PID) {
        return
    }

    $proc = $null
    try {
        $proc = Get-Process -Id $ProcessId -ErrorAction Stop
    }
    catch {
        Write-Step "PID $ProcessId is not running"
        return
    }

    $descendants = Get-ChildProcessIds -ParentProcessId $ProcessId | Select-Object -Unique
    foreach ($descId in ($descendants | Sort-Object -Descending)) {
        if ($descId -eq $PID) {
            continue
        }
        try {
            Stop-Process -Id $descId -Force -ErrorAction Stop
            Write-Step "Stopped child PID $descId"
        }
        catch {
            # best effort
        }
    }

    try {
        Stop-Process -Id $proc.Id -Force -ErrorAction Stop
        Write-Step "Stopped PID $($proc.Id) ($($proc.ProcessName))"
    }
    catch {
        Write-Step "Failed stopping PID ${ProcessId}: $($_.Exception.Message)"
    }
}

function Get-PortListenerPids {
    param([int]$Port)

    $lines = netstat -ano | Select-String -Pattern (":$Port")
    if (-not $lines) {
        return @()
    }

    $ids = @()
    foreach ($line in $lines) {
        if ($line.Line -notmatch "LISTENING") {
            continue
        }

        $parts = ($line.Line -split "\s+") | Where-Object { $_ }
        if ($parts.Count -gt 0) {
            $candidate = $parts[-1]
            if ($candidate -match "^[0-9]+$") {
                $ids += [int]$candidate
            }
        }
    }

    return $ids | Select-Object -Unique
}

$targetPids = @()
if (Test-Path $PidFile) {
    try {
        $pidData = Get-Content -Path $PidFile | ConvertFrom-Json
        if ($pidData.frontend_pid) { $targetPids += [int]$pidData.frontend_pid }
        if ($pidData.backend_pid) { $targetPids += [int]$pidData.backend_pid }
        if ($pidData.mongo_pid) { $targetPids += [int]$pidData.mongo_pid }
    }
    catch {
        Write-Step "PID file exists but is invalid; continuing with port cleanup"
    }
}

foreach ($targetPid in ($targetPids | Select-Object -Unique)) {
    Stop-ProcessTree -ProcessId $targetPid
}

foreach ($port in @($FrontendPort, $BackendPort)) {
    $listenerPids = Get-PortListenerPids -Port $port
    foreach ($listenerPid in $listenerPids) {
        Stop-ProcessTree -ProcessId $listenerPid
    }
}

if (Test-Path $PidFile) {
    Remove-Item -Path $PidFile -Force
    Write-Step "Removed PID file"
}

if ($RemoveLogs -and (Test-Path $LogsDir)) {
    Get-ChildItem -Path $LogsDir -File -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
    Write-Step "Cleaned old logs in $LogsDir"
}

Write-Host "Stack stopped." -ForegroundColor Green
