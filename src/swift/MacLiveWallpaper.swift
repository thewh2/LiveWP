import Cocoa
import AVFoundation

// MARK: - Constants & Paths
let APP_IDENTIFIER = "com.lifexp.maclivewallpaper"
let CONFIG_DIR: URL = {
    let home = FileManager.default.homeDirectoryForCurrentUser
    let dir = home.appendingPathComponent(".config/mac-live-wallpaper")
    try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir
}()

let CONFIG_FILE = CONFIG_DIR.appendingPathComponent("config.json")
let CURRENT_VIDEO_FILE = CONFIG_DIR.appendingPathComponent("current.mp4")
let LOCKSCREEN_IMAGE_FILE = CONFIG_DIR.appendingPathComponent("lockscreen.jpg")
let ORIGINAL_WALLPAPER_FILE = CONFIG_DIR.appendingPathComponent("original_wallpaper.txt")
let PID_FILE = CONFIG_DIR.appendingPathComponent("daemon.pid")
let LAUNCH_AGENT_PLIST = FileManager.default.homeDirectoryForCurrentUser
    .appendingPathComponent("Library/LaunchAgents")
    .appendingPathComponent("\(APP_IDENTIFIER).plist")

// MARK: - Configuration Model
struct WallpaperConfig: Codable {
    var videoPath: String
    var isMuted: Bool
    var volume: Float
    var videoGravity: String // resizeAspectFill, resize, resizeAspect
    var autostart: Bool
    var isEnabled: Bool           // Explicit allow/enable toggle
    var lockScreenImage: String   // High-res static image for lock screen & login window
    var lockScreenSource: String  // Source identifier/path for lock screen
    var isLockScreenCustom: Bool  // Whether lock screen has a different wallpaper from desktop
    var originalWallpaper: String // Path to restore when wallpaper is stopped/disallowed
    var ambientAudioPath: String  // Optional override soundscape MP3/AAC path (empty = video's own audio)
    
    static var `default`: WallpaperConfig {
        WallpaperConfig(
            videoPath: CURRENT_VIDEO_FILE.path,
            isMuted: true,
            volume: 0.75,
            videoGravity: "resizeAspectFill",
            autostart: true,
            isEnabled: true,
            lockScreenImage: LOCKSCREEN_IMAGE_FILE.path,
            lockScreenSource: "",
            isLockScreenCustom: false,
            originalWallpaper: "",
            ambientAudioPath: ""
        )
    }
    
    enum CodingKeys: String, CodingKey {
        case videoPath, isMuted, volume, videoGravity, autostart, isEnabled, lockScreenImage, lockScreenSource, isLockScreenCustom, originalWallpaper, ambientAudioPath
    }
    
    init(videoPath: String, isMuted: Bool, volume: Float, videoGravity: String, autostart: Bool, isEnabled: Bool, lockScreenImage: String, lockScreenSource: String = "", isLockScreenCustom: Bool = false, originalWallpaper: String, ambientAudioPath: String = "") {
        self.videoPath = videoPath
        self.isMuted = isMuted
        self.volume = volume
        self.videoGravity = videoGravity
        self.autostart = autostart
        self.isEnabled = isEnabled
        self.lockScreenImage = lockScreenImage
        self.lockScreenSource = lockScreenSource
        self.isLockScreenCustom = isLockScreenCustom
        self.originalWallpaper = originalWallpaper
        self.ambientAudioPath = ambientAudioPath
    }
    
    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.videoPath = try container.decodeIfPresent(String.self, forKey: .videoPath) ?? CURRENT_VIDEO_FILE.path
        self.isMuted = try container.decodeIfPresent(Bool.self, forKey: .isMuted) ?? true
        let rawVol = try container.decodeIfPresent(Float.self, forKey: .volume) ?? 0.75
        self.volume = (rawVol <= 0.0 && self.isMuted) ? 0.75 : max(0.0, min(1.0, rawVol))
        self.videoGravity = try container.decodeIfPresent(String.self, forKey: .videoGravity) ?? "resizeAspectFill"
        self.autostart = try container.decodeIfPresent(Bool.self, forKey: .autostart) ?? true
        self.isEnabled = try container.decodeIfPresent(Bool.self, forKey: .isEnabled) ?? true
        self.lockScreenImage = try container.decodeIfPresent(String.self, forKey: .lockScreenImage) ?? LOCKSCREEN_IMAGE_FILE.path
        self.lockScreenSource = try container.decodeIfPresent(String.self, forKey: .lockScreenSource) ?? ""
        self.isLockScreenCustom = try container.decodeIfPresent(Bool.self, forKey: .isLockScreenCustom) ?? false
        self.originalWallpaper = try container.decodeIfPresent(String.self, forKey: .originalWallpaper) ?? ""
        self.ambientAudioPath = try container.decodeIfPresent(String.self, forKey: .ambientAudioPath) ?? ""
    }
    
    static func load() -> WallpaperConfig {
        guard let data = try? Data(contentsOf: CONFIG_FILE),
              let config = try? JSONDecoder().decode(WallpaperConfig.self, from: data) else {
            return .default
        }
        return config
    }
    
    func save() {
        if let data = try? JSONEncoder().encode(self) {
            try? data.write(to: CONFIG_FILE, options: .atomic)
        }
    }
}

// MARK: - Helper Functions: Lock Screen & Wallpaper Sync
func prepareLockScreenFile() -> URL {
    let timestamp = Int(Date().timeIntervalSince1970 * 1000)
    let newURL = CONFIG_DIR.appendingPathComponent("lockscreen_\(timestamp).jpg")
    
    // Clean up older lockscreen_*.jpg files to avoid disk clutter
    if let files = try? FileManager.default.contentsOfDirectory(at: CONFIG_DIR, includingPropertiesForKeys: nil) {
        for file in files {
            let name = file.lastPathComponent
            if name.hasPrefix("lockscreen_") && name.hasSuffix(".jpg") && file != newURL {
                try? FileManager.default.removeItem(at: file)
            }
        }
    }
    return newURL
}

