const { execFile } = require('child_process');
const { promisify } = require('util');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { isFragmentedMp4, defragmentMp4File } = require('./mp4-defragment');

const execFileAsync = promisify(execFile);

const IS_WIN = process.platform === 'win32';
const PROJECT_ROOT = path.resolve(__dirname, '..');
const BIN_DIR = path.join(PROJECT_ROOT, 'bin');
const BIN_PATH = IS_WIN
  ? path.join(BIN_DIR, 'win-live-wallpaper.exe')
  : path.join(BIN_DIR, 'mac-live-wallpaper');
const WIN_DAEMON_BIN = path.join(BIN_DIR, 'win-live-wallpaper-daemon.exe');
const WIN_SOURCE = path.join(PROJECT_ROOT, 'src', 'windows', 'WinLiveWallpaper.cs');
const PUBLIC_DIR = path.join(PROJECT_ROOT, 'public');
const WALLPAPERS_DIR = path.join(PUBLIC_DIR, 'wallpapers');
const METADATA_FILE = path.join(WALLPAPERS_DIR, 'metadata.json');
const SOUNDS_DIR = path.join(PUBLIC_DIR, 'sounds');
const SOUNDS_FILE = path.join(SOUNDS_DIR, 'sounds.json');

function ensureSounds() {
  if (fs.existsSync(SOUNDS_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(SOUNDS_FILE, 'utf8'));
      if (Array.isArray(data)) return data;
    } catch (e) {}
  }
  return [];
}

function ensureMetadata() {
  if (!fs.existsSync(WALLPAPERS_DIR)) {
    fs.mkdirSync(WALLPAPERS_DIR, { recursive: true });
  }
  if (fs.existsSync(METADATA_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(METADATA_FILE, 'utf8'));
      if (Array.isArray(data) && data.length > 0) {
        return data;
      }
    } catch (e) {}
  }
  return [];
}

function saveMetadata(items) {
  fs.writeFileSync(METADATA_FILE, JSON.stringify(items, null, 2));
}

function normalizePath(p) {
  if (!p) return '';
  const resolved = path.resolve(p);
  return IS_WIN ? resolved.toLowerCase() : resolved;
}

async function execProgram(program, args = []) {
  try {
    const { stdout, stderr } = await execFileAsync(program, args, {
      cwd: PROJECT_ROOT,
      windowsHide: true,
      maxBuffer: 4 * 1024 * 1024
    });
    return { success: true, output: (stdout || '').trim(), stderr: (stderr || '').trim() };
  } catch (error) {
    return {
      success: false,
      output: (error.stderr || error.stdout || error.message || '').toString().trim(),
      code: error.code
    };
  }
}

let engineBuildPromise = null;

async function ensureWindowsEngine() {
  if (!IS_WIN) return true;
  if (!fs.existsSync(WIN_SOURCE)) return fs.existsSync(BIN_PATH);

  const srcTime = fs.statSync(WIN_SOURCE).mtimeMs;
  const cliFresh = fs.existsSync(BIN_PATH) && fs.statSync(BIN_PATH).mtimeMs >= srcTime;
  const daemonFresh = fs.existsSync(WIN_DAEMON_BIN) && fs.statSync(WIN_DAEMON_BIN).mtimeMs >= srcTime;
  if (cliFresh && daemonFresh) return true;

  if (engineBuildPromise) return engineBuildPromise;

  engineBuildPromise = (async () => {
    try {
      if (!fs.existsSync(BIN_DIR)) fs.mkdirSync(BIN_DIR, { recursive: true });
      const fx = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319';
      const csc = path.join(fx, 'csc.exe');
      if (!fs.existsSync(csc)) return false;

      const wpf = path.join(fx, 'WPF');
      const winmd = 'C:\\Windows\\System32\\WinMetadata';
      const refs = [
        `/r:${path.join(fx, 'System.dll')}`,
        `/r:${path.join(fx, 'System.Core.dll')}`,
        `/r:${path.join(fx, 'System.Web.Extensions.dll')}`,
        `/r:${path.join(fx, 'System.Drawing.dll')}`,
        `/r:${path.join(fx, 'System.Windows.Forms.dll')}`,
        `/r:${path.join(fx, 'System.Xaml.dll')}`,
        `/r:${path.join(wpf, 'WindowsBase.dll')}`,
        `/r:${path.join(wpf, 'PresentationCore.dll')}`,
        `/r:${path.join(wpf, 'PresentationFramework.dll')}`,
        `/r:${path.join(fx, 'System.Runtime.dll')}`,
        `/r:${path.join(fx, 'System.Runtime.InteropServices.WindowsRuntime.dll')}`,
        `/r:${path.join(fx, 'System.Runtime.WindowsRuntime.dll')}`,
        `/r:${path.join(winmd, 'Windows.Foundation.winmd')}`,
        `/r:${path.join(winmd, 'Windows.Storage.winmd')}`,
        `/r:${path.join(winmd, 'Windows.System.winmd')}`
      ];

      const baseFlags = ['/nologo', '/optimize+', '/platform:x64'];
      const cliBuild = await execProgram(csc, [...baseFlags, '/target:exe', ...refs, `/out:${BIN_PATH}`, WIN_SOURCE]);
      if (!cliBuild.success) return false;
      const daemonBuild = await execProgram(csc, [...baseFlags, '/target:winexe', ...refs, `/out:${WIN_DAEMON_BIN}`, WIN_SOURCE]);
      return daemonBuild.success;
    } finally {
      engineBuildPromise = null;
    }
  })();

  return engineBuildPromise;
}

