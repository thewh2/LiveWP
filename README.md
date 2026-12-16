# LiveWP — Cross-Platform 3D Live Wallpaper Studio

> **Developed & Authored by [TheWH2](https://github.com/thewh2) (Chandan Kumar Thakur)** • Live Demo: [wh2-livewp.netlify.app](https://wh2-livewp.netlify.app)

A local-first **3D Live Wallpaper Studio & Native Desktop Engine** for **Windows 10/11** and **macOS**, featuring a real-time **Three.js 3D preview stage**, **80 curated 4K & HD live video wallpapers**, **10 ambient soundscapes**, and direct OS desktop & lock-screen integration.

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

## Wallpaper Collection (80 Curated Presets)

| Collection | Count | Highlights |
| :--- | :---: | :--- |
| **Samurai & Ronin** | 11 | Moonlit Path, Wandering Swordsman, Frostlit Blossom, Night Samurai, Sunset Blade Duel |
| **Sports** | 11 | Lionel Messi (World Cup 2022, GOAT, The Best), Cristiano Ronaldo (CR7 4K), Neymar Jr (#10 4K), Formula 1 (Red Bull Racing 4K), Valorant 4K, Counter-Strike 2 (CS2 4K), GTA VI 4K, PUBG Neon Drop 4K, Free Fire 4K |
| **Avengers** | 11 | Heroes United, Endgame, Iron Man Arc Pulse 4K, Thor Stormbreaker, Captain America vs Iron Man, Spider-Man (Symbiote Black Web, Sunset Skyline), Doctor Strange, Hulk vs Iron Man, Dr Doom (Throne of Power & Emerging from Emerald Smoke 4K) |
| **Adult** | 17 | Marin Dark Elegance 4K, Dark Elf Girl 4K, Blue Eyes Swordswoman 4K, Tayama Dark 4K, Katana Pinky Girl 4K, Girl With Tattoos 4K, Raiden Beneath the Waves 4K, Raiden Shogun Violet Evening 4K, JDM Girl by the Sea 4K, Suzumiya Haruhi After Class 4K, Velina Aegard 4K, K/DA Ahri Velvet Lounge 4K, Snow Moon Ahri 4K, Evelynn Velvet Diva 4K, Femme Soule Crimson Wine 4K, Coven Ahri 4K, Yor Forger Noir 4K |
| **Tech & Cyber** | 6 | Mr. Robot Terminal 4K, Dark Coding 4K, Data Breach Trace, Hacker Workstation, Dark Cyber Room 4K, Circuit Telemetry 4K |
| **Others** | 5 | Deadpool in Tub 4K, Joker's Twisted Smile 4K, Black Skull With Flower, Neon Heart Love 4K, Neon LOVE Sign |
| **Naruto & Shinobi Legends** | 4 | Pain Nagato (Rinnegan), Kakashi Hatake, Naruto Uzumaki (Sage), Itachi Uchiha (Crimson Moon & Storm) |
| **Cyberpunk, Nature & Space** | 7 | Cyberpunk McLaren, Neon Skyline, Ocean Waves, Forest Waterfall, Lake Near Forest Hills 4K, Winter Wonderland 4K, Event Horizon Black Hole |
| **Gods & Sacred Faith** | 6 | Lord Krishna (Sudarshana Chakra), Goddess Lakshmi (Moonlit Lotus), Lord Ganesha, Jesus Christ (Heavenly Light 4K), Sacred Kaaba (Masjid al-Haram 4K), Gautama Buddha (Tian Tan Sanctuary 4K) |
| **Anime Classics** | 2 | Son Goku (Ultra Instinct), Sung Jin-Woo (Shadow Monarch) |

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
├── AUTHORS.md                          # Developer & authorship attribution (TheWH2)
├── LICENSE                             # MIT License (Copyright 2026 TheWH2)
├── netlify.toml                        # Static CDN deployment config
├── package.json                        # App scripts & author metadata (TheWH2)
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
│   └── wallpapers/                     # 80 curated video wallpapers, thumbnails & metadata.json
├── scripts/
│   ├── build.js                        # Static bundle & catalog verification build script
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

---

## Developer & Author

- **Developer / Author:** **TheWH2** (Chandan Kumar Thakur)
- **GitHub:** [github.com/thewh2](https://github.com/thewh2)
- **Repository:** [github.com/thewh2/LiveWP](https://github.com/thewh2/LiveWP)
- **Portfolio:** [chandankumarthakur.com.np](https://www.chandankumarthakur.com.np)
- **Live Gallery:** [wh2-livewp.netlify.app](https://wh2-livewp.netlify.app)
