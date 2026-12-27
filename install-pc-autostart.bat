@echo off
title Enable Battle Brothers Build Advisor at Windows Login
set "APP_DIR=%~dp0"
set "SERVER=%APP_DIR%server.ps1"
set "PORT=8766"
set "STARTUP=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "OLD_SHORTCUT=%STARTUP%\BattleBrothersBuildAdvisorWatcher.lnk"
set "SHORTCUT=%STARTUP%\BattleBrothersBuildAdvisor.lnk"

:: Remove legacy polling watcher shortcut & stop any running watcher process
if exist "%OLD_SHORTCUT%" del /f /q "%OLD_SHORTCUT%"
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='powershell.exe'\" | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -match '-File\s+.*bb-autowatcher\.ps1' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }" >nul 2>&1

:: Create Windows Startup shortcut running server.ps1 silently (~0%% idle CPU, 0 AI tokens)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $sc = $ws.CreateShortcut('%SHORTCUT%'); $sc.TargetPath = 'powershell.exe'; $sc.Arguments = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"%SERVER%\" -Port %PORT%'; $sc.WorkingDirectory = '%APP_DIR%'; $sc.WindowStyle = 7; $sc.Description = 'Battle Brothers Build Advisor local server (silent, 0%% idle CPU)'; $sc.Save()"

:: Start server right now if not already listening on port 8766
powershell -NoProfile -Command "$t = New-Object System.Net.Sockets.TcpClient; try { $t.Connect('127.0.0.1', %PORT%); $t.Close(); exit 0 } catch { exit 1 }"
if %errorLevel% neq 0 (
    powershell -NoProfile -Command "Start-Process powershell -WindowStyle Hidden -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File','%SERVER%','-Port','%PORT%'"
)

echo.
echo SUCCESS! Battle Brothers Build Advisor now starts silently at Windows login
echo (~0%% idle CPU, ~30 MB RAM, 0 AI tokens, single-instance safe).
echo.
echo Just launch Battle Brothers normally from Steam — your bookmark, tablet,
echo phone, and Steam Deck relay will always be ready automatically!
echo.
pause
