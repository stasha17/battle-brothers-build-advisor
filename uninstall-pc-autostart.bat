@echo off
title Disable Battle Brothers Build Advisor Auto-Start on PC
set "STARTUP=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "SHORTCUT=%STARTUP%\BattleBrothersBuildAdvisor.lnk"
set "OLD_SHORTCUT=%STARTUP%\BattleBrothersBuildAdvisorWatcher.lnk"
if exist "%SHORTCUT%" del /f /q "%SHORTCUT%"
if exist "%OLD_SHORTCUT%" del /f /q "%OLD_SHORTCUT%"
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='powershell.exe'\" | Where-Object { $_.ProcessId -ne $PID -and ($_.CommandLine -match '-File\s+.*bb-autowatcher\.ps1' -or $_.CommandLine -match '-File\s+.*bb-bro-builder.*server\.ps1') } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }" >nul 2>&1
echo.
echo Removed Battle Brothers Build Advisor from Windows Startup and stopped any running background instance.
echo.
pause
