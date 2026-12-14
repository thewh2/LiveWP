$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

$CliExe = Join-Path $Root "bin\win-live-wallpaper.exe"
if (Test-Path $CliExe) {
    & $CliExe stop
    & $CliExe uninstall-daemon
    Write-Host "Live wallpaper stopped and original desktop restored."
} else {
    Write-Host "Windows engine binary not found."
}
