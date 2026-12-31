Write-Host "Starting TrancheWise Backend (FastAPI on :8000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\backend'; .\.venv\Scripts\uvicorn.exe main:app --host 127.0.0.1 --port 8000 --reload"

Write-Host "Starting TrancheWise Frontend (Vite on :5173)..." -ForegroundColor Magenta
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\frontend'; npm run dev -- --port 5173"

Write-Host "TrancheWise will be available at http://localhost:5173" -ForegroundColor Green
