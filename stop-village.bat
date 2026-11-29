@echo off
rem Claude Village - stop server
set "PIDFILE=%USERPROFILE%\.claude-village\server.pid"
set "SYS=%SystemRoot%\System32"
if not exist "%PIDFILE%" (
  echo Claude Village server is not running.
  "%SYS%\timeout.exe" /t 2 >nul 2>nul
  exit /b 0
)
set /p VPID=<"%PIDFILE%"
"%SYS%\tasklist.exe" /FI "PID eq %VPID%" /FI "IMAGENAME eq node.exe" /NH | "%SYS%\find.exe" /I "node.exe" >nul
if not errorlevel 1 "%SYS%\taskkill.exe" /PID %VPID% /F >nul
del "%PIDFILE%" >nul 2>nul
echo Claude Village server stopped.
"%SYS%\timeout.exe" /t 2 >nul 2>nul