func syncAerialVideo(sourceVideoURL: URL) -> Bool {
    let home = FileManager.default.homeDirectoryForCurrentUser
    let aerialsVideosDir = home.appendingPathComponent("Library/Application Support/com.apple.wallpaper/aerials/videos")
    let aerialsThumbsDir = home.appendingPathComponent("Library/Application Support/com.apple.wallpaper/aerials/thumbnails")
    
    try? FileManager.default.createDirectory(at: aerialsVideosDir, withIntermediateDirectories: true)
    try? FileManager.default.createDirectory(at: aerialsThumbsDir, withIntermediateDirectories: true)
    
    let assetID = "B13D40FC-C033-436D-A197-185900EC3552"
    let targetMov = aerialsVideosDir.appendingPathComponent("\(assetID).mov")
    let targetThumb = aerialsThumbsDir.appendingPathComponent("\(assetID).png")
    let backupMov = CONFIG_DIR.appendingPathComponent("backup_aerial_\(assetID).mov")
    
    // 1. Back up original if not already backed up
    if FileManager.default.fileExists(atPath: targetMov.path) && !FileManager.default.fileExists(atPath: backupMov.path) {
        try? FileManager.default.copyItem(at: targetMov, to: backupMov)
    }
    
    // 2. Remux source video to targetMov using ffmpeg if available
    let ffmpegPath = FileManager.default.fileExists(atPath: "/opt/homebrew/bin/ffmpeg") ? "/opt/homebrew/bin/ffmpeg" : (FileManager.default.fileExists(atPath: "/usr/local/bin/ffmpeg") ? "/usr/local/bin/ffmpeg" : "/usr/bin/ffmpeg")
    if FileManager.default.fileExists(atPath: ffmpegPath) {
        _ = shell(ffmpegPath, ["-nostdin", "-loglevel", "error", "-y", "-i", "\"\(sourceVideoURL.path)\"", "-c", "copy", "\"\(targetMov.path)\""])
        _ = shell(ffmpegPath, ["-nostdin", "-loglevel", "error", "-y", "-ss", "00:00:01", "-i", "\"\(sourceVideoURL.path)\"", "-vframes", "1", "-s", "214x130", "\"\(targetThumb.path)\""])
    } else {
        // Fallback: direct copy
        try? FileManager.default.removeItem(at: targetMov)
        try? FileManager.default.copyItem(at: sourceVideoURL, to: targetMov)
    }
    
    return FileManager.default.fileExists(atPath: targetMov.path)
}

func updateIndexPlist(stillImageURL: URL, aerialAssetID: String? = "B13D40FC-C033-436D-A197-185900EC3552") {
    let plistPath = FileManager.default.homeDirectoryForCurrentUser
        .appendingPathComponent("Library/Application Support/com.apple.wallpaper/Store/Index.plist")
    guard FileManager.default.fileExists(atPath: plistPath.path),
          let data = try? Data(contentsOf: plistPath),
          var plist = try? PropertyListSerialization.propertyList(from: data, options: .mutableContainersAndLeaves, format: nil) as? [String: Any] else {
        return
    }

    let desktopConfigDict: [String: Any] = [
        "type": "imageFile",
        "url": ["relative": stillImageURL.absoluteString]
    ]
    guard let desktopConfigData = try? PropertyListSerialization.data(fromPropertyList: desktopConfigDict, format: .binary, options: 0) else {
        return
    }

    let desktopChoice: [String: Any] = [
        "Provider": "com.apple.wallpaper.choice.image",
        "Configuration": desktopConfigData,
        "Files": []
    ]

    let desktopContent: [String: Any] = [
        "Choices": [desktopChoice],
        "Shuffle": "$null",
        "EncodedOptionValues": "$null"
    ]

    let idleContent: [String: Any]
    if let assetID = aerialAssetID {
        let aerialConfigDict: [String: Any] = [
            "assetID": assetID
        ]
        let aerialConfigData = (try? PropertyListSerialization.data(fromPropertyList: aerialConfigDict, format: .binary, options: 0)) ?? Data()
        let aerialOptionDict: [String: Any] = [
            "values": [String: Any]()
        ]
        let aerialOptionData = (try? PropertyListSerialization.data(fromPropertyList: aerialOptionDict, format: .binary, options: 0)) ?? Data()

        let aerialChoice: [String: Any] = [
            "Provider": "com.apple.wallpaper.choice.aerials",
            "Configuration": aerialConfigData,
            "Files": []
        ]

        idleContent = [
            "Choices": [aerialChoice],
            "Shuffle": "$null",
            "EncodedOptionValues": aerialOptionData
        ]
    } else {
        idleContent = desktopContent
    }

    func updateEntry(_ d: inout [String: Any]) {
        let now = Date()
        if var idle = d["Idle"] as? [String: Any] {
            idle["Content"] = idleContent
            idle["LastSet"] = now
            idle["LastUse"] = now
            d["Idle"] = idle
        }
        if var desktop = d["Desktop"] as? [String: Any] {
            desktop["Content"] = desktopContent
            desktop["LastSet"] = now
            desktop["LastUse"] = now
            d["Desktop"] = desktop
        }
    }

    if var all = plist["AllSpacesAndDisplays"] as? [String: Any] {
        updateEntry(&all)
        plist["AllSpacesAndDisplays"] = all
    }

    if var sys = plist["SystemDefault"] as? [String: Any] {
        updateEntry(&sys)
        plist["SystemDefault"] = sys
    }

    if var displays = plist["Displays"] as? [String: Any] {
        for (k, v) in displays {
            if var dispDict = v as? [String: Any] {
                updateEntry(&dispDict)
                displays[k] = dispDict
            }
        }
        plist["Displays"] = displays
    }

    if var spaces = plist["Spaces"] as? [String: Any] {
        for (k, v) in spaces {
            if var spaceDict = v as? [String: Any] {
                if var def = spaceDict["Default"] as? [String: Any] {
                    updateEntry(&def)
                    spaceDict["Default"] = def
                }
                if var sDisplays = spaceDict["Displays"] as? [String: Any] {
                    for (dk, dv) in sDisplays {
                        if var dDict = dv as? [String: Any] {
                            updateEntry(&dDict)
                            sDisplays[dk] = dDict
                        }
                    }
                    spaceDict["Displays"] = sDisplays
                }
                spaces[k] = spaceDict
            }
        }
        plist["Spaces"] = spaces
    }

    if let outData = try? PropertyListSerialization.data(fromPropertyList: plist, format: .binary, options: 0) {
        try? outData.write(to: plistPath, options: .atomic)
    }
}

