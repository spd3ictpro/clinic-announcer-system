@echo off
rem Removes the Clinic Calling System (asks before deleting saved patient data).
setlocal
cd /d "%~dp0"
title Clinic Calling System - uninstall
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0uninstall.ps1" %*
echo.
pause
