@echo off
cd /d "%~dp0"
call npm.cmd run build
if errorlevel 1 (pause & exit /b 1)
set ASTRAL_SERVE_UI=1
start "Astral background service" /min node bridge\server.mjs
timeout /t 3 /nobreak >nul
start "" http://127.0.0.1:7820/
