@echo off
title Enable Battle Brothers Auto-Launch on PC
set "APP_DIR=%~dp0"
set "WATCHER=%APP_DIR%bb-autowatcher.ps1"
set "SHORTCUT=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\BattleBrothersBuildAdvisorWatcher.lnk"

powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $sc = $ws.CreateShortcut('%SHORTCUT%'); $sc.TargetPath = 'powershell.exe'; $sc.Arguments = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"%WATCHER%\"'; $sc.WorkingDirectory = '%APP_DIR%'; $sc.Description = 'Auto-start Battle Brothers Build Advisor when BattleBrothers.exe launches'; $sc.Save()"

:: Start watcher immediately so it works right now without rebooting
powershell -NoProfile -Command "Start-Process powershell -WindowStyle Hidden -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File','%WATCHER%'"

echo.
echo SUCCESS! Whenever you launch Battle Brothers on your PC (from Steam or anywhere),
echo the Build Advisor server will automatically start in the background!
echo.
pause