async function runEngine(args) {
  if (IS_WIN) {
    await ensureWindowsEngine();
  }
  if (!fs.existsSync(BIN_PATH)) {
    return { success: false, output: `Native engine binary missing: ${BIN_PATH}` };
  }
  return execProgram(BIN_PATH, args);
}

async function probeMediaMetadata(videoPath) {
  let resolution = '1080p FHD';
  let duration = 'Live Loop';
  let fps = '60 FPS';
  let hasAudio = false;

  const probeRes = await execProgram('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height,duration,r_frame_rate',
    '-of', 'json', videoPath
  ]);

  if (probeRes.success && probeRes.output) {
    try {
      const probeData = JSON.parse(probeRes.output);
      const stream = probeData.streams?.[0];
      if (stream) {
        if (stream.width && stream.height) {
          resolution = (stream.width >= 3840 || stream.height >= 2160)
            ? `${stream.width}x${stream.height} (4K UHD)`
            : `${stream.width}x${stream.height}`;
        }
        if (stream.duration) {
          duration = `${Math.round(parseFloat(stream.duration))}s Loop`;
        }
        if (stream.r_frame_rate) {
          const [n, d] = stream.r_frame_rate.split('/').map(Number);
          if (n && d) fps = `${Math.round(n / d)} FPS`;
        }
      }
    } catch (e) {}

    const audioProbe = await execProgram('ffprobe', [
      '-v', 'error', '-select_streams', 'a:0',
      '-show_entries', 'stream=codec_name', '-of', 'csv=p=0', videoPath
    ]);
    hasAudio = Boolean(audioProbe.success && audioProbe.output.length > 0);
    return { resolution, duration, fps, hasAudio };
  }

  if (IS_WIN) {
    const winProbe = await runEngine(['probe', videoPath]);
    if (winProbe.success && winProbe.output) {
      try {
        const data = JSON.parse(winProbe.output);
        if (data.resolution) resolution = data.resolution;
        if (data.duration) duration = data.duration;
        hasAudio = Boolean(data.hasAudio);
      } catch (e) {}
    }
  }

  return { resolution, duration, fps, hasAudio };
}

async function generateThumbnail(videoPath, thumbPath) {
  const ffRes = await execProgram('ffmpeg', [
    '-y', '-ss', '00:00:01', '-i', videoPath, '-vframes', '1', '-q:v', '2', thumbPath
  ]);
  if (ffRes.success && fs.existsSync(thumbPath)) return true;

  if (IS_WIN) {
    const winThumb = await runEngine(['thumb', videoPath, thumbPath]);
    return Boolean(winThumb.success && fs.existsSync(thumbPath));
  }
  return false;
}

