# LiveWP — Cross-Platform 3D Live Wallpaper Studio

A local-first **3D Live Wallpaper Studio & Native Desktop Engine** for **Windows 10/11** and **macOS**, featuring a real-time **Three.js 3D preview stage**, **50 curated 4K & HD live video wallpapers**, **10 ambient soundscapes**, and direct OS desktop & lock-screen integration.

---

## Highlights

- **Cross-Platform Native Desktop Engines:**
  - **Windows 10/11 (`src/windows/WinLiveWallpaper.cs`):** Uses a native WinForms + `WMPlayer` (`EVRVideoHandler`) host attached directly inside `Progman` below `SHELLDLL_DefView` (compatible with Windows 11 24H2+ Raised Desktop as well as Windows 10/23H2 `WorkerW`). Hardware DXVA video decoding, transparent click-through to desktop icons, WinRT `LockScreen.SetImageFileAsync` sync, Windows Startup `Run` key persistence, and automatic pause on lock screen (`Win+L`), sleep, or fullscreen/D3D apps.
  - **macOS (`src/swift/MacLiveWallpaper.swift`):** Uses Apple `AppKit` and `AVFoundation` (`AVQueuePlayer` + `AVPlayerLooper`) layered at `desktopIconWindow - 1`, Retina `contentsScale` scaling, `WallpaperAerialsExtension` lock screen sync, and `LaunchAgent` keepalive persistence.
- **Interactive 3D Web Studio (`http://localhost:4242`):**
  - Real-time Three.js 3D laptop preview with orbit controls, reactive ambient lighting, audio preview toggle, and automatic tab-visibility pause to minimize idle CPU/GPU usage.
  - Instant 1-click **Apply Both (Desktop + Lock Screen)**, **Set Desktop Only**, or **Set Lock Screen Only** controls.
  - Built-in audio mixer for video-embedded tracks or custom ambient soundscapes (`Rain & Thunder`, `Gentle Night Rain`, `Ocean Tide Waves`, `Forest Waterfall & Birds`, `Shinobi Chakra Wind`, `Cyberpunk Synthwave`, `Cosmic Deep Space`, and more).
  - **Import by URL** or **Drag & Drop Upload** (`.mp4`, `.mov`, `.webm`, up to 500 MB) with automatic metadata probing and thumbnail extraction (works with or without `ffmpeg`/`ffprobe` on Windows).

---

## Wallpaper Collection (70 Curated Presets)

| Collection | Count | Highlights |
| :--- | :---: | :--- |
| **Samurai & Ronin** | 12 | Moonlit Path, Wandering Swordsman, Frostlit Blossom, Night Samurai, Sunset Blade Duel, Raijin |
| **Naruto & Shinobi Legends** | 11 | Mangekyo Sharingan, Sasuke, Itachi Akatsuki & Storm, Minato, Kakashi, Madara, Pain, Shisui |
| **Avengers** | 11 | Heroes United, Endgame, Iron Man Arc Pulse 4K, Thor Stormbreaker, Captain America vs Iron Man, Spider-Man (Gravity Shift, Symbiote Black Web, Sunset Skyline, Miles Morales 4K), Doctor Strange, Hulk vs Iron Man |
| **Tech & Cyber** | 10 | Mr. Robot Terminal 4K, Ghost in the Matrix 4K, Dark Coding 4K, Data Breach Trace, Hacker Workstation, Dark Cyber Room 4K, CPU Architecture 4K, Circuit Telemetry 4K, Neural Networks AI 4K, Binary Programming 4K |
| **Lionel Messi** | 6 | World Cup 2022 Champion, Inter Miami, Argentina #10, Undisputed GOAT, Eternal Legend |
| **Dark** | 9 | Deadpool in Tub 4K, Joker's Twisted Smile 4K, Black Skull With Flower, Neon Heart Love 4K, Neon LOVE Sign, Heart Radar, Deadpool & Wolverine Parody, Deadpool & Thanos Boop, Rick & Morty Cosmos |
| **Anime Classics** | 3 | Son Goku (Ultra Instinct), Gojo Satoru (Six Eyes), Sung Jin-Woo (Shadow Monarch) |
| **Hindu Deities** | 3 | Lord Krishna (Sudarshana Chakra), Goddess Lakshmi (Moonlit Lotus), Lord Ganesha |
| **Cyberpunk, Nature & Space** | 5 | Cyberpunk McLaren, Neon Skyline, Ocean Waves, Forest Waterfall, Event Horizon Black Hole |

