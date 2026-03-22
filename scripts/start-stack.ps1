param(
    [int]$BackendPort = 8000,
    [int]$FrontendPort = 5173,
    [switch]$RunSmoke,
    [switch]$InstallDeps,
    [switch]$NoClean
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"
$RunDir = Join-Path $RootDir ".run"
$LogsDir = Join-Path $RunDir "logs"
$PidFile = Join-Path $RunDir "stack-pids.json"

New-Item -ItemType Directory -Path $RunDir -Force | Out-Null
New-Item -ItemType Directory -Path $LogsDir -Force | Out-Null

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

function Stop-ProcessTreeSafe {
    param([int]$ProcessId)

    if ($ProcessId -le 0 -or $ProcessId -eq $PID) {
        return
    }

    $descendants = Get-ChildProcessIds -ParentProcessId $ProcessId | Select-Object -Unique
    foreach ($descId in ($descendants | Sort-Object -Descending)) {
        if ($descId -eq $PID) {
            continue
        }
        try {
            Stop-Process -Id $descId -Force -ErrorAction Stop
        }
        catch {
            # no-op
        }
    }

    try {
        Stop-Process -Id $ProcessId -Force -ErrorAction Stop
    }
    catch {
        # no-op
    }
}

function Get-EnvValue {
    param(
        [string]$FilePath,
        [string]$Key
    )

    if (-not (Test-Path $FilePath)) {
        return $null
    }

    $lines = Get-Content -Path $FilePath
    foreach ($line in $lines) {
        $trimmed = $line.Trim()
        if (-not $trimmed -or $trimmed.StartsWith("#")) {
            continue
        }
        if ($trimmed.StartsWith("$Key=")) {
            return $trimmed.Substring($Key.Length + 1)
        }
    }

    return $null
}

function Get-PortPids {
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
            $maybePid = $parts[-1]
            if ($maybePid -match "^[0-9]+$") {
                $ids += [int]$maybePid
            }
        }
    }

    return $ids | Select-Object -Unique
}

function Stop-PortListeners {
    param([int[]]$Ports)

    foreach ($port in $Ports) {
        $pids = Get-PortPids -Port $port
        foreach ($procId in $pids) {
            if ($procId -eq $PID) {
                continue
            }
            try {
                Stop-ProcessTreeSafe -ProcessId $procId
                Write-Step "Stopped PID $procId on port $port"
            }
            catch {
                Write-Warning "Could not stop PID $procId on port ${port}: $($_.Exception.Message)"
            }
        }
    }
}

function Test-TcpPort {
    param(
        [string]$HostName,
        [int]$Port,
        [int]$TimeoutMs = 1000
    )

    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $async = $client.BeginConnect($HostName, $Port, $null, $null)
        $waitOk = $async.AsyncWaitHandle.WaitOne($TimeoutMs)
        if (-not $waitOk) {
            return $false
        }
        $client.EndConnect($async)
        return $true
    }
    catch {
        return $false
    }
    finally {
        $client.Close()
    }
}

function Wait-HttpOk {
    param(
        [string]$Url,
        [int]$TimeoutSeconds = 90
    )

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $resp = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3
            if ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 500) {
                return $true
            }
        }
        catch { }
        Start-Sleep -Milliseconds 300
    }

    return $false
}

function Ensure-MongoReady {
    param([string]$MongoUri)

    if (-not $MongoUri) {
        throw "MONGODB_URI missing in backend/.env"
    }

    $isLocalMongo = $MongoUri -match "mongodb://(localhost|127\.0\.0\.1)"
    if (-not $isLocalMongo) {
        Write-Step "Using remote MongoDB URI from backend/.env"
        return $null
    }

    $mongoPort = 27017
    $portMatch = [regex]::Match($MongoUri, ":(?<port>\d+)")
    if ($portMatch.Success) {
        $mongoPort = [int]$portMatch.Groups["port"].Value
    }

    if (Test-TcpPort -HostName "127.0.0.1" -Port $mongoPort) {
        Write-Step "MongoDB already reachable on 127.0.0.1:$mongoPort"
        return $null
    }

    $mongoServices = Get-Service | Where-Object { $_.Name -match "^Mongo" -or $_.DisplayName -match "Mongo" }
    if ($mongoServices) {
        foreach ($service in $mongoServices) {
            if ($service.Status -ne "Running") {
                Write-Step "Starting service $($service.Name)"
                Start-Service -Name $service.Name
            }
        }

        $readyByService = $false
        for ($i = 0; $i -lt 25; $i++) {
            if (Test-TcpPort -HostName "127.0.0.1" -Port $mongoPort) {
                $readyByService = $true
                break
            }
            Start-Sleep -Milliseconds 800
        }

        if ($readyByService) {
            Write-Step "MongoDB service is ready"
            return $null
        }
    }

    $mongodCmd = Get-Command mongod -ErrorAction SilentlyContinue
    if (-not $mongodCmd) {
        throw "MongoDB is not running and mongod was not found. Start MongoDB service manually, then rerun this script."
    }

    $mongoDataDir = Join-Path $RunDir "mongo-data"
    New-Item -ItemType Directory -Path $mongoDataDir -Force | Out-Null

    $mongoOut = Join-Path $LogsDir "mongodb.out.log"
    $mongoErr = Join-Path $LogsDir "mongodb.err.log"

    Write-Step "Starting mongod process on port $mongoPort"
    $mongoProc = Start-Process -FilePath $mongodCmd.Source -ArgumentList @(
        "--dbpath", $mongoDataDir,
        "--bind_ip", "127.0.0.1",
        "--port", "$mongoPort",
        "--logappend"
    ) -RedirectStandardOutput $mongoOut -RedirectStandardError $mongoErr -PassThru

    $readyByProc = $false
    for ($i = 0; $i -lt 25; $i++) {
        if (Test-TcpPort -HostName "127.0.0.1" -Port $mongoPort) {
            $readyByProc = $true
            break
        }
        Start-Sleep -Milliseconds 800
    }

    if (-not $readyByProc) {
        throw "mongod started (PID $($mongoProc.Id)) but did not become reachable on port $mongoPort"
    }

    Write-Step "MongoDB process started (PID $($mongoProc.Id))"
    return $mongoProc.Id
}

