@echo off
title Samvad India - keep this window open
cd /d "%~dp0"
start "" /b cmd /c "ping -n 3 127.0.0.1 >nul & start http://localhost:4750"
node server.js
pause