---

## Quick Start

### Prerequisites
- **Node.js** `v18+` (tested on `v22.x`)
- **Windows:** Windows 10 or Windows 11 with built-in `.NET Framework 4.x` (`csc.exe` is auto-detected; prebuilt binaries are in `bin/`)
- **macOS:** Xcode Command Line Tools (`swiftc`) for building the Swift daemon

### Install Dependencies & Run

```bash
git clone https://github.com/thewh2/LiveWP.git
cd LiveWP
npm install
npm start
```

Then open [http://localhost:4242](http://localhost:4242) in your browser.

#### Platform Launch Scripts

**Windows (PowerShell / Command Prompt):**
```powershell
# Build Windows native binaries (optional — auto-builds on start if missing)
npm run build:engine:win

# Start studio and open http://localhost:4242
.\scripts\start.ps1

# Stop live wallpaper and restore original desktop & lock screen
.\scripts\stop.ps1
```
*(Double-clickable `scripts\start.bat` and `scripts\stop.bat` are also included.)*

**macOS (Bash):**
```bash
./scripts/start.sh
./scripts/stop.sh
```

---

## Standalone CLI Controls

### Windows (`bin/win-live-wallpaper.exe`)
```powershell
.\bin\win-live-wallpaper.exe set <video-path> [thumb-path]
.\bin\win-live-wallpaper.exe set-desktop <video-path> [thumb-path]
.\bin\win-live-wallpaper.exe set-lockscreen <image-or-video> [thumb-path]
.\bin\win-live-wallpaper.exe set-audio <true|false> [0.0-1.0]
.\bin\win-live-wallpaper.exe set-sound <audio-path|none>
.\bin\win-live-wallpaper.exe sync-lockscreen
.\bin\win-live-wallpaper.exe status
.\bin\win-live-wallpaper.exe stop
```

### macOS (`bin/mac-live-wallpaper`)
```bash
./bin/mac-live-wallpaper set <video-path> [thumb-path]
./bin/mac-live-wallpaper set-desktop <video-path> [thumb-path]
./bin/mac-live-wallpaper set-lockscreen <image-or-video> [thumb-path]
./bin/mac-live-wallpaper status
./bin/mac-live-wallpaper stop
```

---

## Project Structure

```text
LiveWP/
├── bin/
│   ├── win-live-wallpaper.exe          # Windows CLI controller
│   ├── win-live-wallpaper-daemon.exe   # Windows background desktop engine
│   └── mac-live-wallpaper              # macOS native engine binary
├── public/
│   ├── index.html                      # Studio web interface
│   ├── css/style.css                   # Studio theme & layout
│   ├── js/
│   │   ├── app.js                      # Gallery, audio mixer, upload/URL import, API sync
│   │   └── three-mac-preview.js        # Three.js interactive 3D laptop stage
│   ├── sounds/                         # 10 ambient MP3 soundscapes + sounds.json
│   └── wallpapers/                     # 70 curated video wallpapers, thumbnails & metadata.json
├── scripts/
│   ├── build-win.ps1                   # Windows .NET Framework csc.exe build script
│   ├── start.ps1 / start.bat           # Windows launcher
│   ├── stop.ps1 / stop.bat             # Windows stop & cleanup
│   └── start.sh / stop.sh              # macOS launcher & stop scripts
├── server/
│   ├── index.js                        # Express API server (port 4242)
│   ├── wallpaper-service.js            # Cross-platform engine bridge & media metadata service
│   └── display-export.js               # Device-fitted MP4 export route
└── src/
    ├── windows/WinLiveWallpaper.cs     # Windows desktop & lock-screen native host
    └── swift/MacLiveWallpaper.swift    # macOS desktop & lock-screen native daemon
```
