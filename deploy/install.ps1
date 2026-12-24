<#
.SYNOPSIS
  Installs the Clinic Calling System on this Windows PC so it runs without internet.

.DESCRIPTION
  Copies the app to %LOCALAPPDATA%\Programs\ClinicCalling (no administrator rights needed) and creates
  Desktop and Start Menu shortcuts that open it in its own Google Chrome window (Microsoft Edge if Chrome
  is not installed). Patient data is kept in a separate browser profile under %LOCALAPPDATA%\ClinicCalling,
  so re-installing or updating never touches it.

  Where the app files come from:
    1. the folder this script is in (or its parent) - the ZIP / USB case, works with no internet
    2. GitHub (latest main branch ZIP) - when no app files are found, or with -FromGitHub

.PARAMETER FromGitHub   Download the latest version from GitHub instead of using local files.
.PARAMETER Source       Folder that contains index.html (overrides the automatic search).
.PARAMETER InstallDir   Where to install (default %LOCALAPPDATA%\Programs\ClinicCalling).
.PARAMETER NoShortcuts  Do not create shortcuts (used for testing).
.PARAMETER ShortcutDir  Put the shortcut(s) in this folder instead of Desktop/Start Menu (used for testing).
.PARAMETER Autostart    Also start the app when Windows starts.
.PARAMETER Update       Same as a normal install; only changes the wording of the summary.
#>
[CmdletBinding()]
param(
    [switch]$FromGitHub,
    [string]$Source,
    [string]$InstallDir,
    [switch]$NoShortcuts,
    [string]$ShortcutDir,
    [switch]$Autostart,
    [switch]$Update
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch { }

$AppName   = 'Clinic Calling System'
$Repo      = 'spd3ictpro/clinic-announcer-system'
$ZipUrl    = "https://github.com/$Repo/archive/refs/heads/main.zip"
$DataRoot  = Join-Path $env:LOCALAPPDATA 'ClinicCalling'
$ProfileDir = Join-Path $DataRoot 'profile'
if (-not $InstallDir) { $InstallDir = Join-Path $env:LOCALAPPDATA 'Programs\ClinicCalling' }
$LogFile   = Join-Path $DataRoot 'install.log'

New-Item -ItemType Directory -Force -Path $DataRoot | Out-Null
function Log([string]$m) {
    $line = '{0:yyyy-MM-dd HH:mm:ss}  {1}' -f (Get-Date), $m
    Add-Content -Path $LogFile -Value $line -Encoding UTF8
    Write-Host $m
}

function Test-AppFolder([string]$p) {
    return ($p -and (Test-Path (Join-Path $p 'index.html')) -and (Test-Path (Join-Path $p 'script.js')))
}

function Find-Chrome {
    $keys = @(
        'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe',
        'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe',
        'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe'
    )
    foreach ($k in $keys) {
        try {
            $v = (Get-ItemProperty -Path $k -ErrorAction Stop).'(default)'
            if ($v -and (Test-Path $v)) { return $v }
        } catch { }
    }
    $paths = @(
        (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
        (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe'),
        (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe')
    )
    foreach ($p in $paths) { if ($p -and (Test-Path $p)) { return $p } }
    return $null
}

function Find-Edge {
    $paths = @(
        (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'),
        (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe')
    )
    foreach ($p in $paths) { if ($p -and (Test-Path $p)) { return $p } }
    return $null
}

# Writes a Windows .ico that wraps a PNG (supported by Windows Vista and later)
function New-IconFromPng([string]$png, [string]$ico) {
    $bytes = [IO.File]::ReadAllBytes($png)
    $ms = New-Object IO.MemoryStream
    $bw = New-Object IO.BinaryWriter($ms)
    $bw.Write([UInt16]0); $bw.Write([UInt16]1); $bw.Write([UInt16]1)       # header: 1 image
    $bw.Write([byte]0); $bw.Write([byte]0); $bw.Write([byte]0); $bw.Write([byte]0)  # 256x256
    $bw.Write([UInt16]1); $bw.Write([UInt16]32)                             # planes, bits
    $bw.Write([UInt32]$bytes.Length); $bw.Write([UInt32]22)                 # size, offset
    $bw.Write($bytes)
    $bw.Flush()
    [IO.File]::WriteAllBytes($ico, $ms.ToArray())
}

function New-AppShortcut([string]$lnk, [string]$target, [string]$arguments, [string]$icon, [string]$workDir) {
    $shell = New-Object -ComObject WScript.Shell
    $s = $shell.CreateShortcut($lnk)
    $s.TargetPath = $target
    $s.Arguments = $arguments
    $s.WorkingDirectory = $workDir
    $s.Description = $AppName
    if ($icon -and (Test-Path $icon)) { $s.IconLocation = $icon }
    $s.Save()
}

Write-Host ''
Write-Host "== $AppName - offline install ==" -ForegroundColor Cyan
Log "Install started (FromGitHub=$FromGitHub, InstallDir=$InstallDir)"

# ---- 1. Find the app files ----
$tempDir = $null
$srcDir = $null
if (-not $FromGitHub) {
    $candidates = @($Source, $PSScriptRoot, (Split-Path -Parent $PSScriptRoot)) | Where-Object { $_ }
    foreach ($c in $candidates) { if (Test-AppFolder $c) { $srcDir = $c; break } }
}
if (-not $srcDir) {
    Log "Downloading the latest version from GitHub ($Repo)..."
    $tempDir = Join-Path ([IO.Path]::GetTempPath()) ('ClinicCalling-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Force -Path $tempDir | Out-Null
    $zip = Join-Path $tempDir 'app.zip'
    try {
        Invoke-WebRequest -Uri $ZipUrl -OutFile $zip -UseBasicParsing
    } catch {
        Log "Download failed: $($_.Exception.Message)"
        throw "Could not download the app. Check the internet connection, or use the ZIP option and install from the extracted folder."
    }
    Expand-Archive -Path $zip -DestinationPath $tempDir -Force
    $root = Get-ChildItem -Path $tempDir -Directory | Where-Object { Test-AppFolder $_.FullName } | Select-Object -First 1
    if (-not $root) { throw 'The downloaded ZIP did not contain the app files.' }
    $srcDir = $root.FullName
}
Log "Using app files from: $srcDir"

# ---- 2. Copy the app (only the files the app needs) ----
$files = 'index.html', 'settings.html', 'display.html', 'style.css', 'display.css', 'script.js', 'display.js', 'sw.js', 'manifest.json'
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
foreach ($f in $files) {
    $from = Join-Path $srcDir $f
    if (-not (Test-Path $from)) { throw "Missing file in the source folder: $f" }
    Copy-Item -Path $from -Destination (Join-Path $InstallDir $f) -Force
}
$assetsTo = Join-Path $InstallDir 'assets'
if (Test-Path $assetsTo) { Remove-Item -Recurse -Force $assetsTo }
Copy-Item -Path (Join-Path $srcDir 'assets') -Destination $assetsTo -Recurse -Force
Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $assetsTo 'install-yasmin.bat')

# Mark this copy as the offline build (hides the online voice helper, shows the Windows voice help)
Set-Content -Path (Join-Path $InstallDir 'config.js') -Encoding UTF8 -Value @(
    '// Written by the offline installer.',
    'window.CLINIC_CONFIG = { offline: true };'
)
Set-Content -Path (Join-Path $InstallDir 'version.txt') -Encoding UTF8 -Value ("Installed {0:yyyy-MM-dd HH:mm}" -f (Get-Date))
Get-ChildItem -Path $InstallDir -Recurse -File | ForEach-Object { try { Unblock-File -Path $_.FullName } catch { } }
Log "Copied the app to: $InstallDir"

# ---- 3. Shortcuts ----
$browser = $null
if (-not $NoShortcuts) {
    $browser = Find-Chrome
    $browserName = 'Google Chrome'
    if (-not $browser) { $browser = Find-Edge; $browserName = 'Microsoft Edge' }
    if (-not $browser) {
        Log 'Neither Google Chrome nor Microsoft Edge was found. Install Chrome, then run this installer again.'
        throw 'No supported browser found (Google Chrome or Microsoft Edge).'
    }
    Log "Browser: $browserName ($browser)"

    $icoPath = Join-Path $assetsTo 'clinic.ico'
    try { New-IconFromPng (Join-Path $assetsTo 'icon.png') $icoPath } catch { $icoPath = $null }

    $appUri = ([Uri](Join-Path $InstallDir 'index.html')).AbsoluteUri
    $shortcutArgs = '--app={0} --user-data-dir="{1}" --no-first-run --no-default-browser-check' -f $appUri, $ProfileDir
    $name = "$AppName.lnk"

    if ($ShortcutDir) {
        New-Item -ItemType Directory -Force -Path $ShortcutDir | Out-Null
        $targets = @((Join-Path $ShortcutDir $name))
    } else {
        $targets = @(
            (Join-Path ([Environment]::GetFolderPath('Desktop')) $name),
            (Join-Path ([Environment]::GetFolderPath('Programs')) $name)
        )
        if ($Autostart) { $targets += (Join-Path ([Environment]::GetFolderPath('Startup')) $name) }
    }
    foreach ($lnk in $targets) {
        New-AppShortcut $lnk $browser $shortcutArgs $icoPath $InstallDir
        Log "Shortcut: $lnk"
    }
}

if ($tempDir) { Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $tempDir }

Write-Host ''
Write-Host ($(if ($Update) { 'Updated.' } else { 'Installed.' })) -ForegroundColor Green
Write-Host "  App folder : $InstallDir"
Write-Host "  Your data  : $ProfileDir (kept when you update)"
Write-Host "  Open it from the '$AppName' shortcut on the Desktop or Start Menu."
Write-Host ''
Write-Host 'Voice: queue numbers and common rooms use the recorded Malay voice, included in the app.' -ForegroundColor Yellow
Write-Host '  To announce patient names, add the Malay voice once (Windows Settings > Time & language >'
Write-Host '  Language & region > Malay > Text-to-speech). Open the app > Settings to check.'
Log 'Install finished'
