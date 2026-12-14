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

$name = "$AppName.lnk"
foreach ($dir in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'), [Environment]::GetFolderPath('Startup'))) {
    $lnk = Join-Path $dir $name
    if (Test-Path $lnk) { Remove-Item -Force $lnk; Write-Host "Removed shortcut: $lnk" }
}

if (Test-Path $InstallDir) { Remove-Item -Recurse -Force $InstallDir; Write-Host "Removed: $InstallDir" }

$profileDir = Join-Path $DataRoot 'profile'
if (Test-Path $profileDir) {
    $delete = $false
    if ($DeleteData) { $delete = $true }
    elseif (-not $KeepData) {
        $answer = Read-Host 'Also delete the saved patient data and settings? (y/N)'
        $delete = ($answer -match '^[yY]')
    }
    if ($delete) { Remove-Item -Recurse -Force $DataRoot; Write-Host 'Deleted the saved data.' }
    else { Write-Host "Kept the saved data in $DataRoot" }
}
if ((Test-Path $DataRoot) -and -not (Test-Path $profileDir)) { Remove-Item -Recurse -Force $DataRoot }   # only the install log is left
Write-Host 'Done.' -ForegroundColor Green
