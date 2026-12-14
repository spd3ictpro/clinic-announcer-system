@echo off
rem Updates the Clinic Calling System to the latest version from GitHub (needs internet).
rem Your saved patient data is not touched.
setlocal
cd /d "%~dp0"
title Clinic Calling System - update
set "PS1=%~dp0install.ps1"
if not exist "%PS1%" (
    set "PS1=%TEMP%\ClinicCalling-install.ps1"
    powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri 'https://spd3ictpro.github.io/clinic-announcer-system/deploy/install.ps1' -OutFile '%TEMP%\ClinicCalling-install.ps1'"
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%PS1%" -FromGitHub -Update
echo.
pause