func applySystemLockScreenWallpaper(imageURL: URL, videoURL: URL? = nil) {
    guard FileManager.default.fileExists(atPath: imageURL.path) else { return }
    
    // 1. Update NSWorkspace desktop image for all active screens (instant AppKit API, zero permission prompts)
    for screen in NSScreen.screens {
        try? NSWorkspace.shared.setDesktopImageURL(imageURL, for: screen, options: [.imageScaling: NSImageScaling.scaleProportionallyUpOrDown.rawValue, .allowClipping: true])
    }
    
    // 2. If video provided, sync to aerials so Lock Screen auto animation shows
    var aerialAssetID: String? = nil
    if let vURL = videoURL, FileManager.default.fileExists(atPath: vURL.path) {
        if syncAerialVideo(sourceVideoURL: vURL) {
            aerialAssetID = "B13D40FC-C033-436D-A197-185900EC3552"
        }
    }
    
    // 3. Update macOS Sonoma/Sequoia Index.plist for Desktop (still image) and Idle (animated aerials)
    updateIndexPlist(stillImageURL: imageURL, aerialAssetID: aerialAssetID)
    
    // 4. Force WallpaperAgent to immediately reload without cache delay
    let p = Process()
    p.executableURL = URL(fileURLWithPath: "/usr/bin/killall")
    p.arguments = ["WallpaperAgent"]
    try? p.run()
    p.waitUntilExit()
}

func extractHighResFrame(from videoURL: URL, to imageURL: URL) -> Bool {
    let asset = AVURLAsset(url: videoURL)
    let generator = AVAssetImageGenerator(asset: asset)
    generator.appliesPreferredTrackTransform = true
    let time = CMTime(seconds: 1.0, preferredTimescale: 600)
    
    if let imageRef = try? generator.copyCGImage(at: time, actualTime: nil) {
        let bitmapRep = NSBitmapImageRep(cgImage: imageRef)
        if let jpegData = bitmapRep.representation(using: .jpeg, properties: [.compressionFactor: 0.95]) {
            return (try? jpegData.write(to: imageURL, options: .atomic)) != nil
        }
    }
    return false
}

func prepareVideoStill(from video: URL, thumbnail: URL?, to destination: URL) -> Bool {
    if extractHighResFrame(from: video, to: destination) { return true }
    let galleryThumb = video.deletingLastPathComponent().appendingPathComponent(video.deletingPathExtension().lastPathComponent + "_thumb.jpg")
    for file in [thumbnail, galleryThumb].compactMap({ $0 }) {
        if let data = try? Data(contentsOf: file), (try? data.write(to: destination, options: .atomic)) != nil { return true }
    }
    return false
}

func syncLockScreenImage(sourceVideoURL: URL, preferredThumbURL: URL?) -> URL? {
    let targetURL = prepareLockScreenFile()
    let success = prepareVideoStill(from: sourceVideoURL, thumbnail: preferredThumbURL, to: targetURL)

    guard success && FileManager.default.fileExists(atPath: targetURL.path) else {
        return nil
    }
    
    // Also keep canonical lockscreen.jpg in sync as a fallback
    try? FileManager.default.removeItem(at: LOCKSCREEN_IMAGE_FILE)
    try? FileManager.default.copyItem(at: targetURL, to: LOCKSCREEN_IMAGE_FILE)
    
    // Apply lock screen image AND animated aerial video so it animates on Lock Screen!
    applySystemLockScreenWallpaper(imageURL: targetURL, videoURL: sourceVideoURL)
    return targetURL
}

func setLockScreenWallpaper(sourcePath: String, thumbPath: String? = nil) {
    let sourceURL: URL
    if sourcePath.hasPrefix("/") {
        sourceURL = URL(fileURLWithPath: sourcePath)
    } else {
        let currentDir = FileManager.default.currentDirectoryPath
        sourceURL = URL(fileURLWithPath: currentDir).appendingPathComponent(sourcePath)
    }
    
    guard FileManager.default.fileExists(atPath: sourceURL.path) else {
        print("Error: File not found at \(sourceURL.path)")
        exit(1)
    }
    
    saveOriginalWallpaperIfNeeded()
    
    let targetURL = prepareLockScreenFile()
    let ext = sourceURL.pathExtension.lowercased()
    let isVideo = ["mp4", "mov", "m4v", "webm"].contains(ext)
    
    var success = false
    if !isVideo {
        // Direct image file
        try? FileManager.default.removeItem(at: targetURL)
        do {
            try FileManager.default.copyItem(at: sourceURL, to: targetURL)
            success = true
        } catch {
            print("Error copying lock screen image: \(error.localizedDescription)")
        }
    } else {
        let thumbnail = thumbPath.map { URL(fileURLWithPath: $0) }
        success = prepareVideoStill(from: sourceURL, thumbnail: thumbnail, to: targetURL)
    }

    guard success && FileManager.default.fileExists(atPath: targetURL.path) else {
        print("Error: Failed to generate lock screen image from \(sourceURL.path)")
        exit(1)
    }
    
    // Also keep canonical lockscreen.jpg in sync as a fallback
    try? FileManager.default.removeItem(at: LOCKSCREEN_IMAGE_FILE)
    try? FileManager.default.copyItem(at: targetURL, to: LOCKSCREEN_IMAGE_FILE)
    
    applySystemLockScreenWallpaper(imageURL: targetURL, videoURL: isVideo ? sourceURL : nil)
    
    var config = WallpaperConfig.load()
    config.lockScreenImage = targetURL.path
    config.lockScreenSource = sourceURL.path
    config.isLockScreenCustom = true
    config.save()
    
    print("SUCCESS: Lock Screen wallpaper applied: \(sourceURL.lastPathComponent)")
}

