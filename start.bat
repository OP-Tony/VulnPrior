@echo off
setlocal EnableExtensions

title VulnPrior-Web Launcher
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
set "FRONTEND=%ROOT%\frontend"

echo ========================================================
echo   VulnPrior-Web - One-Click Local Launcher
echo ========================================================
echo Project root: "%ROOT%"
echo.

where python >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Python was not found in PATH. Install Python 3.11+ and retry.
  pause
  exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js was not found in PATH. Install Node.js 18+ and retry.
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo [ERROR] npm was not found in PATH. Install Node.js / npm and retry.
  pause
  exit /b 1
)

if not exist "%FRONTEND%\node_modules" (
  echo [SETUP] Installing frontend dependencies...
  pushd "%FRONTEND%"
  call npm install
  if errorlevel 1 (
    popd
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
  popd
)

echo [1/2] Starting FastAPI backend on http://127.0.0.1:8000 ...
start "VulnPrior Backend (8000)" /D "%ROOT%" cmd /k "python -m uvicorn src.api.main:app --reload --host 127.0.0.1 --port 8000"

echo [2/2] Starting Next.js frontend on http://localhost:3000 ...
start "VulnPrior Frontend (3000)" /D "%FRONTEND%" cmd /k "npm run dev"

echo.
echo Waiting for servers to initialize...
timeout /t 5 /nobreak >nul

echo Opening browser tabs...
start "" "http://localhost:3000"
start "" "http://127.0.0.1:8000/docs"

echo.
echo ========================================================
echo   VulnPrior-Web is launching!
echo   - Frontend Dashboard : http://localhost:3000
echo   - Backend API Docs   : http://127.0.0.1:8000/docs
echo   - Health Check       : http://127.0.0.1:8000/health
echo.
echo   To stop both servers, close the two server windows
echo   (or press Ctrl+C inside each window).
echo ========================================================
echo.
pause
