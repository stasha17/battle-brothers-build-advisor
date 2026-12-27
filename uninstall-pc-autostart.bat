@echo off
title Disable Battle Brothers Auto-Launch on PC
set "SHORTCUT=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\BattleBrothersBuildAdvisorWatcher.lnk"
if exist "%SHORTCUT%" del /f /q "%SHORTCUT%"
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*bb-autowatcher.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"
echo.
echo Removed Battle Brothers auto-launch watcher from Windows Startup.
echo.
pause