func saveOriginalWallpaperIfNeeded() {
    var config = WallpaperConfig.load()
    if config.originalWallpaper.isEmpty || !FileManager.default.fileExists(atPath: config.originalWallpaper) {
        if let currentScreen = NSScreen.main,
           let currentURL = NSWorkspace.shared.desktopImageURL(for: currentScreen) {
            config.originalWallpaper = currentURL.path
            config.save()
            try? currentURL.path.write(to: ORIGINAL_WALLPAPER_FILE, atomically: true, encoding: .utf8)
        }
    }
}

func restoreOriginalWallpaper() {
    let config = WallpaperConfig.load()
    var targetPath = config.originalWallpaper
    
    if targetPath.isEmpty, let saved = try? String(contentsOf: ORIGINAL_WALLPAPER_FILE, encoding: .utf8) {
        targetPath = saved.trimmingCharacters(in: .whitespacesAndNewlines)
    }
    
    if !targetPath.isEmpty && FileManager.default.fileExists(atPath: targetPath) {
        let targetURL = URL(fileURLWithPath: targetPath)
        applySystemLockScreenWallpaper(imageURL: targetURL, videoURL: nil)
    }
    
    let assetID = "B13D40FC-C033-436D-A197-185900EC3552"
    let backupMov = CONFIG_DIR.appendingPathComponent("backup_aerial_\(assetID).mov")
    let aerialsVideosDir = FileManager.default.homeDirectoryForCurrentUser
        .appendingPathComponent("Library/Application Support/com.apple.wallpaper/aerials/videos")
    let targetMov = aerialsVideosDir.appendingPathComponent("\(assetID).mov")
    if FileManager.default.fileExists(atPath: backupMov.path) {
        try? FileManager.default.removeItem(at: targetMov)
        try? FileManager.default.copyItem(at: backupMov, to: targetMov)
    }
}

