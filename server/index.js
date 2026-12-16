// LiveWP — Developed & Authored by TheWH2 (https://github.com/thewh2)
const express = require('express');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const wallpaperService = require('./wallpaper-service');

const app = express();
const PORT = process.env.PORT || 4242;
const IS_WIN = process.platform === 'win32';
const OS_LABEL = IS_WIN ? 'Windows' : 'Mac';

const upload = multer({
  dest: path.join(__dirname, '../public/wallpapers/temp_uploads'),
  limits: { fileSize: 500 * 1024 * 1024 } // 500 MB max video size
});

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend assets
app.use(express.static(path.join(__dirname, '../public')));

app.get('/api/wallpapers/:id/display.mp4', require('./display-export'));

// API Routes
app.get('/api/status', async (req, res) => {
  try {
    const status = await wallpaperService.getStatus();
    res.json({ success: true, data: status });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/wallpapers', async (req, res) => {
  try {
    const list = await wallpaperService.getWallpapers();
    res.json({ success: true, data: list });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/sounds', async (req, res) => {
  try {
    const list = await wallpaperService.getSounds();
    res.json({ success: true, data: list });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/audio', async (req, res) => {
  try {
    const { muted, volume, ambientSoundId } = req.body || {};
    const status = await wallpaperService.setAudio({ muted, volume, ambientSoundId });
    res.json({ success: true, message: 'Audio settings updated', data: status });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/set', async (req, res) => {
  try {
    const { id, filename } = req.body;
    const target = id || filename;
    if (!target) {
      return res.status(400).json({ success: false, error: 'Target wallpaper id or filename required' });
    }
    const status = await wallpaperService.setWallpaper(target);
    res.json({ success: true, message: `Wallpaper applied to ${OS_LABEL} desktop & synced with lock screen`, data: status });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/set-desktop', async (req, res) => {
  try {
    const { id, filename } = req.body;
    const target = id || filename;
    if (!target) {
      return res.status(400).json({ success: false, error: 'Target wallpaper id or filename required' });
    }
    const status = await wallpaperService.setDesktop(target);
    res.json({ success: true, message: `Wallpaper applied to ${OS_LABEL} desktop only`, data: status });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/set-lockscreen', async (req, res) => {
  try {
    const { id, filename } = req.body;
    const target = id || filename;
    if (!target) {
      return res.status(400).json({ success: false, error: 'Target wallpaper id or filename required' });
    }
    const status = await wallpaperService.setLockScreen(target);
    res.json({ success: true, message: `Wallpaper applied to ${OS_LABEL} Lock Screen`, data: status });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/stop', async (req, res) => {
  try {
    const status = await wallpaperService.stopWallpaper();
    res.json({ success: true, message: 'Live wallpaper stopped and disallowed', data: status });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/allow', async (req, res) => {
  try {
    const { allow, id } = req.body || {};
    const status = await wallpaperService.allowWallpaper(allow !== false, id);
    res.json({ success: true, message: allow !== false ? 'Live wallpaper allowed & active' : 'Live wallpaper disallowed & stopped', data: status });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/sync-lockscreen', async (req, res) => {
  try {
    const status = await wallpaperService.syncLockScreen();
    res.json({ success: true, message: `${OS_LABEL} Lock Screen synchronized with wallpaper frame`, data: status });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/autostart', async (req, res) => {
  try {
    const { enable } = req.body;
    const status = await wallpaperService.toggleAutostart(enable);
    res.json({ success: true, message: `Background autostart ${enable ? 'enabled' : 'disabled'}`, data: status });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/import-url', async (req, res) => {
  try {
    const { url, title, applyImmediately } = req.body;
    if (!url) {
      return res.status(400).json({ success: false, error: 'Video URL is required' });
    }
    const newItem = await wallpaperService.importVideoUrl(url, title);
    let status = null;
    if (applyImmediately) {
      status = await wallpaperService.setWallpaper(newItem.id);
    }
    res.json({ success: true, item: newItem, status });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/upload', upload.single('video'), async (req, res) => {
  try {
    const file = req.file;
    const title = req.body.title;
    const applyImmediately = req.body.applyImmediately === 'true';

    if (!file) {
      return res.status(400).json({ success: false, error: 'No video file provided' });
    }

    const newItem = await wallpaperService.handleUploadedFile(file, title);
    let status = null;
    if (applyImmediately) {
      status = await wallpaperService.setWallpaper(newItem.id);
    }
    res.json({ success: true, item: newItem, status });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/delete', async (req, res) => {
  try {
    const { id } = req.body;
    if (!id) return res.status(400).json({ success: false, error: 'Wallpaper id required' });
    const result = await wallpaperService.deleteWallpaper(id);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Fallback route
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Start server
const server = app.listen(PORT, async () => {
  if (IS_WIN) {
    await wallpaperService.ensureEngine().catch(() => {});
  }
  console.log(`\n======================================================`);
  console.log(`  🌟 TheWH2 | LiveWP 3D Live Wallpaper Studio (${OS_LABEL} Engine)`);
  console.log(IS_WIN
    ? `  🔗 Connected to Windows Native WorkerW / WPF Engine`
    : `  🔗 Connected to macOS Native AVPlayer Subsystem`);
  console.log(`  🌐 Web UI: http://localhost:${PORT}`);
  console.log(IS_WIN
    ? `  🛡️  Persistence: Windows Startup Run key configured`
    : `  🛡️  Persistence: LaunchAgent keepalive configured`);
  console.log(`======================================================\n`);
});

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.log(`\nTheWH2 | LiveWP Studio is already running on http://localhost:${PORT}.`);
    console.log(`Open http://localhost:${PORT} in your browser, or stop the existing Node process before restarting.`);
    process.exit(0);
  }
  throw err;
});
