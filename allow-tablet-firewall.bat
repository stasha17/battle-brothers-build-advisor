@echo off
title Allow Battle Brothers Build Advisor on Wi-Fi (TCP 8766)
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo Requesting Administrator permission to add Windows Firewall rule...
    powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

echo Adding Windows Defender Firewall inbound rule for TCP port 8766...
netsh advfirewall firewall delete rule name="Battle Brothers Build Advisor (TCP 8766)" >nul 2>&1
netsh advfirewall firewall add rule name="Battle Brothers Build Advisor (TCP 8766)" dir=in action=allow protocol=TCP localport=8766 profile=private,domain
echo.
if %errorLevel% equ 0 (
    echo SUCCESS! Your tablet or phone can now open http://^<YOUR-PC-IP^>:8766/ on your home Wi-Fi.
) else (
    echo FAILED to add firewall rule. Check the message above.
)
echo.
pause