if (-not $NoClean) {
    Write-Step "Performing clean shutdown of old stack processes"
    & (Join-Path $PSScriptRoot "stop-stack.ps1") -BackendPort $BackendPort -FrontendPort $FrontendPort -RemoveLogs
} else {
    Write-Step "NoClean enabled; skipping full pre-clean shutdown"
}

Write-Step "Ensuring backend/frontend listener ports are free"
Stop-PortListeners -Ports @($BackendPort, $FrontendPort)

$mongoUri = Get-EnvValue -FilePath (Join-Path $BackendDir ".env") -Key "MONGODB_URI"
$mongoPid = Ensure-MongoReady -MongoUri $mongoUri

$backendPython = Join-Path $BackendDir ".venv\Scripts\python.exe"
$backendNeedsInstall = $false
if (-not (Test-Path $backendPython)) {
    Write-Step "Creating backend virtual environment"
    Push-Location $BackendDir
    try {
        python -m venv .venv
    }
    finally {
        Pop-Location
    }
    $backendNeedsInstall = $true
}

if ($InstallDeps -or $backendNeedsInstall) {
    Write-Step "Installing backend dependencies"
    Push-Location $BackendDir
    try {
        & $backendPython -m pip install -r requirements.txt
    }
    finally {
        Pop-Location
    }
}

$frontendNodeModules = Join-Path $FrontendDir "node_modules"
if ($InstallDeps -or (-not (Test-Path $frontendNodeModules))) {
    Write-Step "Installing frontend dependencies"
    Push-Location $FrontendDir
    try {
        npm install
    }
    finally {
        Pop-Location
    }
}

$backendOut = Join-Path $LogsDir "backend.out.log"
$backendErr = Join-Path $LogsDir "backend.err.log"
$frontendOut = Join-Path $LogsDir "frontend.out.log"
$frontendErr = Join-Path $LogsDir "frontend.err.log"

Write-Step "Starting FastAPI backend"
$backendProc = Start-Process -FilePath $backendPython -ArgumentList @(
    "-m", "uvicorn", "app.main:app",
    "--host", "127.0.0.1",
    "--port", "$BackendPort"
) -WorkingDirectory $BackendDir -RedirectStandardOutput $backendOut -RedirectStandardError $backendErr -PassThru

$backendHealthUrl = "http://127.0.0.1:$BackendPort/health"
if (-not (Wait-HttpOk -Url $backendHealthUrl -TimeoutSeconds 60)) {
    Write-Host "--- backend.err.log (tail) ---" -ForegroundColor Yellow
    if (Test-Path $backendErr) { Get-Content -Path $backendErr -Tail 60 }
    Stop-ProcessTreeSafe -ProcessId $backendProc.Id
    throw "Backend did not become healthy at $backendHealthUrl"
}
Write-Step "Backend healthy at $backendHealthUrl"

Write-Step "Starting Vite frontend"
$frontendProc = Start-Process -FilePath "npm.cmd" -ArgumentList @(
    "run", "dev", "--", "--host", "127.0.0.1", "--port", "$FrontendPort"
) -WorkingDirectory $FrontendDir -RedirectStandardOutput $frontendOut -RedirectStandardError $frontendErr -PassThru

$frontendUrl = "http://127.0.0.1:$FrontendPort"
if (-not (Wait-HttpOk -Url $frontendUrl -TimeoutSeconds 60)) {
    Write-Host "--- frontend.err.log (tail) ---" -ForegroundColor Yellow
    if (Test-Path $frontendErr) { Get-Content -Path $frontendErr -Tail 60 }
    Stop-ProcessTreeSafe -ProcessId $frontendProc.Id
    Stop-ProcessTreeSafe -ProcessId $backendProc.Id
    throw "Frontend did not become reachable at $frontendUrl"
}
Write-Step "Frontend reachable at $frontendUrl"

$pids = [ordered]@{
    started_at = (Get-Date).ToString("o")
    backend_port = $BackendPort
    frontend_port = $FrontendPort
    mongo_pid = $mongoPid
    backend_pid = $backendProc.Id
    frontend_pid = $frontendProc.Id
}
$pids | ConvertTo-Json | Set-Content -Path $PidFile -Encoding UTF8
Write-Step "PID file written to $PidFile"

if ($RunSmoke) {
    Write-Step "Running smoke test"
    & (Join-Path $PSScriptRoot "smoke-test.ps1") -BackendBaseUrl "http://127.0.0.1:$BackendPort" -FrontendBaseUrl $frontendUrl
}

Write-Host "" 
Write-Host "Stack ready." -ForegroundColor Green
Write-Host "Backend : $backendHealthUrl"
Write-Host "Frontend: $frontendUrl"
Write-Host "Logs    : $LogsDir"
