@echo off
rem Claude Village - start server in a minimized window
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js not found. Please install Node.js first.
  pause
  exit /b 1
)
start "claude-village server" /min node --max-old-space-size=48 "%~dp0server\server.js"
