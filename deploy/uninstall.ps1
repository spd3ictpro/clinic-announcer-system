<#
.SYNOPSIS
  Removes the Clinic Calling System installed by install.ps1.
.PARAMETER KeepData   Keep the saved patient data (browser profile) without asking.
.PARAMETER DeleteData Delete the saved patient data without asking.
.PARAMETER InstallDir Where it was installed (default %LOCALAPPDATA%\Programs\ClinicCalling).
#>
[CmdletBinding()]
param(
    [switch]$KeepData,
    [switch]$DeleteData,
    [string]$InstallDir
)

$ErrorActionPreference = 'Stop'
$AppName  = 'Clinic Calling System'
$DataRoot = Join-Path $env:LOCALAPPDATA 'ClinicCalling'
if (-not $InstallDir) { $InstallDir = Join-Path $env:LOCALAPPDATA 'Programs\ClinicCalling' }

Write-Host "== $AppName - uninstall ==" -ForegroundColor Cyan

# Shared queue: stop its server (only the one in the app folder) and remove its firewall rule
$serverExe = Join-Path $InstallDir 'python\pythonw.exe'
Get-CimInstance Win32_Process -Filter "Name = 'pythonw.exe'" | Where-Object { $_.ExecutablePath -eq $serverExe } | ForEach-Object {
    Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
    Wait-Process -Id $_.ProcessId -Timeout 10 -ErrorAction SilentlyContinue
}
$ruleName = 'Clinic Calling System (shared queue)'
$rule = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
if ($rule -and ($rule | Get-NetFirewallApplicationFilter).Program -eq $serverExe) {
    Write-Host 'Windows will ask for permission to remove the firewall rule.'
    try { Start-Process powershell -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile', '-Command', "Remove-NetFirewallRule -DisplayName '$ruleName'" }
    catch { Write-Host "The firewall rule '$ruleName' was not removed." -ForegroundColor Yellow }
}

foreach ($dir in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'), [Environment]::GetFolderPath('Startup'))) {
    foreach ($name in "$AppName.lnk", 'Clinic Patient Display.lnk', 'Clinic Calling Server.lnk') {
        $lnk = Join-Path $dir $name
        if (Test-Path $lnk) { Remove-Item -Force $lnk; Write-Host "Removed shortcut: $lnk" }
    }
}

if (Test-Path $InstallDir) { Remove-Item -Recurse -Force $InstallDir; Write-Host "Removed: $InstallDir" }

$profileDir = Join-Path $DataRoot 'profile'
$serverDir = Join-Path $DataRoot 'server'
if ((Test-Path $profileDir) -or (Test-Path $serverDir)) {
    $delete = $false
    if ($DeleteData) { $delete = $true }
    elseif (-not $KeepData) {
        $answer = Read-Host 'Also delete the saved patient data and settings? (y/N)'
        $delete = ($answer -match '^[yY]')
    }
    if ($delete) { Remove-Item -Recurse -Force $DataRoot; Write-Host 'Deleted the saved data.' }
    else { Write-Host "Kept the saved data in $DataRoot" }
}
if ((Test-Path $DataRoot) -and -not (Test-Path $profileDir) -and -not (Test-Path $serverDir)) { Remove-Item -Recurse -Force $DataRoot }   # only the install log is left
Write-Host 'Done.' -ForegroundColor Green
