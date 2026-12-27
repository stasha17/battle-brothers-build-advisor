@echo off
title Battle Brothers AI Launcher
set "APP_DIR=%~dp0"
set "PORT=8766"
set "SILENT=0"
if /I "%~1"=="--silent" set "SILENT=1"

:: Check if server is already listening on port 8766
powershell -NoProfile -Command "$t = New-Object System.Net.Sockets.TcpClient; try { $t.Connect('127.0.0.1', %PORT%); $t.Close(); exit 0 } catch { exit 1 }"
if %errorLevel%==0 (
    set "ALREADY_RUNNING=1"
) else (
    set "ALREADY_RUNNING=0"
    powershell -NoProfile -Command "Start-Process powershell -WindowStyle Hidden -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File','%APP_DIR%server.ps1','-Port','%PORT%'"
    timeout /t 2 /nobreak >nul
)

if "%SILENT%"=="1" exit /b 0

echo ========================================================
echo   Battle Brothers Build Advisor + Game Launcher
echo ========================================================
if "%ALREADY_RUNNING%"=="1" (
    echo   Advisor server is already running on port %PORT%.
) else (
    echo   Advisor server started cleanly in the background!
)
echo.
echo   PC Browser:     http://127.0.0.1:%PORT%/
echo   Tablet / Wi-Fi: http://^<YOUR-PC-LAN-IP^>:%PORT%/ (exact URL shown in server window or Connect modal)
echo   Optional HTTPS: Configure Tailscale Funnel via enable-android-https.bat
echo.

:: Never double-launch Battle Brothers if it is already running
powershell -NoProfile -Command "if (Get-Process -Name 'BattleBrothers' -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if %errorLevel%==0 (
    echo   Battle Brothers is already running - skipping game launch.
) else (
    echo   Launching Battle Brothers via Steam...
    start "" "steam://rungameid/365360"
)
timeout /t 4 >nul
