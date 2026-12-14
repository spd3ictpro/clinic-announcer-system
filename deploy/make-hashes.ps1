# Regenerates deploy\hashes.json (SHA-256 of the downloadable scripts).
# Run after changing install.bat / install.ps1:  powershell -File deploy\make-hashes.ps1
$ErrorActionPreference = 'Stop'
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$files = 'install.bat', 'install.ps1', 'update.bat', 'uninstall.bat', 'uninstall.ps1'
$hashes = [ordered]@{}
foreach ($f in $files) {
    $hashes[$f] = (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $dir $f)).Hash.ToLower()
}
$obj = [ordered]@{ updated = (Get-Date -Format 'yyyy-MM-dd'); sha256 = $hashes }
$json = $obj | ConvertTo-Json -Depth 4
[IO.File]::WriteAllText((Join-Path $dir 'hashes.json'), $json + "`n", (New-Object Text.UTF8Encoding($false)))
Write-Host "Wrote hashes.json"
