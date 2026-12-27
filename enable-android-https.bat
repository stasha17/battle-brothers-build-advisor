@echo off
title Enable Tailscale Funnel HTTPS for Android App (Port 8443)
echo Configuring Tailscale Funnel HTTPS on port 8443 -^> http://127.0.0.1:8766 ...
echo (Uses port 8443 so it does NOT collide with any existing service on port 443.)
echo.
tailscale funnel --bg --https=8443 http://127.0.0.1:8766
echo.
echo Current Tailscale Funnel status:
tailscale funnel status
echo.
echo Open the https://^<your-device^>.ts.net:8443/ URL shown above on your phone or tablet
echo to install as a fullscreen Android PWA.
echo TIP: Add that URL to data\local-config.json as "tailscaleHttpsUrl" so it appears in the Connect modal.
echo.
pause
