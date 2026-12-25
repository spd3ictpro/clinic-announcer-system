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
.PARAMETER Mode         Single: this PC only, runs from files. Shared: this is the main PC that holds one queue
                        for several staff PCs. Asked when left out; an update keeps what was installed.
.PARAMETER Port         Shared: the port the other PCs connect to (default 8080).
.PARAMETER NoFirewall   Shared: do not add the Windows Firewall rule (used for testing).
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
    [ValidateSet('Single', 'Shared')][string]$Mode,
    [int]$Port,
    [switch]$NoFirewall,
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

# Shared queue: a small copy of Python from python.org runs server.py
$PyName     = 'python-3.13.14-embed-amd64'
$PyUrl      = "https://www.python.org/ftp/python/3.13.14/$PyName.zip"
$PySha256   = '90b4e5b9898b72d744650524bff92377c367f44bd5fbd09e3148656c080ad907'
$PyDir      = Join-Path $InstallDir 'python'
$ServerDir  = Join-Path $DataRoot 'server'             # the queue database
$ServerInfo = Join-Path $InstallDir 'server.json'      # only there when installed as Shared
$RuleName   = 'Clinic Calling System (shared queue)'
$ServerLnk  = 'Clinic Calling Server.lnk'
$DisplayLnk = 'Clinic Patient Display.lnk'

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

# Only the server this installer started: the Python inside the app folder
function Stop-ClinicServer {
    $exe = Join-Path $PyDir 'pythonw.exe'
    $running = @(Get-CimInstance Win32_Process -Filter "Name = 'pythonw.exe'" | Where-Object { $_.ExecutablePath -eq $exe })
    foreach ($p in $running) {
        Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
        Wait-Process -Id $p.ProcessId -Timeout 10 -ErrorAction SilentlyContinue
    }
}

function Test-PortInUse([int]$p) {
    return [bool](Get-NetTCPConnection -State Listen -LocalPort $p -ErrorAction SilentlyContinue)
}

function Install-Python([string]$source) {
    if ((Test-Path (Join-Path $PyDir 'pythonw.exe')) -and (Test-Path (Join-Path $PyDir "$PyName.txt"))) { return }
    # For a PC without internet: put the ZIP from python.org in the deploy folder
    $zip = @((Join-Path $source "deploy\$PyName.zip"), (Join-Path $PSScriptRoot "$PyName.zip")) |
        Where-Object { Test-Path $_ } | Select-Object -First 1
    $downloaded = $null
    if (-not $zip) {
        Log 'Downloading Python for the shared queue (11 MB, once)...'
        $downloaded = Join-Path ([IO.Path]::GetTempPath()) ("$PyName-" + [guid]::NewGuid().ToString('N') + '.zip')
        try { Invoke-WebRequest -Uri $PyUrl -OutFile $downloaded -UseBasicParsing }
        catch {
            Log "Download failed: $($_.Exception.Message)"
            throw "Could not download Python. Connect to the internet, or download $PyUrl on another PC and put it in the deploy folder."
        }
        $zip = $downloaded
    }
    try {
        if ((Get-FileHash -Algorithm SHA256 -LiteralPath $zip).Hash -ne $PySha256) { throw "The Python download is damaged or not the expected file: $zip" }
        if (Test-Path $PyDir) { Remove-Item -Recurse -Force $PyDir }
        Expand-Archive -Path $zip -DestinationPath $PyDir -Force
        Set-Content -Path (Join-Path $PyDir "$PyName.txt") -Value $PyUrl
    } finally {
        if ($downloaded) { Remove-Item -Force -ErrorAction SilentlyContinue $downloaded }
    }
}

# Lets the PCs on the same network reach the server. Needs administrator rights, so Windows asks.
function Add-ServerFirewallRule([int]$p) {
    $exe = Join-Path $PyDir 'pythonw.exe'
    $rule = Get-NetFirewallRule -DisplayName $RuleName -ErrorAction SilentlyContinue
    if ($rule -and ($rule | Get-NetFirewallPortFilter).LocalPort -eq "$p" -and ($rule | Get-NetFirewallApplicationFilter).Program -eq $exe) { return $true }
    $q = { param($s) "'" + $s.Replace("'", "''") + "'" }
    $command = "Remove-NetFirewallRule -DisplayName $(& $q $RuleName) -ErrorAction SilentlyContinue; " +
        "New-NetFirewallRule -DisplayName $(& $q $RuleName) -Direction Inbound -Action Allow -Protocol TCP -LocalPort $p " +
        "-Program $(& $q $exe) -Profile Private,Domain -RemoteAddress LocalSubnet -ErrorAction Stop"
    $encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($command))
    Write-Host 'Windows will ask for permission to let the other staff PCs connect. Choose Yes.' -ForegroundColor Yellow
    try {
        $admin = Start-Process powershell -Verb RunAs -Wait -PassThru -WindowStyle Hidden -ArgumentList '-NoProfile', '-EncodedCommand', $encoded
        return ($admin.ExitCode -eq 0)
    } catch { return $false }
}

Write-Host ''
Write-Host "== $AppName - install ==" -ForegroundColor Cyan
Log "Install started (FromGitHub=$FromGitHub, InstallDir=$InstallDir)"

