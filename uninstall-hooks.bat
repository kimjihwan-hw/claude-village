@echo off
rem Claude Village - remove only the Claude Village hooks from %USERPROFILE%\.claude\settings.json
cd /d "%~dp0"
node "%~dp0scripts\install-hooks.js" --remove
pause
