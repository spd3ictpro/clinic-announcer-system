# The installer is now one program, ClinicCallingSetup.exe. This script only remains so that
# older copies of install.bat and update.bat still work: it downloads the program and runs it.
param([Parameter(ValueFromRemainingArguments = $true)]$Ignored)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch { }
$exe = Join-Path ([IO.Path]::GetTempPath()) 'ClinicCallingSetup.exe'
Write-Host 'Downloading the Clinic Calling System...'
Invoke-WebRequest -UseBasicParsing -OutFile $exe -Uri 'https://github.com/spd3ictpro/clinic-announcer-system/releases/latest/download/ClinicCallingSetup.exe'
$expected = (Invoke-RestMethod 'https://spd3ictpro.github.io/clinic-announcer-system/deploy/hashes.json').sha256.'ClinicCallingSetup.exe'
if ((Get-FileHash -Algorithm SHA256 -LiteralPath $exe).Hash -ne $expected) { throw 'The download is damaged. Please try again later.' }
Start-Process -FilePath $exe -Wait