// MARK: - Live Wallpaper Engine
class WallpaperEngine: NSObject, NSApplicationDelegate {
    private var windows: [NSWindow] = []
    private var players: [AVQueuePlayer] = []
    private var loopers: [AVPlayerLooper] = []
    private var ambientPlayer: AVAudioPlayer?
    private var activeAmbientPath: String = ""
    private var dirSource: DispatchSourceFileSystemObject?
    private var config = WallpaperConfig.load()
    private var currentVideoURL: URL?
    private var lastVideoModDate: Date?
    private var lastVideoGravity: String = ""
    private var isLockedOrAsleep: Bool = false
    private var isScreenLocked: Bool = false

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory) // Hide from Dock and Cmd+Tab
        
        savePID()
        setupNotifications()
        setupDirectoryWatcher()
        
        loadAndPlayCurrentWallpaper()
    }
    
    private func savePID() {
        let pid = ProcessInfo.processInfo.processIdentifier
        try? "\(pid)".write(to: PID_FILE, atomically: true, encoding: .utf8)
    }

    private func setupNotifications() {
        let ws = NSWorkspace.shared.notificationCenter
        ws.addObserver(self, selector: #selector(handleSleep), name: NSWorkspace.willSleepNotification, object: nil)
        ws.addObserver(self, selector: #selector(handleWake), name: NSWorkspace.didWakeNotification, object: nil)
        ws.addObserver(self, selector: #selector(handleSleep), name: NSWorkspace.screensDidSleepNotification, object: nil)
        ws.addObserver(self, selector: #selector(handleWake), name: NSWorkspace.screensDidWakeNotification, object: nil)
        ws.addObserver(self, selector: #selector(handleSleep), name: NSWorkspace.sessionDidResignActiveNotification, object: nil)
        ws.addObserver(self, selector: #selector(handleWake), name: NSWorkspace.sessionDidBecomeActiveNotification, object: nil)
        
        // Distributed notifications for macOS Lock Screen and Screen Saver
        let dnc = DistributedNotificationCenter.default()
        dnc.addObserver(self, selector: #selector(handleScreenLocked), name: NSNotification.Name("com.apple.screenIsLocked"), object: nil)
        dnc.addObserver(self, selector: #selector(handleScreenUnlocked), name: NSNotification.Name("com.apple.screenIsUnlocked"), object: nil)
        dnc.addObserver(self, selector: #selector(handleScreenLocked), name: NSNotification.Name("com.apple.screensaver.didstart"), object: nil)
        dnc.addObserver(self, selector: #selector(handleScreenUnlocked), name: NSNotification.Name("com.apple.screensaver.didstop"), object: nil)
        
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleScreenChanges),
            name: NSApplication.didChangeScreenParametersNotification,
            object: nil
        )
    }

    // MARK: - Lock Screen & Display Auto Animation
    // Keep animations playing continuously on lock screen and display; pause audio while locked.
    @objc private func handleScreenLocked() {
        isScreenLocked = true
        for win in windows {
            win.orderFrontRegardless()
        }
        for player in players {
            if player.timeControlStatus != .playing {
                player.play()
            }
        }
        syncAudioState()
    }

    @objc private func handleScreenUnlocked() {
        isLockedOrAsleep = false
        isScreenLocked = false
        self.config = WallpaperConfig.load()
        
        // Ensure windows remain properly layered behind desktop icons
        for win in windows {
            win.orderFrontRegardless()
        }
        for player in players {
            if player.timeControlStatus != .playing {
                player.play()
            }
        }
        syncAudioState()
    }

    @objc private func handleSleep() {
        isLockedOrAsleep = true
        for player in players {
            player.pause()
        }
        ambientPlayer?.pause()
    }

    @objc private func handleWake() {
        isLockedOrAsleep = false
        self.config = WallpaperConfig.load()
        
        for win in windows {
            win.orderFrontRegardless()
        }
        for player in players {
            player.play()
        }
        syncAudioState()
    }

    @objc private func handleScreenChanges() {
        reloadScreens()
    }

    private func setupDirectoryWatcher() {
        let fd = open(CONFIG_DIR.path, O_EVTONLY)
        guard fd >= 0 else { return }
        
        let source = DispatchSource.makeFileSystemObjectSource(
            fileDescriptor: fd,
            eventMask: [.write, .extend, .attrib, .link, .rename, .delete],
            queue: .main
        )
        
        source.setEventHandler { [weak self] in
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) {
                self?.handleConfigOrVideoChange()
            }
        }
        
        source.setCancelHandler {
            close(fd)
        }
        
        source.resume()
        self.dirSource = source
    }

    private func fileModDate(_ url: URL) -> Date? {
        let attrs = try? FileManager.default.attributesOfItem(atPath: url.path)
        return attrs?[.modificationDate] as? Date
    }

    private func handleConfigOrVideoChange() {
        self.config = WallpaperConfig.load()
        if !config.isEnabled {
            tearDownAllWindowsAndPlayers()
            return
        }
        let targetVideoURL: URL?
        if FileManager.default.fileExists(atPath: CURRENT_VIDEO_FILE.path) {
            targetVideoURL = CURRENT_VIDEO_FILE
        } else if FileManager.default.fileExists(atPath: config.videoPath) {
            targetVideoURL = URL(fileURLWithPath: config.videoPath)
        } else {
            targetVideoURL = nil
        }

        if let url = targetVideoURL,
           let cur = currentVideoURL,
           cur.path == url.path,
           fileModDate(url) == lastVideoModDate,
           lastVideoGravity == config.videoGravity,
           windows.count == NSScreen.screens.count,
           !windows.isEmpty {
            // Only audio/metadata changed — update seamlessly without flickering video windows!
            syncAudioState()
            return
        }
        loadAndPlayCurrentWallpaper()
    }

    func loadAndPlayCurrentWallpaper() {
        guard config.isEnabled else {
            tearDownAllWindowsAndPlayers()
            return
        }
        let targetVideoURL: URL
        if FileManager.default.fileExists(atPath: CURRENT_VIDEO_FILE.path) {
            targetVideoURL = CURRENT_VIDEO_FILE
        } else if FileManager.default.fileExists(atPath: config.videoPath) {
            targetVideoURL = URL(fileURLWithPath: config.videoPath)
        } else {
            tearDownAllWindowsAndPlayers()
            return
        }

        self.currentVideoURL = targetVideoURL
        self.lastVideoModDate = fileModDate(targetVideoURL)
        self.lastVideoGravity = config.videoGravity
        setupWindowsAndPlayers(with: targetVideoURL)
    }

    private func tearDownAllWindowsAndPlayers() {
        ambientPlayer?.stop()
        ambientPlayer = nil
        activeAmbientPath = ""

        for player in players {
            player.pause()
            player.removeAllItems()
        }
        loopers.removeAll()
        players.removeAll()
        
        for win in windows {
            win.orderOut(nil)
        }
        windows.removeAll()
    }

    private func syncAudioState() {
        let shouldPlayAudio = config.isEnabled && !config.isMuted && !isLockedOrAsleep && !isScreenLocked && config.volume > 0.001
        let clampedVol = max(0.0, min(1.0, config.volume))
        let hasAmbientOverride = !config.ambientAudioPath.isEmpty && FileManager.default.fileExists(atPath: config.ambientAudioPath)

        if !shouldPlayAudio {
            for player in players {
                player.isMuted = true
                player.volume = 0.0
            }
            ambientPlayer?.pause()
            return
        }

        if hasAmbientOverride {
            // Mute video audio tracks so only the chosen ambient soundscape plays
            for player in players {
                player.isMuted = true
                player.volume = 0.0
            }
            if activeAmbientPath != config.ambientAudioPath || ambientPlayer == nil {
                ambientPlayer?.stop()
                let soundURL = URL(fileURLWithPath: config.ambientAudioPath)
                if let ap = try? AVAudioPlayer(contentsOf: soundURL) {
                    ap.numberOfLoops = -1
                    ap.volume = clampedVol
                    ap.prepareToPlay()
                    ap.play()
                    ambientPlayer = ap
                    activeAmbientPath = config.ambientAudioPath
                }
            } else if let ap = ambientPlayer {
                ap.volume = clampedVol
                if !ap.isPlaying {
                    ap.play()
                }
            }
        } else {
            // Use video's own embedded audio track on primary display only (no multi-monitor echo)
            ambientPlayer?.stop()
            ambientPlayer = nil
            activeAmbientPath = ""
            for (idx, player) in players.enumerated() {
                player.isMuted = (idx != 0)
                player.volume = (idx == 0) ? clampedVol : 0.0
            }
        }
    }

    private func setupWindowsAndPlayers(with videoURL: URL) {
        tearDownAllWindowsAndPlayers()

        let asset = AVURLAsset(url: videoURL)
        let screens = NSScreen.screens

        for (idx, screen) in screens.enumerated() {
            // macOS Window Level: Positioned directly between Desktop Wallpaper (-2147483624)
            // and Desktop Icons (-2147483603)
            let targetLevel = Int(CGWindowLevelForKey(.desktopIconWindow)) - 1
            let screenFrame = screen.frame
            let scaleFactor = screen.backingScaleFactor // 2.0 on Retina Mac displays

            let win = NSWindow(
                contentRect: screenFrame,
                styleMask: [.borderless],
                backing: .buffered,
                defer: false
            )
            
            win.setFrame(screenFrame, display: true)
            win.level = NSWindow.Level(rawValue: targetLevel)
            win.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle, .fullScreenAuxiliary]
            win.ignoresMouseEvents = true // Pass all clicks to desktop icons & widgets
            win.isOpaque = true
            win.backgroundColor = .black
            win.hasShadow = false
            win.isReleasedWhenClosed = false

            // Content View with High-DPI Retina Scaling
            let contentView = NSView(frame: NSRect(origin: .zero, size: screenFrame.size))
            contentView.wantsLayer = true
            contentView.layer?.contentsScale = scaleFactor

            // Player setup with gapless AVPlayerLooper
            let playerItem = AVPlayerItem(asset: asset)
            let player = AVQueuePlayer(playerItem: playerItem)
            player.isMuted = (idx != 0) || config.isMuted
            player.volume = (idx == 0 && !config.isMuted) ? config.volume : 0.0
            
            let looper = AVPlayerLooper(player: player, templateItem: playerItem)

            // Video layer with hardware-accelerated Retina 4K/HD scaling
            let playerLayer = AVPlayerLayer(player: player)
            playerLayer.frame = contentView.bounds
            playerLayer.contentsScale = scaleFactor
            playerLayer.needsDisplayOnBoundsChange = true
            
            switch config.videoGravity {
            case "resize":
                playerLayer.videoGravity = .resize
            case "resizeAspect":
                playerLayer.videoGravity = .resizeAspect
            default:
                playerLayer.videoGravity = .resizeAspectFill
            }

            playerLayer.autoresizingMask = [.layerWidthSizable, .layerHeightSizable]
            contentView.layer?.addSublayer(playerLayer)

            win.contentView = contentView
            win.orderFrontRegardless()
            
            if !isLockedOrAsleep {
                player.play()
            }

            windows.append(win)
            players.append(player)
            loopers.append(looper)
        }
        syncAudioState()
    }

    private func reloadScreens() {
        if let url = currentVideoURL, config.isEnabled {
            setupWindowsAndPlayers(with: url)
        }
    }

    func applicationWillTerminate(_ notification: Notification) {
        try? FileManager.default.removeItem(at: PID_FILE)
    }
}

// MARK: - CLI & Command Management
func printUsage() {
    print("""
    mac-live-wallpaper - High Performance macOS Desktop & Lock Screen Live Wallpaper Engine
    
    Commands:
      daemon                                       Run the wallpaper engine background daemon
      set <video-path> [thumb-path]                Apply video live wallpaper and sync Lock Screen
      set-desktop <video-path> [thumb-path]        Apply live wallpaper to Desktop ONLY (keeps Lock Screen)
      set-lockscreen <image-or-video> [thumb-path] Set a DIFFERENT wallpaper specifically for Lock Screen
      set-audio <muted:true|false> [volume:0-1]    Configure desktop live wallpaper audio mute & volume
      set-sound <audio-path|none>                  Set ambient soundscape override (or 'none' for video audio)
      mute                                         Mute desktop live wallpaper sound
      unmute                                       Unmute desktop live wallpaper sound
      volume <0.0-1.0>                             Set desktop live wallpaper volume
      stop                                         Stop live wallpaper, disallow display, restore original background
      allow                                        Allow & resume active wallpaper
      disallow                                     Disallow wallpaper and revert to normal desktop
      sync-lockscreen                              Re-sync macOS Lock Screen with active desktop wallpaper frame
      status                                       Output JSON status of live wallpaper engine
      install-daemon                               Install macOS LaunchAgent for autostart & persistence
      uninstall-daemon                             Remove macOS LaunchAgent
    """)
}

func getRunningPID() -> Int32? {
    guard let pidString = try? String(contentsOf: PID_FILE, encoding: .utf8),
          let pid = Int32(pidString.trimmingCharacters(in: .whitespacesAndNewlines)) else {
        return nil
    }
    if kill(pid, 0) == 0 {
        return pid
    }
    try? FileManager.default.removeItem(at: PID_FILE)
    return nil
}

func ensureDaemonRunning() {
    if getRunningPID() != nil {
        return
    }
    
    let binaryPath = Bundle.main.executablePath ?? CommandLine.arguments[0]
    let process = Process()
    process.executableURL = URL(fileURLWithPath: binaryPath)
    process.arguments = ["daemon"]
    process.standardInput = FileHandle.nullDevice
    process.standardOutput = FileHandle.nullDevice
    process.standardError = FileHandle.nullDevice
    try? process.run()
    Thread.sleep(forTimeInterval: 0.3)
}

func setWallpaper(path: String, thumbPath: String? = nil, keepLockScreen: Bool = false) {
    let sourceURL: URL
    if path.hasPrefix("/") {
        sourceURL = URL(fileURLWithPath: path)
    } else {
        let currentDir = FileManager.default.currentDirectoryPath
        sourceURL = URL(fileURLWithPath: currentDir).appendingPathComponent(path)
    }
    
    guard FileManager.default.fileExists(atPath: sourceURL.path) else {
        print("Error: Video file not found at \(sourceURL.path)")
        exit(1)
    }
    
    // Save original desktop picture before overwriting if not saved yet
    saveOriginalWallpaperIfNeeded()
    
    // Copy video to current.mp4
    try? FileManager.default.removeItem(at: CURRENT_VIDEO_FILE)
    do {
        try FileManager.default.copyItem(at: sourceURL, to: CURRENT_VIDEO_FILE)
    } catch {
        print("Error copying video: \(error.localizedDescription)")
        exit(1)
    }
    
    var config = WallpaperConfig.load()
    config.videoGravity = "resizeAspectFill"
    config.videoPath = CURRENT_VIDEO_FILE.path
    config.isEnabled = true
    
    if !keepLockScreen {
        // Sync Lock Screen static image (4K still frame)
        var thumbURL: URL? = nil
        if let tPath = thumbPath {
            if tPath.hasPrefix("/") {
                thumbURL = URL(fileURLWithPath: tPath)
            } else {
                thumbURL = URL(fileURLWithPath: FileManager.default.currentDirectoryPath).appendingPathComponent(tPath)
            }
        }
        if let newLockScreenURL = syncLockScreenImage(sourceVideoURL: sourceURL, preferredThumbURL: thumbURL) {
            config.lockScreenImage = newLockScreenURL.path
            config.lockScreenSource = sourceURL.path
            config.isLockScreenCustom = false
        }
    }
    
    config.save()
    ensureDaemonRunning()
    
    if config.autostart {
        installLaunchAgent(silent: true)
    }
    
    print("SUCCESS: Live wallpaper applied: \(sourceURL.lastPathComponent)")
}

func stopWallpaper() {
    // 1. Mark disabled in config so daemon will not show wallpaper
    var config = WallpaperConfig.load()
    config.isEnabled = false
    config.save()
    
    // 2. Restore user original desktop & lock screen wallpaper
    restoreOriginalWallpaper()
    
    // 3. Unload LaunchAgent so launchd does not revive the daemon while disallowed
    uninstallLaunchAgent(silent: true)
    
    // 4. Terminate running daemon process
    if let pid = getRunningPID() {
        kill(pid, SIGTERM)
        try? FileManager.default.removeItem(at: PID_FILE)
    }
    
    print("Live wallpaper stopped and disallowed. Restored standard desktop and lock screen.")
}

func allowWallpaper() {
    guard FileManager.default.fileExists(atPath: CURRENT_VIDEO_FILE.path) else {
        print("Error: No wallpaper selected yet. Apply a wallpaper first.")
        exit(1)
    }
    
    var config = WallpaperConfig.load()
    config.isEnabled = true
    config.save()
    
    if FileManager.default.fileExists(atPath: LOCKSCREEN_IMAGE_FILE.path) {
        applySystemLockScreenWallpaper(imageURL: LOCKSCREEN_IMAGE_FILE, videoURL: CURRENT_VIDEO_FILE)
    }
    
    ensureDaemonRunning()
    if config.autostart {
        installLaunchAgent(silent: true)
    }
    print("SUCCESS: Live wallpaper active on desktop & lock screen.")
}

func printStatus() {
    let pid = getRunningPID()
    let config = WallpaperConfig.load()
    let isRunning = (pid != nil) && config.isEnabled
    let hasVideo = FileManager.default.fileExists(atPath: CURRENT_VIDEO_FILE.path)
    let activeLockScreenPath = FileManager.default.fileExists(atPath: config.lockScreenImage) ? config.lockScreenImage : LOCKSCREEN_IMAGE_FILE.path
    let hasLockScreen = FileManager.default.fileExists(atPath: activeLockScreenPath)
    let agentInstalled = isLaunchAgentLoaded()
    
    let displays = NSScreen.screens.map { screen in
        [
            "width": Int(screen.frame.width),
            "height": Int(screen.frame.height),
            "scale": screen.backingScaleFactor,
            "retinaWidth": Int(screen.frame.width * screen.backingScaleFactor),
            "retinaHeight": Int(screen.frame.height * screen.backingScaleFactor)
        ]
    }
    
    let statusObj: [String: Any] = [
        "running": isRunning,
        "pid": isRunning ? (pid ?? 0) : 0,
        "isEnabled": config.isEnabled,
        "isAllowed": true,
        "currentVideo": (hasVideo && config.isEnabled) ? CURRENT_VIDEO_FILE.path : "",
        "lockScreenImage": (hasLockScreen && config.isEnabled) ? activeLockScreenPath : "",
        "lockScreenSource": config.lockScreenSource,
        "isLockScreenCustom": config.isLockScreenCustom,
        "lockScreenSynced": (!config.isLockScreenCustom) && hasLockScreen && config.isEnabled,
        "lockScreenAnimated": true,
        "originalWallpaper": config.originalWallpaper,
        "autostart": agentInstalled,
        "muted": config.isMuted,
        "volume": config.volume,
        "ambientAudioPath": config.ambientAudioPath,
        "videoGravity": config.videoGravity,
        "displays": displays
    ]
    
    if let data = try? JSONSerialization.data(withJSONObject: statusObj, options: [.prettyPrinted]),
       let jsonString = String(data: data, encoding: .utf8) {
        print(jsonString)
    }
}

func isLaunchAgentLoaded() -> Bool {
    let out = shell("launchctl", ["list"])
    return out.contains(APP_IDENTIFIER)
}

func installLaunchAgent(silent: Bool = false) {
    let binaryPath = Bundle.main.executablePath ?? CommandLine.arguments[0]
    
    let plistContent = """
    <?xml version="1.0" encoding="UTF-8"?>
    <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
    <plist version="1.0">
    <dict>
        <key>Label</key>
        <string>\(APP_IDENTIFIER)</string>
        <key>ProgramArguments</key>
        <array>
            <string>\(binaryPath)</string>
            <string>daemon</string>
        </array>
        <key>RunAtLoad</key>
        <true/>
        <key>KeepAlive</key>
        <false/>
        <key>ProcessType</key>
        <string>Interactive</string>
        <key>StandardOutPath</key>
        <string>\(CONFIG_DIR.path)/daemon.log</string>
        <key>StandardErrorPath</key>
        <string>\(CONFIG_DIR.path)/daemon.err</string>
    </dict>
    </plist>
    """
    
    let agentDir = LAUNCH_AGENT_PLIST.deletingLastPathComponent()
    try? FileManager.default.createDirectory(at: agentDir, withIntermediateDirectories: true)
    try? plistContent.write(to: LAUNCH_AGENT_PLIST, atomically: true, encoding: .utf8)
    
    if !isLaunchAgentLoaded() {
        _ = shell("launchctl", ["load", "-w", LAUNCH_AGENT_PLIST.path])
    }
    
    if !silent {
        print("LaunchAgent installed. Live wallpaper will persist even after VS Code is closed & across reboots.")
    }
}

func uninstallLaunchAgent(silent: Bool = false) {
    if isLaunchAgentLoaded() {
        _ = shell("launchctl", ["unload", "-w", LAUNCH_AGENT_PLIST.path])
    }
    try? FileManager.default.removeItem(at: LAUNCH_AGENT_PLIST)
    if !silent {
        print("LaunchAgent removed.")
    }
}

@discardableResult
func shell(_ command: String, _ arguments: [String]) -> String {
    let task = Process()
    task.executableURL = URL(fileURLWithPath: "/bin/sh")
    let cmd = "\(command) " + arguments.joined(separator: " ")
    task.arguments = ["-c", cmd]
    task.standardInput = FileHandle.nullDevice
    task.standardError = FileHandle.nullDevice
    let pipe = Pipe()
    task.standardOutput = pipe
    try? task.run()
    let data = pipe.fileHandleForReading.readDataToEndOfFile()
    task.waitUntilExit()
    return String(data: data, encoding: .utf8) ?? ""
}

// MARK: - Main Entry Point
let args = CommandLine.arguments

if args.count < 2 {
    printUsage()
    exit(0)
}

let command = args[1]

switch command {
case "daemon":
    let app = NSApplication.shared
    let engine = WallpaperEngine()
    app.delegate = engine
    app.run()

case "set":
    guard args.count >= 3 else {
        print("Usage: mac-live-wallpaper set <video-path> [thumb-path]")
        exit(1)
    }
    let thumb = args.count >= 4 ? args[3] : nil
    setWallpaper(path: args[2], thumbPath: thumb, keepLockScreen: false)

case "set-desktop":
    guard args.count >= 3 else {
        print("Usage: mac-live-wallpaper set-desktop <video-path> [thumb-path]")
        exit(1)
    }
    let thumb = args.count >= 4 ? args[3] : nil
    setWallpaper(path: args[2], thumbPath: thumb, keepLockScreen: true)

case "set-lockscreen":
    guard args.count >= 3 else {
        print("Usage: mac-live-wallpaper set-lockscreen <image-or-video-path> [thumb-path]")
        exit(1)
    }
    let thumb = args.count >= 4 ? args[3] : nil
    setLockScreenWallpaper(sourcePath: args[2], thumbPath: thumb)

case "set-audio":
    guard args.count >= 3 else {
        print("Usage: mac-live-wallpaper set-audio <true|false> [volume 0.0-1.0]")
        exit(1)
    }
    var config = WallpaperConfig.load()
    let mutedStr = args[2].lowercased()
    config.isMuted = (mutedStr == "true" || mutedStr == "1" || mutedStr == "yes" || mutedStr == "muted")
    if args.count >= 4, let vol = Float(args[3]) {
        config.volume = max(0.0, min(1.0, vol))
    } else if !config.isMuted && config.volume <= 0.01 {
        config.volume = 0.75
    }
    config.save()
    print("SUCCESS: Audio updated (muted=\(config.isMuted), volume=\(config.volume))")

case "set-sound":
    guard args.count >= 3 else {
        print("Usage: mac-live-wallpaper set-sound <audio-path|none>")
        exit(1)
    }
    var config = WallpaperConfig.load()
    let rawPath = args[2]
    if rawPath == "none" || rawPath == "original" || rawPath.isEmpty {
        config.ambientAudioPath = ""
    } else {
        let resolved = rawPath.hasPrefix("/") ? rawPath : URL(fileURLWithPath: FileManager.default.currentDirectoryPath).appendingPathComponent(rawPath).path
        guard FileManager.default.fileExists(atPath: resolved) else {
            print("Error: Sound file not found at \(resolved)")
            exit(1)
        }
        config.ambientAudioPath = resolved
    }
    config.save()
    print("SUCCESS: Ambient sound updated (\(config.ambientAudioPath.isEmpty ? "original" : config.ambientAudioPath))")

case "mute":
    var config = WallpaperConfig.load()
    config.isMuted = true
    config.save()
    print("SUCCESS: Desktop wallpaper audio muted")

case "unmute":
    var config = WallpaperConfig.load()
    config.isMuted = false
    if config.volume <= 0.01 { config.volume = 0.75 }
    config.save()
    print("SUCCESS: Desktop wallpaper audio unmuted (volume=\(config.volume))")

case "volume":
    guard args.count >= 3, let vol = Float(args[2]) else {
        print("Usage: mac-live-wallpaper volume <0.0-1.0>")
        exit(1)
    }
    var config = WallpaperConfig.load()
    config.volume = max(0.0, min(1.0, vol))
    if config.volume > 0.01 { config.isMuted = false }
    config.save()
    print("SUCCESS: Volume set to \(config.volume)")

case "stop", "disallow":
    stopWallpaper()

case "allow":
    allowWallpaper()

case "sync-lockscreen":
    var config = WallpaperConfig.load()
    let videoURL = FileManager.default.fileExists(atPath: CURRENT_VIDEO_FILE.path) ? CURRENT_VIDEO_FILE : URL(fileURLWithPath: config.videoPath)
    if let newLockScreenURL = syncLockScreenImage(sourceVideoURL: videoURL, preferredThumbURL: nil) {
        config.lockScreenImage = newLockScreenURL.path
        config.lockScreenSource = videoURL.path
        config.isLockScreenCustom = false
        config.save()
        print("SUCCESS: Lock screen synchronized with desktop: \(newLockScreenURL.path)")
    } else {
        print("No lock screen image found to sync.")
    }

case "status":
    printStatus()

case "install-daemon":
    installLaunchAgent()

case "uninstall-daemon":
    uninstallLaunchAgent()

default:
    printUsage()
    exit(1)
}
