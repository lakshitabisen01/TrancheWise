$ErrorActionPreference = "Stop"

$RootDir = $PSScriptRoot
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"

if (-not (Test-Path $VenvPython)) {
    Write-Host "[ERROR] Python virtual environment not found at: $VenvPython" -ForegroundColor Red
    Write-Host "Create it with: python -m venv backend\.venv" -ForegroundColor Yellow
    exit 1
}

if (-not (Test-Path (Join-Path $FrontendDir "node_modules"))) {
    Write-Host "[ERROR] Frontend dependencies not found in: $FrontendDir\node_modules" -ForegroundColor Red
    Write-Host "Install them with: cd frontend; npm install" -ForegroundColor Yellow
    exit 1
}

# Check if ports 8000 or 5173 are already in use
foreach ($port in @(8000, 5173)) {
    $inUse = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    if ($inUse) {
        Write-Host "[ERROR] Port $port is already in use (PID $($inUse[0].OwningProcess)). Stop that process first." -ForegroundColor Red
        exit 1
    }
}

$backendProc = $null
$frontendProc = $null

try {
    Write-Host "Starting TrancheWise Backend (FastAPI on http://127.0.0.1:8000)..." -ForegroundColor Cyan
    # Use python.exe -m uvicorn instead of uvicorn.exe so a renamed venv folder never breaks the launcher path
    $backendProc = Start-Process -FilePath $VenvPython `
        -ArgumentList "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8000" `
        -WorkingDirectory $BackendDir `
        -PassThru `
        -NoNewWindow

    # Wait for backend health check
    $backendReady = $false
    for ($i = 0; $i -lt 30; $i++) {
        if ($backendProc.HasExited) {
            Write-Host "[ERROR] Backend exited prematurely with code $($backendProc.ExitCode)." -ForegroundColor Red
            exit 1
        }
        try {
            $health = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/health" -Method Get -TimeoutSec 2
            if ($health.status -eq "ok") {
                $backendReady = $true
                break
            }
        } catch {
            Start-Sleep -Milliseconds 500
        }
    }

    if (-not $backendReady) {
        Write-Host "[ERROR] Backend did not respond on http://127.0.0.1:8000/api/health within 15 seconds." -ForegroundColor Red
        exit 1
    }
    Write-Host "[OK] Backend is healthy (model_loaded=$($health.model_loaded))." -ForegroundColor Green

    Write-Host "Starting TrancheWise Frontend (Vite on http://localhost:5173)..." -ForegroundColor Cyan
    $frontendProc = Start-Process -FilePath "cmd.exe" `
        -ArgumentList "/c", "npm run dev -- --port 5173" `
        -WorkingDirectory $FrontendDir `
        -PassThru `
        -NoNewWindow

    # Wait for frontend
    $frontendReady = $false
    for ($i = 0; $i -lt 30; $i++) {
        if ($frontendProc.HasExited) {
            Write-Host "[ERROR] Frontend exited prematurely with code $($frontendProc.ExitCode)." -ForegroundColor Red
            exit 1
        }
        try {
            $res = Invoke-WebRequest -Uri "http://localhost:5173/" -UseBasicParsing -TimeoutSec 2
            if ($res.StatusCode -eq 200) {
                $frontendReady = $true
                break
            }
        } catch {
            Start-Sleep -Milliseconds 500
        }
    }

    if (-not $frontendReady) {
        Write-Host "[ERROR] Frontend did not respond on http://localhost:5173 within 15 seconds." -ForegroundColor Red
        exit 1
    }

    Write-Host ""
    Write-Host "TrancheWise is running!" -ForegroundColor Green
    Write-Host "  Frontend: http://localhost:5173" -ForegroundColor White
    Write-Host "  Backend:  http://127.0.0.1:8000" -ForegroundColor White
    Write-Host "Press Ctrl+C to stop both servers." -ForegroundColor Yellow

    # Monitor both processes until Ctrl+C or one exits unexpectedly
    while ($true) {
        if ($backendProc.HasExited) {
            Write-Host "[ERROR] Backend process stopped unexpectedly (exit code $($backendProc.ExitCode))." -ForegroundColor Red
            break
        }
        if ($frontendProc.HasExited) {
            Write-Host "[ERROR] Frontend process stopped unexpectedly (exit code $($frontendProc.ExitCode))." -ForegroundColor Red
            break
        }
        Start-Sleep -Seconds 1
    }
}
finally {
    Write-Host ""
    Write-Host "Stopping TrancheWise servers..." -ForegroundColor Yellow
    if ($frontendProc -and -not $frontendProc.HasExited) {
        Stop-Process -Id $frontendProc.Id -Force -ErrorAction SilentlyContinue
        # Also stop child node processes spawned by npm run dev on port 5173
        Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue | ForEach-Object {
            Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue
        }
    }
    if ($backendProc -and -not $backendProc.HasExited) {
        Stop-Process -Id $backendProc.Id -Force -ErrorAction SilentlyContinue
    }
    Write-Host "Stopped." -ForegroundColor Green
}
