@echo off
rem ASK Kiosk v2 Windows Agent Launcher
rem Fill in the values from your operator dashboard.

set BACKEND_URL=https://api.askkiosk.com
set KIOSK_ID=paste-your-kiosk-uuid-here
set KIOSK_KEY=paste-the-kiosk-key-shown-once-after-creating-the-kiosk
set PRINTER_NAME=HP Smart Tank 589
set POLL_MS=3000

cd /d %~dp0
node agent.js
pause