const wallpaperService = {
  ensureEngine: ensureWindowsEngine,

  async getStatus() {
    const res = await runEngine(['status']);
    let daemonStatus = { running: false, pid: 0, currentVideo: '', autostart: false, displays: [] };
    if (res.success && res.output) {
      try {
        daemonStatus = JSON.parse(res.output);
      } catch (e) {}
    }

    const items = ensureMetadata();
    let activeWallpaper = null;
    if (daemonStatus.running && daemonStatus.isEnabled && daemonStatus.currentVideo) {
      const normalizedCurrent = normalizePath(daemonStatus.currentVideo);
      activeWallpaper = items.find(it => normalizePath(path.join(WALLPAPERS_DIR, it.videoFile)) === normalizedCurrent) || null;

      if (!activeWallpaper) {
        const configCurrent = path.join(os.homedir(), '.config', 'mac-live-wallpaper', 'current.mp4');
        if (fs.existsSync(configCurrent)) {
          const stats = fs.statSync(configCurrent);
          for (const it of items) {
            const filePath = path.join(WALLPAPERS_DIR, it.videoFile);
            if (fs.existsSync(filePath) && fs.statSync(filePath).size === stats.size) {
              activeWallpaper = it;
              break;
            }
          }
        }
      }
    }

    let activeLockScreenWallpaper = null;
    if (daemonStatus.lockScreenSource) {
      const normalizedLock = normalizePath(daemonStatus.lockScreenSource);
      activeLockScreenWallpaper = items.find(i =>
        i.id === daemonStatus.lockScreenSource ||
        i.videoFile === daemonStatus.lockScreenSource ||
        normalizePath(path.join(WALLPAPERS_DIR, i.videoFile)) === normalizedLock ||
        (i.thumbFile && normalizePath(path.join(WALLPAPERS_DIR, i.thumbFile)) === normalizedLock) ||
        normalizedLock.includes(i.videoFile.toLowerCase()) ||
        (i.thumbFile && normalizedLock.includes(i.thumbFile.toLowerCase()))
      ) || null;
    }
    if (!activeLockScreenWallpaper && (!daemonStatus.isLockScreenCustom || !daemonStatus.lockScreenSource)) {
      activeLockScreenWallpaper = activeWallpaper;
    }

    const sounds = ensureSounds();
    let activeSound = null;
    if (daemonStatus.ambientAudioPath) {
      const normalizedSound = normalizePath(daemonStatus.ambientAudioPath);
      const soundBase = path.basename(daemonStatus.ambientAudioPath).toLowerCase();
      activeSound = sounds.find(s =>
        normalizePath(path.join(SOUNDS_DIR, s.file)) === normalizedSound ||
        s.file.toLowerCase() === soundBase
      ) || null;
    }

    return {
      ...daemonStatus,
      platform: process.platform,
      isWindows: IS_WIN,
      engineAvailable: fs.existsSync(BIN_PATH),
      activeWallpaper,
      activeLockScreenWallpaper,
      activeSound,
      connectedToMac: true,
      connectedToHost: true,
      persistsWhenVSCodeOff: Boolean(daemonStatus.autostart || daemonStatus.running),
      isAllowed: true,
      isEnabled: Boolean(daemonStatus.running),
      lockScreenSynced: daemonStatus.lockScreenSynced ?? true,
      lockScreenAnimated: daemonStatus.lockScreenAnimated ?? !IS_WIN,
      isLockScreenCustom: daemonStatus.isLockScreenCustom ?? false
    };
  },

  async getSounds() {
    const sounds = ensureSounds();
    return sounds.map(s => ({
      ...s,
      audioUrl: `/sounds/${s.file}`
    }));
  },

  async setAudio({ muted, volume, ambientSoundId } = {}) {
    if (muted !== undefined || volume !== undefined) {
      const current = await this.getStatus();
      const targetMuted = muted !== undefined ? Boolean(muted) : Boolean(current.muted);
      let targetVol = volume !== undefined ? Number(volume) : Number(current.volume ?? 0.75);
      if (Number.isNaN(targetVol)) targetVol = 0.75;
      targetVol = Math.max(0, Math.min(1, targetVol));
      const res = await runEngine(['set-audio', String(targetMuted), String(targetVol)]);
      if (!res.success) {
        throw new Error(`Failed to update audio settings: ${res.output}`);
      }
    }

    if (ambientSoundId !== undefined) {
      if (!ambientSoundId || ambientSoundId === 'none' || ambientSoundId === 'original') {
        const res = await runEngine(['set-sound', 'none']);
        if (!res.success) {
          throw new Error(`Failed to reset ambient sound: ${res.output}`);
        }
      } else {
        const sounds = ensureSounds();
        const found = sounds.find(s => s.id === ambientSoundId || s.file === ambientSoundId);
        if (!found) {
          throw new Error(`Soundscape not found: ${ambientSoundId}`);
        }
        const soundPath = path.join(SOUNDS_DIR, found.file);
        if (!fs.existsSync(soundPath)) {
          throw new Error(`Sound file missing on disk: ${soundPath}`);
        }
        const res = await runEngine(['set-sound', soundPath]);
        if (!res.success) {
          throw new Error(`Failed to set ambient sound: ${res.output}`);
        }
      }
    }

    return await this.getStatus();
  },

  async getWallpapers() {
    const items = ensureMetadata();
    const status = await this.getStatus();

    return items.map(item => ({
      ...item,
      videoUrl: `/wallpapers/${item.videoFile}`,
      thumbUrl: item.thumbFile ? `/wallpapers/${item.thumbFile}` : null,
      isActive: Boolean(status.isEnabled && status.activeWallpaper?.id === item.id),
      isDesktopActive: Boolean(status.isEnabled && status.activeWallpaper?.id === item.id),
      isLockScreenActive: Boolean(status.isEnabled && status.activeLockScreenWallpaper?.id === item.id)
    }));
  },

  _resolvePaths(idOrFilename) {
    const items = ensureMetadata();
    const target = items.find(i => i.id === idOrFilename || i.videoFile === idOrFilename);
    let filePath;
    let thumbPath = null;

    if (target) {
      filePath = path.join(WALLPAPERS_DIR, target.videoFile);
      if (!fs.existsSync(filePath)) {
        throw new Error(`Wallpaper file missing on disk: ${target.videoFile}`);
      }
      if (target.thumbFile) {
        const candidateThumb = path.join(WALLPAPERS_DIR, target.thumbFile);
        if (fs.existsSync(candidateThumb)) {
          thumbPath = candidateThumb;
        }
      }
    } else if (path.isAbsolute(idOrFilename) && fs.existsSync(idOrFilename)) {
      filePath = idOrFilename;
    } else {
      const relPath = path.join(WALLPAPERS_DIR, idOrFilename);
      if (fs.existsSync(relPath)) {
        filePath = relPath;
      } else {
        throw new Error(`Wallpaper file not found: ${idOrFilename}`);
      }
    }
    return { filePath, thumbPath, target };
  },

  async setWallpaper(idOrFilename) {
    const { filePath, thumbPath } = this._resolvePaths(idOrFilename);
    const args = thumbPath ? ['set', filePath, thumbPath] : ['set', filePath];
    const res = await runEngine(args);
    if (!res.success) {
      throw new Error(`Failed to apply wallpaper: ${res.output}`);
    }
    return await this.getStatus();
  },

  async setDesktop(idOrFilename) {
    const { filePath, thumbPath } = this._resolvePaths(idOrFilename);
    const args = thumbPath ? ['set-desktop', filePath, thumbPath] : ['set-desktop', filePath];
    const res = await runEngine(args);
    if (!res.success) {
      throw new Error(`Failed to apply desktop wallpaper: ${res.output}`);
    }
    return await this.getStatus();
  },

  async setLockScreen(idOrFilename) {
    const { filePath, thumbPath } = this._resolvePaths(idOrFilename);
    const args = thumbPath ? ['set-lockscreen', filePath, thumbPath] : ['set-lockscreen', filePath];
    const res = await runEngine(args);
    if (!res.success) {
      throw new Error(`Failed to set lock screen wallpaper: ${res.output}`);
    }
    return await this.getStatus();
  },

  async stopWallpaper() {
    const res = await runEngine(['stop']);
    if (!res.success) {
      throw new Error(`Failed to stop wallpaper: ${res.output}`);
    }
    return await this.getStatus();
  },

  async allowWallpaper(allow = true, fallbackId = null) {
    if (!allow) {
      return await this.stopWallpaper();
    }

    const res = await runEngine(['allow']);
    if (!res.success) {
      // If no wallpaper was ever configured yet, auto-apply selected or first wallpaper
      const items = ensureMetadata();
      const target = (fallbackId && items.find(i => i.id === fallbackId)) || items[0];
      if (target) {
        return await this.setWallpaper(target.id);
      }
      throw new Error(`Failed to update wallpaper permission: ${res.output}`);
    }
    return await this.getStatus();
  },

  async syncLockScreen() {
    const res = await runEngine(['sync-lockscreen']);
    if (!res.success) {
      throw new Error(`Failed to sync lock screen: ${res.output}`);
    }
    return await this.getStatus();
  },

  async toggleAutostart(enable) {
    const action = enable ? 'install-daemon' : 'uninstall-daemon';
    const res = await runEngine([action]);
    if (!res.success) {
      throw new Error(`Failed to update autostart: ${res.output}`);
    }
    return await this.getStatus();
  },

  async importVideoUrl(videoUrl, title = 'Custom Live Video') {
    if (!videoUrl || !/^https?:\/\//i.test(videoUrl)) {
      throw new Error('Valid HTTP/HTTPS video URL required');
    }

    const timestamp = Date.now();
    const videoFile = `custom_${timestamp}.mp4`;
    const thumbFile = `custom_${timestamp}_thumb.jpg`;
    const videoPath = path.join(WALLPAPERS_DIR, videoFile);
    const thumbPath = path.join(WALLPAPERS_DIR, thumbFile);

    let downloaded = false;
    try {
      const resp = await fetch(videoUrl, { redirect: 'follow' });
      if (resp.ok) {
        const buffer = Buffer.from(await resp.arrayBuffer());
        if (buffer.length >= 1000) {
          fs.writeFileSync(videoPath, buffer);
          downloaded = true;
        }
      }
    } catch (e) {}

    if (!downloaded) {
      const dlRes = await execProgram('curl', ['-sL', videoUrl, '-o', videoPath]);
      downloaded = dlRes.success && fs.existsSync(videoPath) && fs.statSync(videoPath).size >= 1000;
    }

    if (!downloaded) {
      if (fs.existsSync(videoPath)) fs.unlinkSync(videoPath);
      throw new Error('Failed to download video from URL or file is corrupt/empty');
    }

    try {
      if (isFragmentedMp4(videoPath)) defragmentMp4File(videoPath);
    } catch (e) {}

    const meta = await probeMediaMetadata(videoPath);
    await generateThumbnail(videoPath, thumbPath);

    const newItem = {
      id: `custom-${timestamp}`,
      title: title || `Live Video ${new Date().toLocaleDateString()}`,
      subtitle: 'Imported from Source Link',
      category: 'Custom Live',
      tags: meta.hasAudio ? ['Custom', 'Live', 'Sound'] : ['Custom', 'Live'],
      videoFile,
      thumbFile: fs.existsSync(thumbPath) ? thumbFile : null,
      resolution: meta.resolution,
      fps: meta.fps,
      duration: meta.duration,
      hasAudio: meta.hasAudio,
      soundName: meta.hasAudio ? 'Embedded Audio' : null,
      isPreset: false,
      sourceUrl: videoUrl,
      createdAt: new Date().toISOString()
    };

    const items = ensureMetadata();
    items.unshift(newItem);
    saveMetadata(items);

    return newItem;
  },

  async handleUploadedFile(file, title) {
    if (!file) throw new Error('No file uploaded');

    const timestamp = Date.now();
    const ext = path.extname(file.originalname).toLowerCase() || '.mp4';
    const videoFile = `custom_${timestamp}${ext}`;
    const thumbFile = `custom_${timestamp}_thumb.jpg`;
    const videoPath = path.join(WALLPAPERS_DIR, videoFile);
    const thumbPath = path.join(WALLPAPERS_DIR, thumbFile);

    fs.renameSync(file.path, videoPath);

    try {
      if (ext === '.mp4' && isFragmentedMp4(videoPath)) defragmentMp4File(videoPath);
    } catch (e) {}

    await generateThumbnail(videoPath, thumbPath);
    const meta = await probeMediaMetadata(videoPath);

    const newItem = {
      id: `custom-${timestamp}`,
      title: title || file.originalname.replace(/\.[^/.]+$/, ''),
      subtitle: IS_WIN ? 'Uploaded from Windows PC' : 'Uploaded from Mac',
      category: 'Custom Live',
      tags: meta.hasAudio ? ['Upload', 'Live', 'Sound'] : ['Upload', 'Live'],
      videoFile,
      thumbFile: fs.existsSync(thumbPath) ? thumbFile : null,
      resolution: meta.resolution,
      fps: meta.fps,
      duration: meta.duration,
      hasAudio: meta.hasAudio,
      soundName: meta.hasAudio ? 'Embedded Audio' : null,
      isPreset: false,
      createdAt: new Date().toISOString()
    };

    const items = ensureMetadata();
    items.unshift(newItem);
    saveMetadata(items);

    return newItem;
  },

  async deleteWallpaper(id) {
    const items = ensureMetadata();
    const index = items.findIndex(i => i.id === id);
    if (index === -1) throw new Error('Wallpaper not found');

    const item = items[index];
    if (item.isPreset) throw new Error('Cannot delete built-in presets');

    // If this custom wallpaper is currently playing on Windows, stop daemon first to release file lock
    const status = await this.getStatus();
    if (status.running && status.activeWallpaper?.id === id) {
      await this.stopWallpaper();
    }

    const vPath = path.join(WALLPAPERS_DIR, item.videoFile);
    const tPath = item.thumbFile ? path.join(WALLPAPERS_DIR, item.thumbFile) : null;
    if (fs.existsSync(vPath)) fs.unlinkSync(vPath);
    if (tPath && fs.existsSync(tPath)) fs.unlinkSync(tPath);

    items.splice(index, 1);
    saveMetadata(items);
    return { success: true };
  }
};

module.exports = wallpaperService;
