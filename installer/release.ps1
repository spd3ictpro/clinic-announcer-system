# Builds ClinicCallingSetup.exe and writes its SHA-256 for the install page.
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
Push-Location $PSScriptRoot
try { cargo build --release --locked; if ($LASTEXITCODE) { throw 'The build failed.' } } finally { Pop-Location }
$setup = Join-Path $PSScriptRoot 'target\ClinicCallingSetup.exe'
Copy-Item (Join-Path $PSScriptRoot 'target\release\ClinicCalling.exe') $setup -Force
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $setup).Hash.ToLower()
$json = [ordered]@{ updated = (Get-Date -Format 'yyyy-MM-dd'); sha256 = [ordered]@{ 'ClinicCallingSetup.exe' = $hash } } | ConvertTo-Json
[IO.File]::WriteAllText((Join-Path $repo 'deploy\hashes.json'), $json + "`n")
Write-Host "Built $setup`nSHA-256 $hash"
