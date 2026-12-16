$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

Write-Host "=== TheWH2 | LiveWP 3D Live Wallpaper Studio for Windows ==="

$Src = Join-Path $Root "src\windows\WinLiveWallpaper.cs"
$CliExe = Join-Path $Root "bin\win-live-wallpaper.exe"
$DaemonExe = Join-Path $Root "bin\win-live-wallpaper-daemon.exe"

$NeedsBuild = (-not (Test-Path $CliExe)) -or (-not (Test-Path $DaemonExe)) -or
    ((Get-Item $Src).LastWriteTimeUtc -gt (Get-Item $CliExe).LastWriteTimeUtc)

if ($NeedsBuild) {
    Write-Host "Building native Windows live wallpaper engine..."
    & (Join-Path $PSScriptRoot "build-win.ps1")
}

if (-not (Test-Path (Join-Path $Root "node_modules"))) {
    Write-Host "Installing server dependencies..."
    npm install
}

Write-Host "Starting TheWH2 | LiveWP Studio at http://localhost:4242..."
Start-Process "http://localhost:4242"
node server/index.js
