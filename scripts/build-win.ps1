$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$BinDir = Join-Path $Root "bin"
$Src = Join-Path $Root "src\windows\WinLiveWallpaper.cs"
$CliExe = Join-Path $BinDir "win-live-wallpaper.exe"
$DaemonExe = Join-Path $BinDir "win-live-wallpaper-daemon.exe"

New-Item -ItemType Directory -Force -Path $BinDir | Out-Null

$Fx = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319"
$Csc = Join-Path $Fx "csc.exe"
if (-not (Test-Path $Csc)) {
    throw "C# compiler not found at $Csc"
}

$Wpf = Join-Path $Fx "WPF"
$WinMd = "C:\Windows\System32\WinMetadata"

$Refs = @(
    "/r:$Fx\System.dll",
    "/r:$Fx\System.Core.dll",
    "/r:$Fx\System.Web.Extensions.dll",
    "/r:$Fx\System.Drawing.dll",
    "/r:$Fx\System.Windows.Forms.dll",
    "/r:$Fx\System.Xaml.dll",
    "/r:$Wpf\WindowsBase.dll",
    "/r:$Wpf\PresentationCore.dll",
    "/r:$Wpf\PresentationFramework.dll",
    "/r:$Fx\System.Runtime.dll",
    "/r:$Fx\System.Runtime.InteropServices.WindowsRuntime.dll",
    "/r:$Fx\System.Runtime.WindowsRuntime.dll",
    "/r:$WinMd\Windows.Foundation.winmd",
    "/r:$WinMd\Windows.Storage.winmd",
    "/r:$WinMd\Windows.System.winmd"
)

& $Csc /nologo /optimize+ /platform:x64 /target:exe $Refs "/out:$CliExe" $Src
if ($LASTEXITCODE -ne 0) { Write-Error "Failed to compile win-live-wallpaper.exe"; exit 1 }

$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
& taskkill /IM win-live-wallpaper-daemon.exe /F 2>$null | Out-Null
$ErrorActionPreference = $prevEap
Start-Sleep -Milliseconds 300

& $Csc /nologo /optimize+ /platform:x64 /target:winexe $Refs "/out:$DaemonExe" $Src
if ($LASTEXITCODE -ne 0) { Write-Error "Failed to compile win-live-wallpaper-daemon.exe"; exit 1 }

Write-Output "Built Windows live wallpaper engine binaries in $BinDir"
