/**
 * LiveXP 3D Live Wallpaper Studio - Frontend Application Logic
 */

document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const stageContainer = 'threeCanvasContainer';
  const stageVideo = 'previewVideo';
  let previewStage = null;

  const activeTitleEl = document.getElementById('activeTitle');
  const activeSubtitleEl = document.getElementById('activeSubtitle');
  const activeResolutionEl = document.getElementById('activeResolution');
  const activeLockScreenEl = document.getElementById('activeLockScreen');
  const activePasswordProtectionEl = document.getElementById('activePasswordProtection');
  const activeAllowedStateEl = document.getElementById('activeAllowedState');
  const applyMainBtn = document.getElementById('applyMainBtn');
  const applyLockScreenBtn = document.getElementById('applyLockScreenBtn');
  const applyDesktopBtn = document.getElementById('applyDesktopBtn');
  const syncLockScreenQuickBtn = document.getElementById('syncLockScreenQuickBtn');
  const lockscreenBanner = document.getElementById('lockscreenBanner');
  const lockscreenBannerThumb = document.getElementById('lockscreenBannerThumb');
  const lockscreenBannerTitle = document.getElementById('lockscreenBannerTitle');
  const lockscreenBannerTag = document.getElementById('lockscreenBannerTag');
  const lockscreenBannerNote = document.getElementById('lockscreenBannerNote');
  const stopBtn = document.getElementById('stopWallpaperBtn');
  const macBadge = document.getElementById('macBadge');
  const lockscreenPill = document.getElementById('lockscreenPill');
  const persistPill = document.getElementById('persistPill');
  const macDisplaysEl = document.getElementById('macDisplays');
  const wallpaperGrid = document.getElementById('wallpaperGrid');
  const collectionCountEl = document.getElementById('collectionCount');
  const filterPills = document.querySelectorAll('.filter-pill');
  const searchInput = document.getElementById('wallpaperSearchInput');

  // Sound Controls
  const previewVideoEl = document.getElementById('previewVideo');
  const ambientPreviewAudio = document.getElementById('ambientPreviewAudio');
  const previewSoundBtn = document.getElementById('previewSoundBtn');
  const macSoundIcon = document.getElementById('macSoundIcon');
  const macSoundStatusText = document.getElementById('macSoundStatusText');
  const macSoundToggleBtn = document.getElementById('macSoundToggleBtn');
  const macVolumeSlider = document.getElementById('macVolumeSlider');
  const macVolumeValue = document.getElementById('macVolumeValue');
  const soundscapeSelect = document.getElementById('soundscapeSelect');
  const stopConfirmModal = document.getElementById('stopConfirmModal');
  const stopModalDesc = document.getElementById('stopModalDesc');
  const stopModalActivePreview = document.getElementById('stopModalActivePreview');
  const stopModalThumb = document.getElementById('stopModalThumb');
  const stopModalWallpaperTitle = document.getElementById('stopModalWallpaperTitle');
  const cancelStopBtn = document.getElementById('cancelStopBtn');
  const closeStopModalBtn = document.getElementById('closeStopModalBtn');
  const confirmStopBtn = document.getElementById('confirmStopBtn');

  // Tabs
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = {
    presets: document.getElementById('tabPresets'),
    custom: document.getElementById('tabCustom'),
    import: document.getElementById('tabImport')
  };

  // State
  let wallpapers = [];
  let sounds = [];
  let macStatus = null;
  let selectedWallpaper = null;
  let activeFilter = 'all';
  let searchQuery = '';
  let previewSoundEnabled = false;
  let volumeDebounceTimer = null;
  let platformLabelsApplied = false;

  function isWindowsHost() {
    return Boolean(macStatus?.isWindows || macStatus?.platform === 'win32');
  }

  function applyPlatformLabels() {
    if (platformLabelsApplied || !macStatus) return;
    platformLabelsApplied = true;
    const isWin = isWindowsHost();
    const osName = isWin ? 'Windows' : 'macOS';
    const shortDevice = isWin ? 'Windows PC' : 'Mac';

    document.title = `LiveWP - 3D Live Wallpaper Studio for ${isWin ? 'Windows' : 'macOS'}`;
    const engineSubtitle = document.getElementById('engineSubtitle');
    if (engineSubtitle) engineSubtitle.textContent = `${osName} 3D Live Wallpaper Engine`;
    const openInfoBtnText = document.getElementById('openInfoBtnText');
    if (openInfoBtnText) openInfoBtnText.textContent = `${isWin ? 'Windows' : 'Mac'} Engine Info`;
    const stageTitleText = document.getElementById('stageTitleText');
    if (stageTitleText) stageTitleText.textContent = isWin ? 'Live 3D Lenovo LOQ Preview' : 'Live 3D Desktop Preview';
    const stageHintText = document.getElementById('stageHintText');
    if (stageHintText) stageHintText.textContent = isWin ? 'Drag to rotate 3D Lenovo LOQ • Scroll to zoom' : 'Drag to rotate 3D Laptop • Scroll to zoom';
    const soundEngineLabel = document.getElementById('soundEngineLabel');
    if (soundEngineLabel) soundEngineLabel.textContent = `${isWin ? 'Windows' : 'Mac'} Desktop Audio Engine`;
    const uploadCardTitle = document.getElementById('uploadCardTitle');
    if (uploadCardTitle) uploadCardTitle.textContent = `Upload from Your ${shortDevice}`;
    const uploadCardDesc = document.getElementById('uploadCardDesc');
    if (uploadCardDesc) {
      uploadCardDesc.textContent = isWin
        ? 'Drag and drop any video wallpaper from File Explorer. Instant preview & apply.'
        : 'Drag and drop any video wallpaper from your Mac Finder. Instant preview & apply.';
    }
    const browseFilesLabel = document.getElementById('browseFilesLabel');
    if (browseFilesLabel) browseFilesLabel.textContent = isWin ? 'Browse PC Files' : 'Browse Mac Files';

    const importApplyLabel = document.querySelector('#importUrlForm .checkbox-group span');
    if (importApplyLabel) {
      importApplyLabel.textContent = `Immediately apply to ${isWin ? 'Windows' : 'Mac'} live wallpaper once downloaded`;
    }

    const guaranteeSpan = document.querySelector('.persistence-guarantee span');
    if (guaranteeSpan) {
      guaranteeSpan.textContent = isWin
        ? 'Tip: Click any card below to apply immediately on Desktop & Lock Screen, or preview in 3D.'
        : 'Tip: Click any card below to apply immediately on Desktop & Lock Screen, or preview in 3D.';
    }

    const infoModalTitle = document.getElementById('infoModalTitle');
    const infoModalBody = document.getElementById('infoModalBody');
    if (isWin && infoModalTitle && infoModalBody) {
      infoModalTitle.textContent = 'Windows Live Engine Architecture';
      infoModalBody.innerHTML = `
        <p>This studio integrates directly with Windows 10/11 through a native WPF/MediaFoundation desktop host running behind your desktop icons.</p>
        <div>
          <strong style="color: #fff;">Behind Desktop Icons (WorkerW Layer):</strong>
          <p style="margin-top: 4px;">
            Attaches hardware-accelerated video layers directly inside Windows Explorer's desktop background host (<code>WorkerW</code> / <code>Progman</code>) so your desktop icons, taskbar, and right-click menus stay 100% interactive.
          </p>
        </div>
        <div>
          <strong style="color: #fff;">Windows Lock Screen Sync:</strong>
          <p style="margin-top: 4px;">
            Automatically extracts a crisp high-resolution frame and applies it to your Windows Lock Screen and static desktop backdrop via WinRT <code>LockScreen</code> APIs.
          </p>
        </div>
        <div>
          <strong style="color: #fff;">Persistent Startup &amp; Audio Mixer:</strong>
          <p style="margin-top: 4px;">
            Registers a lightweight Windows Startup entry so your live wallpaper resumes cleanly even after closing your IDE or browser, and pauses audio automatically when you lock your PC (<code>Win+L</code>).
          </p>
        </div>
        <div>
          <strong style="color: #fff;">Terminal CLI Control:</strong>
          <p style="margin-top: 4px;">You can also control the engine directly from PowerShell or Command Prompt:</p>
          <div class="code-box">
            # Set any video directly &amp; sync lock screen<br/>
            .\\bin\\win-live-wallpaper.exe set C:\\path\\to\\video.mp4<br/><br/>
            # Check status<br/>
            .\\bin\\win-live-wallpaper.exe status<br/><br/>
            # Stop &amp; restore original desktop<br/>
            .\\bin\\win-live-wallpaper.exe stop
          </div>
        </div>
        <div class="modal-dev-box">
          <strong>Developer</strong>
          <p>Built by <strong>TheWH2</strong> (Chandan Kumar Thakur) &mdash; <a href="https://www.chandankumarthakur.com.np" target="_blank" rel="noopener noreferrer">chandankumarthakur.com.np</a> &middot; <a href="https://github.com/thewh2/LiveWP" target="_blank" rel="noopener noreferrer">github.com/thewh2/LiveWP</a></p>
        </div>
      `;
    }
  }

  const localStudio = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  function displayPixels() {
    const ratio = window.devicePixelRatio || 1;
    const w = screen.width * ratio;
    const h = screen.height * ratio;
    const scale = Math.min(1, 8192 / Math.max(w, h), Math.sqrt(8192 * 4320 / (w * h)));
    return [w, h].map(size => Math.max(16, 2 * Math.round(size * scale / 2)));
  }

  function downloadForScreen(wallpaper) {
    if (!wallpaper) return;
    const [width, height] = displayPixels();
    const link = document.createElement('a');
    if (localStudio) {
      link.href = '/api/wallpapers/' + encodeURIComponent(wallpaper.id) + '/display.mp4?' + new URLSearchParams({ width, height });
      link.download = wallpaper.id + '.mp4';
    } else {
      link.href = wallpaper.videoUrl;
      link.download = wallpaper.videoFile || (wallpaper.id + '.mp4');
    }
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast(
      localStudio
        ? 'Preparing ' + width + ' × ' + height + ' MP4. Apply the download with your device’s wallpaper settings or live wallpaper app.'
        : 'Downloading ' + wallpaper.title + ' (' + (wallpaper.resolution || 'MP4') + ')...',
      'info'
    );
  }

  if (!localStudio) {
    document.documentElement.classList.add('device-gallery');
    if (macBadge) {
      macBadge.innerHTML = '<span class="pulse-dot"></span><span>Web Studio Online</span>';
    }
    for (const id of ['stopWallpaperBtn','lockscreenPill','persistPill','lockscreenBanner','soundMixerCard','applyDesktopBtn','applyLockScreenBtn','openInfoBtn']) {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    }
  }
  window.addEventListener('resize', () => { if (!localStudio) updateApplyButton(); });
  // Initialize 3D Mac Preview
  try {
    previewStage = new MacPreviewStage(stageContainer, stageVideo);
  } catch (err) {
    console.error('Failed to init 3D Mac Stage:', err);
  }

  // Load Initial Data
  loadAll();

  // Polling status every 4 seconds to sync seamlessly with macOS state
  if (localStudio) setInterval(fetchStatus, 4000);

  async function loadAll() {
    await Promise.all([
      fetchSounds(),
      localStudio ? fetchStatus() : Promise.resolve(),
      fetchWallpapers()
    ]);
  }

  async function fetchSounds() {
    try {
      let list = null;
      if (localStudio) {
        try {
          const res = await fetch('/api/sounds');
          const ct = res.headers.get('content-type') || '';
          if (res.ok && ct.includes('application/json')) {
            const json = await res.json();
            if (json.success && Array.isArray(json.data)) list = json.data;
          }
        } catch {}
      }
      if (!list) {
        const res = await fetch('/sounds/sounds.json');
        const raw = await res.json();
        if (Array.isArray(raw)) {
          list = raw.map(s => ({ ...s, audioUrl: `/sounds/${s.file}` }));
        }
      }
      if (Array.isArray(list)) {
        sounds = list;
        if (soundscapeSelect) {
          soundscapeSelect.innerHTML = '<option value="none">Wallpaper Built-in Sound</option>';
          sounds.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s.id;
            opt.textContent = `${s.title} (${s.category})`;
            soundscapeSelect.appendChild(opt);
          });
        }
      }
    } catch (err) {
      console.warn('Failed to fetch soundscapes:', err);
    }
  }

  async function fetchStatus() {
    try {
      const res = await fetch('/api/status');
      const json = await res.json();
      if (json.success) {
        macStatus = json.data;
        applyPlatformLabels();
        updateStatusUI();
      }
    } catch (err) {
      console.warn('Status poll offline:', err);
    }
  }

  async function fetchWallpapers() {
    try {
      let list = null;
      if (localStudio) {
        try {
          const res = await fetch('/api/wallpapers');
          const ct = res.headers.get('content-type') || '';
          if (res.ok && ct.includes('application/json')) {
            const json = await res.json();
            if (json.success && Array.isArray(json.data)) list = json.data;
          }
        } catch {}
      }
      if (!list) {
        const res = await fetch('/wallpapers/metadata.json');
        const raw = await res.json();
        if (Array.isArray(raw)) {
          list = raw.map(item => ({
            ...item,
            videoUrl: `/wallpapers/${item.videoFile}`,
            thumbUrl: item.thumbFile ? `/wallpapers/${item.thumbFile}` : null,
            isActive: false,
            isDesktopActive: false,
            isLockScreenActive: false
          }));
        }
      }
      if (Array.isArray(list)) {
        wallpapers = list;
        renderWallpapers();

        // Select the currently active wallpaper, or first preset
        if (!selectedWallpaper) {
          const activeItem = wallpapers.find(w => w.isActive);
          selectWallpaper(activeItem || wallpapers[0]);
        } else {
          // Re-sync active states
          const current = wallpapers.find(w => w.id === selectedWallpaper.id);
          if (current) selectWallpaper(current, false);
        }
      }
    } catch (err) {
      showToast('Failed to load wallpaper list', 'error');
    }
  }

  function updateStatusUI() {
    if (!macStatus) return;

    const isAllowedAndActive = Boolean(macStatus.running && (macStatus.isEnabled !== false));
    const isCustomLock = Boolean(macStatus.isLockScreenCustom);
    const lockItem = macStatus.activeLockScreenWallpaper || macStatus.activeWallpaper;

    if (isAllowedAndActive) {
      macBadge.innerHTML = `
        <span class="pulse-dot"></span>
        <span>Engine Active</span>
      `;
      macBadge.style.borderColor = 'rgba(16, 185, 129, 0.28)';
      macBadge.style.color = '#34d399';

      if (lockscreenPill) {
        lockscreenPill.style.display = 'flex';
        if (isCustomLock && lockItem) {
          const shortTitle = lockItem.title.length > 20 ? lockItem.title.substring(0, 20) + '...' : lockItem.title;
          lockscreenPill.textContent = `Lock Screen: ${shortTitle}`;
        } else {
          lockscreenPill.textContent = 'Lock Screen Synced';
        }
        lockscreenPill.style.borderColor = '';
        lockscreenPill.style.color = '';
      }
      if (activeAllowedStateEl) {
        activeAllowedStateEl.textContent = 'Display & Lock Screen Active';
        activeAllowedStateEl.style.color = '#34d399';
      }
      if (stopBtn) {
        stopBtn.innerHTML = `
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" />
          </svg>
          <span>Stop Wallpaper</span>
        `;
        stopBtn.className = 'btn btn-danger';
        stopBtn.title = 'Stop live wallpaper and restore desktop & lock screen';
      }
    } else {
      macBadge.innerHTML = `
        <span class="pulse-dot" style="background:#64748b;"></span>
        <span>Engine Stopped</span>
      `;
      macBadge.style.borderColor = 'rgba(148, 163, 184, 0.22)';
      macBadge.style.color = '#94a3b8';

      if (lockscreenPill) {
        lockscreenPill.style.display = 'none';
      }
      if (activeAllowedStateEl) {
        activeAllowedStateEl.textContent = 'Stopped';
        activeAllowedStateEl.style.color = '#94a3b8';
      }
      if (stopBtn) {
        stopBtn.innerHTML = `
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
          </svg>
          <span>Start Wallpaper</span>
        `;
        stopBtn.className = 'btn btn-primary';
        stopBtn.title = 'Start live wallpaper on desktop & lock screen';
      }
    }

    if (persistPill) {
      if (isAllowedAndActive && macStatus.autostart) {
        persistPill.textContent = isWindowsHost() ? 'Starts with Windows' : 'Persistent LaunchAgent';
        persistPill.style.display = 'flex';
      } else if (isAllowedAndActive) {
        persistPill.textContent = 'Session Active';
        persistPill.style.display = 'flex';
      } else {
        persistPill.style.display = 'none';
      }
    }

    // Lock screen status banner
    if (lockscreenBanner) {
      if (isAllowedAndActive && lockItem) {
        lockscreenBanner.style.display = 'flex';
        if (lockscreenBannerTitle) {
          lockscreenBannerTitle.textContent = lockItem.title || 'Lock Screen Wallpaper';
        }
        if (lockscreenBannerThumb) {
          lockscreenBannerThumb.src = lockItem.thumbUrl || `/wallpapers/${lockItem.thumbFile || 'pain_rinnegan_pulse_4k_thumb.jpg'}`;
        }
        if (lockscreenBannerTag) {
          if (isCustomLock) {
            lockscreenBannerTag.textContent = 'Custom Lock Screen';
            lockscreenBannerTag.style.color = '#93c5fd';
          } else {
            lockscreenBannerTag.textContent = isWindowsHost()
              ? 'Synced to Windows Lock Screen'
              : 'Synced to macOS Lock Screen';
            lockscreenBannerTag.style.color = '#34d399';
          }
        }
        if (lockscreenBannerNote) {
          const osWord = isWindowsHost() ? 'Windows' : 'macOS';
          if (isCustomLock) {
            lockscreenBannerNote.textContent = `Active on ${osWord} Lock Screen (separate from desktop)`;
          } else {
            lockscreenBannerNote.textContent = isWindowsHost()
              ? 'Still frame synced on Lock Screen • Live video on Desktop'
              : 'Live wallpaper synced across display & lock screen';
          }
        }
        if (syncLockScreenQuickBtn) {
          syncLockScreenQuickBtn.style.display = isCustomLock ? 'inline-flex' : 'none';
        }
      } else {
        lockscreenBanner.style.display = 'none';
      }
    }

    if (activeLockScreenEl) {
      if (isAllowedAndActive) {
        if (isCustomLock && lockItem) {
          const shortTitle = lockItem.title.length > 18 ? lockItem.title.substring(0, 18) + '...' : lockItem.title;
          activeLockScreenEl.textContent = shortTitle;
          activeLockScreenEl.style.color = '#93c5fd';
        } else {
          activeLockScreenEl.textContent = localStudio ? (isWindowsHost() ? 'Synced' : 'Animated') : 'Apply on device';
          activeLockScreenEl.style.color = '#34d399';
        }
      } else {
        activeLockScreenEl.textContent = 'Original Restored';
        activeLockScreenEl.style.color = '#94a3b8';
      }
    }

    if (activePasswordProtectionEl) {
      activePasswordProtectionEl.textContent = isAllowedAndActive ? 'Hardware Smooth 4K' : 'Standby';
      activePasswordProtectionEl.style.color = isAllowedAndActive ? '#e2e8f0' : '#94a3b8';
    }

    // Displays
    if (macDisplaysEl && macStatus.displays?.length) {
      const dispStr = macStatus.displays.map((d, i) => `${d.width}x${d.height}`).join(', ');
      macDisplaysEl.textContent = `Display: ${dispStr}`;
    }

    updateAudioUI();
    updateApplyButton();
  }

  function updateAudioUI() {
    if (!macStatus) return;
    const isMuted = Boolean(macStatus.muted);
    const volPct = Math.round((typeof macStatus.volume === 'number' ? macStatus.volume : 0.75) * 100);
    const activeSound = macStatus.activeSound;

    if (macVolumeSlider && document.activeElement !== macVolumeSlider) {
      macVolumeSlider.value = volPct;
    }
    if (macVolumeValue) {
      macVolumeValue.textContent = `${volPct}%`;
    }
    if (soundscapeSelect && document.activeElement !== soundscapeSelect) {
      soundscapeSelect.value = activeSound ? activeSound.id : 'none';
    }
    if (macSoundIcon) {
      macSoundIcon.innerHTML = isMuted
        ? `<svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" /></svg>`
        : `<svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" /></svg>`;
      macSoundIcon.style.color = isMuted ? '' : '#34d399';
    }
    if (macSoundStatusText) {
      const hostWord = isWindowsHost() ? 'PC' : 'Mac';
      if (isMuted) {
        macSoundStatusText.textContent = `Muted • Click to enable ${hostWord} sound`;
        macSoundStatusText.style.color = '#9ca3af';
      } else {
        const sourceLabel = activeSound
          ? `Playing: ${activeSound.title}`
          : (macStatus.activeWallpaper?.hasAudio
            ? `Playing: ${macStatus.activeWallpaper.soundName || 'Wallpaper Audio'}`
            : 'Sound On (select sound wallpaper or soundscape)');
        macSoundStatusText.textContent = `${sourceLabel} (${volPct}%)`;
        macSoundStatusText.style.color = '#34d399';
      }
    }
    if (macSoundToggleBtn) {
      if (isMuted) {
        macSoundToggleBtn.className = 'btn-sound-toggle';
        macSoundToggleBtn.textContent = 'Turn Sound On';
      } else {
        macSoundToggleBtn.className = 'btn-sound-toggle is-active';
        macSoundToggleBtn.textContent = `Mute ${isWindowsHost() ? 'PC' : 'Mac'}`;
      }
    }
    syncPreviewAudio();
  }

  function syncPreviewAudio() {
    const vol = macVolumeSlider ? Number(macVolumeSlider.value) / 100 : 0.75;
    const chosenSoundId = soundscapeSelect ? soundscapeSelect.value : 'none';
    const chosenSound = sounds.find(s => s.id === chosenSoundId);

    if (previewSoundBtn) {
      if (previewSoundEnabled) {
        previewSoundBtn.className = 'btn-preview-sound is-on';
        previewSoundBtn.innerHTML = `
          <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
          </svg>
          <span>Preview Sound On</span>`;
      } else {
        previewSoundBtn.className = 'btn-preview-sound';
        previewSoundBtn.innerHTML = `
          <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
          </svg>
          <span>Preview Muted</span>`;
      }
    }

    if (!previewSoundEnabled) {
      if (previewVideoEl) previewVideoEl.muted = true;
      if (ambientPreviewAudio) ambientPreviewAudio.pause();
      return;
    }

    if (chosenSound && ambientPreviewAudio) {
      if (previewVideoEl) previewVideoEl.muted = true;
      if (!ambientPreviewAudio.src.endsWith(chosenSound.audioUrl)) {
        ambientPreviewAudio.src = chosenSound.audioUrl;
      }
      ambientPreviewAudio.volume = Math.max(0, Math.min(1, vol));
      ambientPreviewAudio.play().catch(() => {});
    } else {
      if (ambientPreviewAudio) ambientPreviewAudio.pause();
      if (previewVideoEl) {
        previewVideoEl.muted = false;
        previewVideoEl.volume = Math.max(0, Math.min(1, vol));
      }
    }
  }

  function selectWallpaper(wp, update3D = true) {
    if (!wp) return;
    selectedWallpaper = wp;

    // Update active info panel
    if (activeTitleEl) activeTitleEl.textContent = wp.title;
    if (activeSubtitleEl) activeSubtitleEl.textContent = wp.subtitle || wp.category;
    if (activeResolutionEl) activeResolutionEl.textContent = wp.resolution || '1080p FHD';
    if (activeLockScreenEl) {
      activeLockScreenEl.textContent = localStudio ? (isWindowsHost() ? 'Synced' : 'Animated') : 'Apply on device';
      activeLockScreenEl.style.color = '#93c5fd';
    }
    if (activePasswordProtectionEl) {
      activePasswordProtectionEl.textContent = wp.fps || 'Source frame rate';
      activePasswordProtectionEl.style.color = '#e2e8f0';
    }

    // Update 3D preview screen
    if (update3D && previewStage && wp.videoUrl) {
      previewStage.updateWallpaper(wp.videoUrl, wp.thumbUrl || null);

      // Subtle display bounce glow tinted by wallpaper theme
      if (wp.id.includes('iron-man') || wp.id.includes('spider') || wp.id.includes('deadpool') || wp.id.includes('f1-red-bull') || wp.id.includes('free-fire') || wp.id.includes('itachi') || wp.id.includes('durga') || wp.id.includes('femme-soule') || wp.id.includes('yor-forger')) {
        previewStage.setGlowColor(0xdc2626);
      } else if (wp.id.includes('doctor-strange') || wp.id.includes('thanos') || wp.id.includes('jinwoo') || wp.id.includes('black-hole') || wp.id.includes('shiva') || wp.id.includes('shiv-') || wp.id.includes('pain') || wp.id.includes('jokers') || wp.id.includes('black-skull') || wp.id.includes('raiden') || wp.id.includes('marin-dark') || wp.id.includes('dark-elf') || wp.id.includes('valorant') || wp.id.includes('velina') || wp.id.includes('kda-ahri') || wp.id.includes('coven-ahri')) {
        previewStage.setGlowColor(0x6366f1);
      } else if (wp.id.includes('hulk') || wp.id.includes('dr-doom') || wp.id.includes('doctor-doom') || wp.id.includes('dark-coding') || wp.id.includes('hacker') || wp.id.includes('nature') || wp.id.includes('lake-near-forest')) {
        previewStage.setGlowColor(0x10b981);
      } else if (wp.id.includes('heart') || wp.id.includes('neon-love') || wp.id.includes('katana-pinky') || wp.id.includes('gta-6') || wp.id.includes('pubg') || wp.id.includes('evelynn')) {
        previewStage.setGlowColor(0xec4899);
      } else if (wp.id.includes('messi') || wp.id.includes('world-cup') || wp.id.includes('neymar') || wp.id.includes('cs2') || wp.id.includes('hanuman') || wp.id.includes('ganesha') || wp.id.includes('shri-ram') || wp.id.includes('lakshmi') || wp.id.includes('buddha') || wp.id.includes('jesus') || wp.id.includes('kaaba') || wp.id.includes('saraswati')) {
        previewStage.setGlowColor(0xd97706);
      } else {
        previewStage.setGlowColor(0x3b82f6);
      }
    }

    syncPreviewAudio();
    updateApplyButton();
    highlightSelectedCard();
  }

  function updateApplyButton() {
    if (!applyMainBtn || !selectedWallpaper) return;

    if (!localStudio) {
      const [width,height] = displayPixels();
      applyMainBtn.textContent = 'Download MP4 · ' + (selectedWallpaper.resolution || `${width} × ${height}`);
      if (activeAllowedStateEl) activeAllowedStateEl.textContent = 'Direct MP4 Download';
      return;
    }
    const isAllowedAndActive = Boolean(macStatus?.running && (macStatus?.isEnabled !== false));
    const isDesktopActive = isAllowedAndActive &&
      (selectedWallpaper.isDesktopActive || macStatus?.activeWallpaper?.id === selectedWallpaper.id);
    const isLockActive = isAllowedAndActive &&
      (selectedWallpaper.isLockScreenActive || macStatus?.activeLockScreenWallpaper?.id === selectedWallpaper.id);

    if (isDesktopActive && isLockActive) {
      applyMainBtn.className = 'btn-apply-main is-active';
      applyMainBtn.innerHTML = `
        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7" />
        </svg>
        <span>Active on Desktop & Lock Screen</span>
      `;
    } else {
      applyMainBtn.className = 'btn-apply-main';
      applyMainBtn.innerHTML = `
        <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
        </svg>
        <span>Apply Both (Desktop + Lock Screen)</span>
      `;
    }

    if (applyLockScreenBtn) {
      if (isLockActive) {
        applyLockScreenBtn.className = 'btn-sub-apply btn-sub-lockscreen is-active';
        applyLockScreenBtn.innerHTML = `<span>Lock Screen Active</span>`;
      } else {
        applyLockScreenBtn.className = 'btn-sub-apply btn-sub-lockscreen';
        applyLockScreenBtn.innerHTML = `
          <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <span>Lock Screen Only</span>
        `;
      }
    }

    if (applyDesktopBtn) {
      if (isDesktopActive) {
        applyDesktopBtn.className = 'btn-sub-apply btn-sub-desktop is-active';
        applyDesktopBtn.innerHTML = `<span>Desktop Active</span>`;
      } else {
        applyDesktopBtn.className = 'btn-sub-apply btn-sub-desktop';
        applyDesktopBtn.innerHTML = `
          <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          <span>Desktop Only</span>
        `;
      }
    }
  }

  function highlightSelectedCard() {
    const cards = document.querySelectorAll('.wp-card');
    cards.forEach(c => {
      if (c.dataset.id === selectedWallpaper?.id) {
        c.style.borderColor = 'var(--accent)';
        c.style.boxShadow = '0 8px 24px rgba(59, 130, 246, 0.2)';
      } else {
        c.style.borderColor = '';
        c.style.boxShadow = '';
      }
    });
  }

  function matchesFilter(wp) {
    const text = `${wp.title} ${wp.subtitle || ''} ${wp.category || ''} ${(wp.tags || []).join(' ')} ${wp.soundName || ''}`.toLowerCase();
    if (searchQuery && !text.includes(searchQuery)) return false;

    switch (activeFilter) {
      case 'samurai':
        return wp.category === 'Samurai';
      case 'gods':
        return ['Hindu Deities', 'Christianity', 'Islam', 'Buddhism', 'Faith & Sacred'].includes(wp.category) ||
          (wp.tags || []).some(t => ['god', 'gods', 'hindu', 'goddess', 'christianity', 'islam', 'buddhism', 'faith', 'sacred'].includes(String(t).toLowerCase())) ||
          text.includes('krishna') || text.includes('shiva') || text.includes('mahadev') ||
          text.includes('mahakal') || text.includes('hanuman') || text.includes('ganesha') ||
          text.includes('shri ram') || text.includes('vishnu') || text.includes('durga') ||
          text.includes('lakshmi') || text.includes('saraswati') || text.includes('buddha') ||
          text.includes('jesus') || text.includes('kaaba');
      case 'sound':
        return Boolean(wp.hasAudio);
      case 'naruto':
        return text.includes('naruto') || text.includes('uchiha') || text.includes('itachi') || text.includes('sasuke') || text.includes('akatsuki') || text.includes('kakashi') || text.includes('minato') || text.includes('madara') || text.includes('jiraiya') || text.includes('pain') || text.includes('shisui') || text.includes('rock lee') || text.includes('obito');
      case 'avengers':
        return wp.category === 'Avengers' || text.includes('avengers') || text.includes('marvel') || text.includes('iron man') || text.includes('spider-man') || text.includes('spiderman') || text.includes('thor') || text.includes('captain america') || text.includes('hulk') || text.includes('black widow') || text.includes('doctor strange') || text.includes('dr doom') || text.includes('dr. doom') || text.includes('thanos') || text.includes('miles morales') || text.includes('black panther');
      case 'sports':
        return wp.category === 'Sports' || (wp.tags || []).some(t => ['sports', 'esports', 'gaming', 'pc games', 'mobile games', 'football', 'soccer', 'formula 1', 'f1', 'racing'].includes(String(t).toLowerCase())) ||
          text.includes('messi') || text.includes('ronaldo') || text.includes('neymar') || text.includes('formula 1') || text.includes('valorant') || text.includes('counter-strike') || text.includes('cs2') || text.includes('pubg') || text.includes('free fire') || text.includes('gta');
      case 'anime':
        return Boolean(wp.hasAudio && !['Adult', 'Others', 'Sports', 'Tech & Cyber', 'Avengers', 'Nature & Relax'].includes(wp.category) && !text.includes('ocean') && !text.includes('nature') && !text.includes('black hole') && !text.includes('mclaren') && !text.includes('cyberpunk')) || text.includes('goku') || text.includes('jinwoo') || text.includes('demon slayer') || text.includes('dragon ball') || text.includes('solo leveling');
      case 'nature':
        return wp.category === 'Nature & Relax' || text.includes('rain') || text.includes('ocean') || text.includes('nature') || text.includes('forest') || text.includes('waterfall') || text.includes('lake') || text.includes('winter wonderland');
      case 'tech':
        return wp.category === 'Tech & Cyber' || text.includes('hacker') || text.includes('coding') || text.includes('matrix') || text.includes('circuit') || text.includes('cpu technology') || text.includes('neural network') || text.includes('cybersecurity') || text.includes('binary') || text.includes('mr. robot');
      case 'adult':
        return wp.category === 'Adult';
      case 'others':
        return wp.category === 'Others';
      case 'cyberpunk':
        return text.includes('cyberpunk') || text.includes('black hole') || text.includes('cosmic') || text.includes('space');
      default:
        return true;
    }
  }

  function renderWallpapers() {
    if (!wallpaperGrid) return;
    wallpaperGrid.innerHTML = '';

    if (collectionCountEl) {
      collectionCountEl.textContent = String(wallpapers.length);
    }

    const filtered = wallpapers.filter(matchesFilter);
    if (filtered.length === 0) {
      wallpaperGrid.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; padding: 40px; color: var(--text-muted);">No wallpapers match your filter. Try another category or search term.</div>';
      return;
    }

    filtered.forEach(wp => {
      const card = document.createElement('div');
      const isBoth = wp.isDesktopActive && wp.isLockScreenActive;
      const isDesk = wp.isDesktopActive && !wp.isLockScreenActive;
      const isLock = !wp.isDesktopActive && wp.isLockScreenActive;

      card.className = `wp-card ${wp.isDesktopActive ? 'active-on-mac' : (wp.isLockScreenActive ? 'active-lock-only' : '')}`;
      card.dataset.id = wp.id;

      let ribbonHtml = '';
      if (isBoth) {
        ribbonHtml = '<div class="active-ribbon both-ribbon"><span>Active on Both</span></div>';
      } else if (isDesk) {
        ribbonHtml = '<div class="active-ribbon desktop-ribbon"><span>On Desktop</span></div>';
      } else if (isLock) {
        ribbonHtml = '<div class="active-ribbon lockscreen-ribbon"><span>On Lock Screen</span></div>';
      }

      card.innerHTML = `
        <div class="card-media">
          <img src="${wp.thumbUrl || '/wallpapers/pain_rinnegan_pulse_4k_thumb.jpg'}" alt="${wp.title}" loading="lazy" />
          <video src="${wp.videoUrl}" loop muted playsinline preload="none"></video>
          ${ribbonHtml}
          <div class="card-badges">
            <span class="badge ${wp.resolution && wp.resolution.includes('4K') ? 'badge-4k' : ''}">${wp.resolution || '4K UHD'}</span>
            <span class="badge fps">${wp.fps || '60 FPS'}</span>
            ${wp.hasAudio ? `<span class="badge badge-sound" title="${wp.soundName || 'Built-in Sound'}">${wp.soundName || 'With Sound'}</span>` : ''}
          </div>
        </div>
        <div class="card-content">
          <div>
            <div class="card-category">${wp.category}</div>
            <h4 class="card-title">${wp.title}</h4>
            <div class="card-subtitle">${wp.subtitle || wp.duration || ''}</div>
          </div>
          <div class="card-actions">
            <button class="btn-card-apply" data-action="apply" data-id="${wp.id}" title="Apply to both Desktop and Lock Screen">
              <span>${isBoth ? 'Active' : 'Apply'}</span>
            </button>
            <button class="btn-card-lockscreen ${wp.isLockScreenActive ? 'is-active' : ''}" data-action="lockscreen" data-id="${wp.id}" title="Set this wallpaper for Lock Screen only">
              <span>${wp.isLockScreenActive ? 'Lock Active' : 'Lock Only'}</span>
            </button>
            <button class="btn-card-preview" data-action="preview" data-id="${wp.id}" title="Preview in 3D Stage">
              <span>3D</span>
            </button>
          </div>
        </div>
      `;

      if (!localStudio) {
        const btn = card.querySelector('[data-action="apply"]');
        btn.textContent = 'Download MP4';
        btn.title = 'Fit to this device’s screen';
        card.querySelector('[data-action="lockscreen"]').remove();
      }
      // Hover to preview video in card
      const mediaEl = card.querySelector('.card-media');
      const videoEl = card.querySelector('.card-media video');
      mediaEl.addEventListener('mouseenter', () => {
        videoEl.play().catch(() => {});
      });
      mediaEl.addEventListener('mouseleave', () => {
        videoEl.pause();
        if (videoEl.readyState >= 1) {
          videoEl.currentTime = 0;
        }
      });

      // Click card to select & AUTO-APPLY instantly to Mac
      card.addEventListener('click', (e) => {
        const previewBtn = e.target.closest('[data-action="preview"]');
        if (previewBtn) {
          selectWallpaper(wp, true);
          return;
        }
        const lockBtn = e.target.closest('[data-action="lockscreen"]');
        if (lockBtn) {
          selectWallpaper(wp, true);
          applyLockScreenOnly(wp.id);
          return;
        }
        // Clicking card or apply button: SELECT AND AUTO-APPLY IMMEDIATELY!
        selectWallpaper(wp, true);
        applyWallpaperToMac(wp.id);
      });

      wallpaperGrid.appendChild(card);
    });

    highlightSelectedCard();
  }

  // Actions
  async function applyWallpaperToMac(id) {
    if (!localStudio) return downloadForScreen(wallpapers.find(wp => wp.id === id));
    showToast('Applying live animation to Display & Lock Screen...', 'info');
    try {
      const res = await fetch('/api/set', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const json = await res.json();
      if (json.success) {
        showToast('Live wallpaper active on Desktop & Lock Screen.', 'success');
        await fetchStatus();
        await fetchWallpapers();
      } else {
        showToast(json.error || 'Failed to set wallpaper', 'error');
      }
    } catch (err) {
      showToast('Connection error setting wallpaper: ' + err.message, 'error');
    }
  }

  async function applyLockScreenOnly(id) {
    showToast('Setting Lock Screen wallpaper...', 'info');
    try {
      const res = await fetch('/api/set-lockscreen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const json = await res.json();
      if (json.success) {
        const lockShortcut = isWindowsHost() ? 'Win+L' : 'Cmd+Ctrl+Q';
        const deviceWord = isWindowsHost() ? 'PC' : 'Mac';
        showToast(`Lock Screen updated! Lock ${deviceWord} (${lockShortcut}) to view.`, 'success');
        await fetchStatus();
        await fetchWallpapers();
      } else {
        showToast(json.error || 'Failed to set lock screen wallpaper', 'error');
      }
    } catch (err) {
      showToast('Connection error setting lock screen: ' + err.message, 'error');
    }
  }

  async function applyDesktopOnly(id) {
    showToast('Applying live wallpaper to Desktop display...', 'info');
    try {
      const res = await fetch('/api/set-desktop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const json = await res.json();
      if (json.success) {
        showToast('Desktop live wallpaper active.', 'success');
        await fetchStatus();
        await fetchWallpapers();
      } else {
        showToast(json.error || 'Failed to set desktop wallpaper', 'error');
      }
    } catch (err) {
      showToast('Connection error setting desktop: ' + err.message, 'error');
    }
  }

  async function syncLockScreenWithDesktop() {
    showToast('Synchronizing Lock Screen with current Desktop wallpaper...', 'info');
    try {
      const res = await fetch('/api/sync-lockscreen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const json = await res.json();
      if (json.success) {
        showToast('Lock Screen synchronized with desktop wallpaper frame.', 'success');
        await fetchStatus();
        await fetchWallpapers();
      } else {
        showToast(json.error || 'Failed to sync lock screen', 'error');
      }
    } catch (err) {
      showToast('Connection error syncing lock screen: ' + err.message, 'error');
    }
  }

  function openStopConfirmModal() {
    if (!stopConfirmModal) return;
    if (stopModalDesc) {
      const osName = isWindowsHost() ? 'Windows' : 'macOS';
      stopModalDesc.textContent = `This will stop the live wallpaper engine and restore your original ${osName} desktop background and lock screen.`;
    }
    const activeWp = macStatus?.activeWallpaper || selectedWallpaper;
    if (stopModalActivePreview) {
      if (activeWp) {
        if (stopModalThumb) {
          stopModalThumb.src = activeWp.thumbUrl || `/wallpapers/${activeWp.thumbFile || 'pain_rinnegan_pulse_4k_thumb.jpg'}`;
        }
        if (stopModalWallpaperTitle) {
          stopModalWallpaperTitle.textContent = activeWp.title || 'Live Wallpaper';
        }
        stopModalActivePreview.style.display = 'flex';
      } else {
        stopModalActivePreview.style.display = 'none';
      }
    }
    stopConfirmModal.classList.add('active');
  }

  function closeStopConfirmModal() {
    if (stopConfirmModal) {
      stopConfirmModal.classList.remove('active');
    }
  }

  async function executeStopWallpaper() {
    if (confirmStopBtn) {
      confirmStopBtn.disabled = true;
      confirmStopBtn.textContent = 'Stopping...';
    }
    try {
      const res = await fetch('/api/stop', { method: 'POST' });
      const json = await res.json();
      if (json.success) {
        closeStopConfirmModal();
        showToast('Live wallpaper stopped. Original background restored.', 'info');
        await fetchStatus();
        await fetchWallpapers();
      } else {
        showToast(json.error || 'Failed to stop wallpaper', 'error');
      }
    } catch (err) {
      showToast('Error stopping wallpaper: ' + err.message, 'error');
    } finally {
      if (confirmStopBtn) {
        confirmStopBtn.disabled = false;
        confirmStopBtn.textContent = 'Stop Wallpaper';
      }
    }
  }

  async function toggleOrStopWallpaper() {
    const isCurrentlyActive = Boolean(macStatus?.running);
    if (isCurrentlyActive) {
      openStopConfirmModal();
    } else {
      // Re-start
      try {
        const res = await fetch('/api/allow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ allow: true, id: selectedWallpaper?.id })
        });
        const json = await res.json();
        if (json.success) {
          showToast('Live wallpaper active on Desktop & Lock Screen.', 'success');
          await fetchStatus();
          await fetchWallpapers();
        } else {
          showToast(json.error || 'Failed to start wallpaper', 'error');
        }
      } catch (err) {
        showToast('Error starting wallpaper: ' + err.message, 'error');
      }
    }
  }

  // Event Listeners
  if (applyMainBtn) {
    applyMainBtn.addEventListener('click', () => {
      if (selectedWallpaper) {
        applyWallpaperToMac(selectedWallpaper.id);
      }
    });
  }

  if (applyLockScreenBtn) {
    applyLockScreenBtn.addEventListener('click', () => {
      if (selectedWallpaper) {
        applyLockScreenOnly(selectedWallpaper.id);
      }
    });
  }

  if (applyDesktopBtn) {
    applyDesktopBtn.addEventListener('click', () => {
      if (selectedWallpaper) {
        applyDesktopOnly(selectedWallpaper.id);
      }
    });
  }

  if (syncLockScreenQuickBtn) {
    syncLockScreenQuickBtn.addEventListener('click', syncLockScreenWithDesktop);
  }

  if (stopBtn) {
    stopBtn.addEventListener('click', toggleOrStopWallpaper);
  }

  // Mac Audio Engine & Preview Sound Listeners
  async function updateMacAudio(payload, toastMsg) {
    try {
      const res = await fetch('/api/audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (json.success) {
        macStatus = json.data;
        updateAudioUI();
        if (toastMsg) showToast(toastMsg, 'success');
      } else {
        showToast(json.error || 'Failed to update Mac audio', 'error');
      }
    } catch (err) {
      showToast('Error updating Mac audio: ' + err.message, 'error');
    }
  }

  if (macSoundToggleBtn) {
    macSoundToggleBtn.addEventListener('click', () => {
      const currentlyMuted = Boolean(macStatus?.muted ?? true);
      const nextMuted = !currentlyMuted;
      const vol = macVolumeSlider ? Number(macVolumeSlider.value) / 100 : 0.75;
      const hostWord = isWindowsHost() ? 'Windows' : 'Mac';
      updateMacAudio(
        { muted: nextMuted, volume: vol > 0.02 ? vol : 0.75 },
        nextMuted ? `🔇 ${hostWord} desktop wallpaper muted` : `🔊 ${hostWord} desktop wallpaper sound enabled!`
      );
    });
  }

  if (macVolumeSlider) {
    macVolumeSlider.addEventListener('input', () => {
      const pct = Number(macVolumeSlider.value);
      if (macVolumeValue) macVolumeValue.textContent = `${pct}%`;
      syncPreviewAudio();
      clearTimeout(volumeDebounceTimer);
      volumeDebounceTimer = setTimeout(() => {
        updateMacAudio({ muted: pct === 0, volume: pct / 100 });
      }, 150);
    });
  }

  if (soundscapeSelect) {
    soundscapeSelect.addEventListener('change', () => {
      const chosenId = soundscapeSelect.value;
      const vol = macVolumeSlider ? Number(macVolumeSlider.value) / 100 : 0.75;
      const payload = { ambientSoundId: chosenId };
      // If user picks a specific soundscape while muted, unmute so they hear it immediately
      if (chosenId !== 'none' && (macStatus?.muted ?? true)) {
        payload.muted = false;
        payload.volume = vol > 0.02 ? vol : 0.75;
      }
      updateMacAudio(
        payload,
        chosenId === 'none'
          ? '🎬 Using wallpaper built-in audio track'
          : `🎵 Soundscape applied to ${isWindowsHost() ? 'Windows' : 'Mac'} desktop!`
      );
      syncPreviewAudio();
    });
  }

  if (previewSoundBtn) {
    previewSoundBtn.addEventListener('click', () => {
      previewSoundEnabled = !previewSoundEnabled;
      syncPreviewAudio();
    });
  }

  filterPills.forEach(pill => {
    pill.addEventListener('click', () => {
      filterPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      activeFilter = pill.dataset.filter || 'all';
      renderWallpapers();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value.trim().toLowerCase();
      renderWallpapers();
    });
  }

  // 3D Stage Controls
  const resetCameraBtn = document.getElementById('resetCameraBtn');
  if (resetCameraBtn && previewStage) {
    resetCameraBtn.addEventListener('click', () => previewStage.resetCamera());
  }

  const autoRotateBtn = document.getElementById('autoRotateBtn');
  if (autoRotateBtn && previewStage) {
    autoRotateBtn.addEventListener('click', () => {
      const isRot = previewStage.toggleAutoRotate();
      autoRotateBtn.style.color = isRot ? 'var(--accent)' : '';
    });
  }

  // Tabs Switching
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const target = btn.dataset.tab;
      Object.keys(tabContents).forEach(key => {
        if (tabContents[key]) {
          tabContents[key].style.display = (key === target) ? 'block' : 'none';
        }
      });
    });
  });

  // Import from Remote Video URL
  const importForm = document.getElementById('importUrlForm');
  if (importForm) {
    importForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const urlInput = document.getElementById('importUrlInput');
      const titleInput = document.getElementById('importTitleInput');
      const applyCheck = document.getElementById('importApplyCheck');

      const url = urlInput.value.trim();
      const title = titleInput.value.trim() || 'Custom Live Wallpaper';
      const applyImmediately = localStudio && (applyCheck?.checked ?? true);

      if (!url) return;

      const submitBtn = importForm.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Downloading & Verifying...';

      showToast('Fetching video from source URL...', 'info');

      try {
        const res = await fetch('/api/import-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url, title, applyImmediately })
        });
        const json = await res.json();
        if (json.success) {
          showToast('✓ Video successfully downloaded & added!', 'success');
          urlInput.value = '';
          titleInput.value = '';
          await fetchWallpapers();
          selectWallpaper(json.item);
          // Switch to gallery
          tabBtns[0].click();
        } else {
          showToast(json.error || 'Failed to import video from URL', 'error');
        }
      } catch (err) {
        showToast('Network error importing video: ' + err.message, 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Import & Add to Library';
      }
    });
  }

  // Drag & Drop Upload
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');

  if (dropzone && fileInput) {
    dropzone.addEventListener('click', () => fileInput.click());

    ['dragenter', 'dragover'].forEach(name => {
      dropzone.addEventListener(name, (e) => {
        e.preventDefault();
        dropzone.classList.add('drag-over');
      });
    });

    ['dragleave', 'drop'].forEach(name => {
      dropzone.addEventListener(name, (e) => {
        e.preventDefault();
        dropzone.classList.remove('drag-over');
      });
    });

    dropzone.addEventListener('drop', (e) => {
      const files = e.dataTransfer.files;
      if (files.length) handleFileUpload(files[0]);
    });

    fileInput.addEventListener('change', () => {
      if (fileInput.files.length) handleFileUpload(fileInput.files[0]);
    });
  }

  async function handleFileUpload(file) {
    if (!file.type.includes('video') && !file.name.match(/\.(mp4|mov|webm)$/i)) {
      showToast('Please upload a video file (.mp4, .mov, or .webm)', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('video', file);
    formData.append('title', file.name.replace(/\.[^/.]+$/, ''));
    formData.append('applyImmediately', String(localStudio));

    const hostWord = isWindowsHost() ? 'Windows' : 'Mac';
    showToast(`Uploading ${file.name} to ${hostWord} engine...`, 'info');

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      const json = await res.json();
      if (json.success) {
        showToast(`✓ Video uploaded and applied as ${hostWord} desktop wallpaper!`, 'success');
        await fetchWallpapers();
        selectWallpaper(json.item);
        tabBtns[0].click();
      } else {
        showToast(json.error || 'Upload failed', 'error');
      }
    } catch (err) {
      showToast('Error uploading video: ' + err.message, 'error');
    }
  }

  // Toast Notification System
  function showToast(message, type = 'info') {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }

  // Custom Stop Confirmation Modal
  if (cancelStopBtn) cancelStopBtn.addEventListener('click', closeStopConfirmModal);
  if (closeStopModalBtn) closeStopModalBtn.addEventListener('click', closeStopConfirmModal);
  if (confirmStopBtn) confirmStopBtn.addEventListener('click', executeStopWallpaper);
  if (stopConfirmModal) {
    stopConfirmModal.addEventListener('click', (e) => {
      if (e.target === stopConfirmModal) closeStopConfirmModal();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeStopConfirmModal();
      if (infoModal) infoModal.classList.remove('active');
    }
  });

  // Persistence Info Modal
  const infoModal = document.getElementById('infoModal');
  const openInfoBtn = document.getElementById('openInfoBtn');
  const closeInfoBtn = document.getElementById('closeInfoBtn');

  if (openInfoBtn && infoModal) {
    openInfoBtn.addEventListener('click', () => infoModal.classList.add('active'));
  }
  if (closeInfoBtn && infoModal) {
    closeInfoBtn.addEventListener('click', () => infoModal.classList.remove('active'));
  }
  if (infoModal) {
    infoModal.addEventListener('click', (e) => {
      if (e.target === infoModal) infoModal.classList.remove('active');
    });
  }
});
