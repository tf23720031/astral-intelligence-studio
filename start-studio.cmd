@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Please install Node.js first.& pause & exit /b 1)
if not exist node_modules\vite\package.json (
  call npm.cmd ci
  if errorlevel 1 goto fail
)
call npm.cmd run build
if errorlevel 1 goto fail
if not exist desktop\node_modules\electron\dist\electron.exe (
  call npm.cmd install --prefix desktop --no-audit --no-fund
  if errorlevel 1 goto fail
)
start "" "%~dp0desktop\node_modules\electron\dist\electron.exe" "%~dp0desktop"
exit /b 0
:fail
echo Startup failed. Review the messages above.
pause
exit /b 1