# ---- 0. This PC only, or the main PC of a shared queue ----
$installed = $null
if (Test-Path $ServerInfo) { $installed = Get-Content -Raw $ServerInfo | ConvertFrom-Json }
if (-not $Mode) {
    $choice = $(if ($installed) { 'Shared' } else { 'Single' })
    if (-not $Update) {
        Write-Host ''
        Write-Host '  1  This PC only (works without internet)'
        Write-Host '  2  Main PC for several staff PCs (shared queue on the clinic network)'
        Write-Host ''
        $default = $(if ($installed) { '2' } else { '1' })
        try { $answer = Read-Host "Choose 1 or 2 (Enter = $default)" } catch { $answer = '' }
        if (-not $answer) { $answer = $default }
        $choice = $(if ($answer.Trim() -eq '2') { 'Shared' } else { 'Single' })
    }
    $Mode = $choice
}
$shared = $Mode -eq 'Shared'
if (-not $Port) { $Port = $(if ($installed) { [int]$installed.port } else { 8080 }) }
Log "Mode: $Mode"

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
$files = 'index.html', 'settings.html', 'display.html', 'style.css', 'display.css', 'shared.js', 'script.js', 'display.js', 'speaker.html', 'sw.js', 'manifest.json'
if ($shared) { $files += 'server.py', 'shared.py' }
Stop-ClinicServer
if ($shared -and (Test-PortInUse $Port)) {
    throw "Port $Port is used by another program on this PC. Close it (for example start.bat), or install again with -Port 8090."
}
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

# ---- Shared queue: Python, permission for the other PCs, then start the server ----
$serverExe  = Join-Path $PyDir 'pythonw.exe'
$serverArgs = '"{0}" --shared --port {1} --data "{2}"' -f (Join-Path $InstallDir 'server.py'), $Port, $ServerDir
$firewallOk = $true
$addresses = @()
if ($shared) {
    Install-Python $srcDir
    Set-Content -Path $ServerInfo -Encoding UTF8 -Value (ConvertTo-Json @{ port = $Port })
    if (-not $NoFirewall) { $firewallOk = Add-ServerFirewallRule $Port }
    Start-Process -FilePath $serverExe -ArgumentList $serverArgs -WorkingDirectory $InstallDir
    $up = $false
    foreach ($i in 1..40) {
        try { $addresses = @((Invoke-RestMethod "http://127.0.0.1:$Port/api/info" -TimeoutSec 2).addresses); $up = $true; break }
        catch { Start-Sleep -Milliseconds 250 }
    }
    if (-not $up) { throw "The shared queue did not start. Details: $(Join-Path $ServerDir 'server.log')" }
    Log "Shared queue started on port $Port"
} else {
    foreach ($f in 'server.py', 'shared.py', 'server.json') { Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $InstallDir $f) }
    if (Test-Path $PyDir) { Remove-Item -Recurse -Force $PyDir }
}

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

    $appUri = $(if ($shared) { "http://localhost:$Port/" } else { ([Uri](Join-Path $InstallDir 'index.html')).AbsoluteUri })
    $browserArgs = '--app={0} --user-data-dir="{1}" --no-first-run --no-default-browser-check'
    # The patient display may speak without a click first. Both shortcuts share one browser, so both need it.
    if ($shared) { $browserArgs += ' --autoplay-policy=no-user-gesture-required' }
    $displayArgs = $browserArgs -f "http://localhost:$Port/display.html", $ProfileDir
    $shortcutArgs = $browserArgs -f $appUri, $ProfileDir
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

    # Shared queue: the display on the Desktop, and the server when Windows starts
    if ($ShortcutDir) { $displayTo = $startTo = $ShortcutDir }
    else { $displayTo = [Environment]::GetFolderPath('Desktop'); $startTo = [Environment]::GetFolderPath('Startup') }
    $displayLink = Join-Path $displayTo $DisplayLnk
    $serverLink = Join-Path $startTo $ServerLnk
    if ($shared) {
        New-AppShortcut $displayLink $browser $displayArgs $icoPath $InstallDir
        New-AppShortcut $serverLink $serverExe $serverArgs $icoPath $InstallDir
        Log "Shortcuts: $displayLink, $serverLink"
    } else {
        Remove-Item -Force -ErrorAction SilentlyContinue $displayLink, $serverLink
    }
}

if ($tempDir) { Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $tempDir }

Write-Host ''
Write-Host ($(if ($Update) { 'Updated.' } else { 'Installed.' })) -ForegroundColor Green
Write-Host "  App folder : $InstallDir"
Write-Host "  Your data  : $(if ($shared) { $ServerDir } else { $ProfileDir }) (kept when you update)"
Write-Host "  Open it from the '$AppName' shortcut on the Desktop or Start Menu."
if ($shared) {
    Write-Host ''
    Write-Host 'Shared queue' -ForegroundColor Cyan
    Write-Host "  1. On this PC, open 'Clinic Patient Display' and drag it to the TV. It makes the sound."
    Write-Host '  2. On the other staff PCs, open this address in Chrome:'
    foreach ($a in $addresses) { Write-Host "       $a" -ForegroundColor Green }
    Write-Host '  Keep this PC on and signed in. Ask your IT to give it a fixed network address.'
    Write-Host '  There is no password: use the staff network only, not the patient Wi-Fi.'
    if (-not $firewallOk) {
        Write-Host '  The firewall permission was not given, so other PCs cannot connect. Run this installer again and choose Yes.' -ForegroundColor Red
        Log 'Firewall rule not added'
    }
    if (@(Get-NetConnectionProfile -ErrorAction SilentlyContinue | Where-Object { $_.NetworkCategory -eq 'Public' }).Count) {
        Write-Host '  Windows treats this network as Public, which blocks the other PCs. If this is the staff network, set it' -ForegroundColor Red
        Write-Host '  to Private: Windows Settings > Network & internet > (your network) > Private network.' -ForegroundColor Red
    }
}
Write-Host ''
Write-Host 'Voice: queue numbers and common rooms use the recorded Malay voice, included in the app.' -ForegroundColor Yellow
Write-Host '  To announce patient names, add the Malay voice once (Windows Settings > Time & language >'
Write-Host '  Language & region > Malay > Text-to-speech). Open the app > Settings to check.'
Log 'Install finished'
