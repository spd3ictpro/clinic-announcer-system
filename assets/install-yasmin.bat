@echo off
rem ==========================================================================
rem  Install the Microsoft Malay voices (Yasmin and Osman) into Windows
rem
rem  Uses NaturalVoiceSAPIAdapter (https://github.com/gexgd0419/NaturalVoiceSAPIAdapter),
rem  a free, unofficial add-on that makes Microsoft Edge's online voices
rem  available to Windows programs, including Firefox and Chrome.
rem
rem  What this script does:
rem    1. Downloads NaturalVoiceSAPIAdapter v0.2.11 from GitHub and checks
rem       that the file matches the known checksum.
rem    2. Unpacks it to %LOCALAPPDATA%\Programs\NaturalVoiceSAPIAdapter
rem    3. Turns on Malay (ms-MY) voices for the current Windows user.
rem    4. Opens the adapter's installer: click "Install" for both 32-bit and
rem       64-bit (Windows will ask for administrator permission).
rem ==========================================================================
title Install Yasmin and Osman Malay voices
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s = Get-Content -LiteralPath '%~f0' -Raw; Invoke-Expression $s.Substring($s.IndexOf('#PS' + 'START'))"
echo.
pause
exit /b

#PSSTART
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$version = 'v0.2.11'
$isArm = ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') -or ($env:PROCESSOR_ARCHITEW6432 -eq 'ARM64')
if ($isArm) {
    $zipName = "NaturalVoiceSAPIAdapter_${version}_ARM64.zip"
    $sha256  = '4C924250CBACACB0581CC842CA533C9063666418B2D90FA1F5EDAF0113519268'
} else {
    $zipName = "NaturalVoiceSAPIAdapter_${version}_x86_x64.zip"
    $sha256  = '01A0D38E4B42750AF3CBD82A120215C83BEA9A5B1AE133805E0F82819C911994'
}
$url        = "https://github.com/gexgd0419/NaturalVoiceSAPIAdapter/releases/download/$version/$zipName"
$installDir = Join-Path $env:LOCALAPPDATA 'Programs\NaturalVoiceSAPIAdapter'
$marker     = Join-Path $installDir 'installed-version.txt'

try {
    Write-Host ''
    Write-Host '=== Installing the Yasmin and Osman (Malay) voices for Windows ===' -ForegroundColor Cyan
    Write-Host ''

    $alreadyThere = (Test-Path $marker) -and ((Get-Content $marker -Raw).Trim() -eq $version)
    if ($alreadyThere) {
        Write-Host "[1/3] Adapter $version is already downloaded. Skipping download."
    } else {
        Write-Host "[1/3] Downloading $zipName (about 25 MB) ..."
        $zip = Join-Path $env:TEMP $zipName
        Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing

        $actual = (Get-FileHash -Path $zip -Algorithm SHA256).Hash
        if ($actual -ne $sha256) {
            Remove-Item $zip -Force
            throw "The downloaded file does not match the expected checksum. Nothing was installed."
        }

        Write-Host "      Unpacking to $installDir"
        Unblock-File -Path $zip
        New-Item -ItemType Directory -Force -Path $installDir | Out-Null
        Expand-Archive -Path $zip -DestinationPath $installDir -Force
        Remove-Item $zip -Force
        Set-Content -Path $marker -Value $version
    }

    Write-Host '[2/3] Turning on Malay (ms-MY) voices for this Windows user ...'
    $key = 'HKCU:\Software\NaturalVoiceSAPIAdapter\Enumerator'
    New-Item -Path $key -Force | Out-Null
    $current = (Get-ItemProperty -Path $key -Name EdgeVoiceLanguages -ErrorAction SilentlyContinue).EdgeVoiceLanguages
    if (-not $current) {
        # The adapter's default: the user's preferred languages plus English (US)
        $current = @((Get-WinUserLanguageList).LanguageTag) + 'en-US'
    }
    $languages = @($current) + 'ms-MY' | Where-Object { $_ } | Select-Object -Unique
    Set-ItemProperty -Path $key -Name EdgeVoiceLanguages -Value ([string[]]$languages) -Type MultiString
    Set-ItemProperty -Path $key -Name NoEdgeVoices -Value 0 -Type DWord
    Write-Host ("      Voice languages: " + ($languages -join ', '))

    Write-Host '[3/3] Opening the adapter installer ...'
    Start-Process -FilePath (Join-Path $installDir 'Installer.exe') -WorkingDirectory $installDir

    Write-Host ''
    Write-Host 'In the window that opens:' -ForegroundColor Yellow
    Write-Host '  1. Click "Install" for BOTH the 32-bit and 64-bit rows (allow the administrator prompt).'
    Write-Host '  2. Make sure "Enable Microsoft Edge online voices" is ticked.'
    Write-Host '  3. Close it, then fully close and reopen Firefox (or your browser).'
    Write-Host ''
    Write-Host 'The voices need an internet connection to speak.' -ForegroundColor Yellow
    Write-Host "Do not move or delete $installDir - to remove the voices later, run Installer.exe there and click Uninstall."
} catch {
    Write-Host ''
    Write-Host ('Installation failed: ' + $_.Exception.Message) -ForegroundColor Red
}
