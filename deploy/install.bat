@echo off
rem Installs the Clinic Calling System (installer build): for one PC, or as the main PC
rem of several PCs that share a queue. It asks which.
rem Double-click this file. Needs no administrator rights.
rem - Next to the app files (ZIP / USB): installs from this folder, no internet needed.
rem - On its own (downloaded alone): downloads the latest version from GitHub first.
setlocal
cd /d "%~dp0"
title Clinic Calling System - install

set "PS1=%~dp0install.ps1"
if not exist "%PS1%" (
    echo Downloading the installer script...
    set "PS1=%TEMP%\ClinicCalling-install.ps1"
    powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri 'https://spd3ictpro.github.io/clinic-announcer-system/deploy/install.ps1' -OutFile '%TEMP%\ClinicCalling-install.ps1'"
    if errorlevel 1 (
        echo.
        echo Could not download the installer. Check the internet connection,
        echo or download the ZIP from the install page and run install.bat from the extracted "deploy" folder.
        pause
        exit /b 1
    )
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%PS1%" %*
if errorlevel 1 (
    echo.
    echo Installation did not finish. Details: %LOCALAPPDATA%\ClinicCalling\install.log
)
echo.
pause
