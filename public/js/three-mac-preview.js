/**
 * LiveWP 3D Lenovo LOQ Preview Stage
 * Interactive Three.js 3D Lenovo LOQ laptop model with real-time video texture mapping
 */

class MacPreviewStage {
  constructor(containerId, videoElementId) {
    this.container = document.getElementById(containerId);
    this.video = document.getElementById(videoElementId);
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.screenMesh = null;
    this.screenMaterial = null;
    this.videoTexture = null;
    this.fallbackTexture = null;
    this.textureLoader = new THREE.TextureLoader();
    this.laptopGroup = null;
    this.screenGlowLight = null;
    this.powerRingMat = null;
    this.ventAccentMat = null;
    this.particles = null;
    this.isRotating = false;
    this.isVideoReady = false;
    this.loadToken = 0;
    this.isPageVisible = !document.hidden;
    this.animFrameId = null;

    this.init();
  }

  init() {
    if (!this.container) return;

    const width = this.container.clientWidth || 600;
    const height = this.container.clientHeight || 420;

    // 1. Scene
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0a0c14, 0.035);

    // 2. Camera
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    this.camera.position.set(0, 2.2, 5.2);

    // 3. Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.container.appendChild(this.renderer.domElement);

    // 4. OrbitControls
    if (window.THREE && THREE.OrbitControls) {
      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.05;
      this.controls.maxPolarAngle = Math.PI / 2 + 0.1; // Don't go too far below horizon
      this.controls.minDistance = 2.5;
      this.controls.maxDistance = 8.5;
      this.controls.target.set(0, 0.6, 0);
    }

    // 5. Lighting
    this.setupLighting();

    // 6. Build 3D Lenovo LOQ Laptop Model
    this.buildMacModel();

    // 7. Particles (Shinobi Chakra Aura)
    this.setupChakraParticles();

    // 8. Video readiness listeners (prevents WebGL texImage2D: no video)
    this.bindVideoEvents();

    // 9. Event Listeners (resize + pause GPU/video rendering when tab is hidden)
    window.addEventListener('resize', () => this.onWindowResize());
    document.addEventListener('visibilitychange', () => this.onVisibilityChange());

    // 10. Render Loop
    this.animate();
  }

  onVisibilityChange() {
    this.isPageVisible = !document.hidden;
    if (this.isPageVisible) {
      if (this.video && this.video.src && this.video.paused) {
        this.video.play().catch(() => {});
      }
      if (!this.animFrameId) {
        this.animate();
      }
    } else {
      if (this.video && !this.video.paused) {
        this.video.pause();
      }
      if (this.animFrameId) {
        cancelAnimationFrame(this.animFrameId);
        this.animFrameId = null;
      }
    }
  }

  createPlaceholderTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 4;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0d1018';
      ctx.fillRect(0, 0, 4, 4);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  }

  hasValidVideoFrame() {
    return Boolean(
      this.video &&
      !this.video.error &&
      this.video.readyState >= this.video.HAVE_CURRENT_DATA &&
      this.video.videoWidth > 0 &&
      this.video.videoHeight > 0
    );
  }

  activateVideoTextureIfReady() {
    if (!this.hasValidVideoFrame()) return false;

    if (!this.videoTexture) {
      this.videoTexture = new THREE.VideoTexture(this.video);
      this.videoTexture.minFilter = THREE.LinearFilter;
      this.videoTexture.magFilter = THREE.LinearFilter;
      this.videoTexture.format = THREE.RGBAFormat;
      this.videoTexture.generateMipmaps = false;

      // Guard Three.js internal VideoTexture.update() so it never flags an unready video
      const self = this;
      this.videoTexture.update = function () {
        if (self.isVideoReady && self.hasValidVideoFrame() && !('requestVideoFrameCallback' in self.video)) {
          this.needsUpdate = true;
        }
      };
    }

    this.isVideoReady = true;
    if (this.screenMaterial && this.screenMaterial.map !== this.videoTexture) {
      this.screenMaterial.map = this.videoTexture;
      this.screenMaterial.needsUpdate = true;
    }
    this.videoTexture.needsUpdate = true;
    return true;
  }

  showFallbackTexture() {
    this.isVideoReady = false;
    if (this.screenMaterial && this.fallbackTexture && this.screenMaterial.map !== this.fallbackTexture) {
      this.screenMaterial.map = this.fallbackTexture;
      this.screenMaterial.needsUpdate = true;
    }
  }

  bindVideoEvents() {
    if (!this.video) return;

    const onReady = () => this.activateVideoTextureIfReady();
    const onNotReady = () => this.showFallbackTexture();

    this.video.addEventListener('loadeddata', onReady);
    this.video.addEventListener('canplay', onReady);
    this.video.addEventListener('playing', onReady);
    this.video.addEventListener('error', onNotReady);
    this.video.addEventListener('emptied', onNotReady);
  }

  setupLighting() {
    const ambientLight = new THREE.AmbientLight(0x363a44, 1.35);
    this.scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e8, 1.55);
    keyLight.position.set(3.2, 6.2, 4.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.left = -3.6;
    keyLight.shadow.camera.right = 3.6;
    keyLight.shadow.camera.top = 3.6;
    keyLight.shadow.camera.bottom = -3.6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.radius = 3;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x88a4d4, 0.55);
    fillLight.position.set(-4, 3.5, 1.5);
    this.scene.add(fillLight);

    const rearRimLight = new THREE.DirectionalLight(0xe4e8f0, 1.15);
    rearRimLight.position.set(-2.5, 4.2, -5.0);
    this.scene.add(rearRimLight);

    // Subtle screen ambient bounce light casting onto keyboard
    this.screenGlowLight = new THREE.PointLight(0x3b82f6, 0.65, 2.8);
    this.screenGlowLight.position.set(0, 1.4, 0.3);
    this.scene.add(this.screenGlowLight);
  }

  createLoqKeyboardTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 460;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Dark recessed keyboard well
    ctx.fillStyle = '#121418';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const drawKey = (x, y, w, h, label = '', isArrow = false) => {
      // Soft white key backlight halo
      ctx.fillStyle = 'rgba(248, 250, 255, 0.92)';
      ctx.fillRect(x, y, w, h);

      // Matte charcoal keycap inset
      ctx.fillStyle = isArrow ? '#17191e' : '#181b20';
      ctx.fillRect(x + 2.5, y + 2.5, w - 5, h - 5);

      if (label) {
        ctx.fillStyle = '#eef2f6';
        ctx.font = w > 70 ? '600 13px "Segoe UI", Arial, sans-serif' : '600 14px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + w / 2, y + h / 2);
      }
    };

    const gap = 7;
    const padX = 16;
    const mainRight = 932;
    const numX = 958;
    const numRight = canvas.width - 16;

    // Row 0: Function keys (14 main + 4 above numpad)
    const fLabels = ['Esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', 'Del'];
    const fNumLabels = ['Home', 'End', 'PgUp', 'PgDn'];
    const r0Y = 14;
    const r0H = 38;
    const fW = (mainRight - padX - gap * 13) / 14;
    for (let i = 0; i < 14; i++) {
      drawKey(padX + i * (fW + gap), r0Y, fW, r0H, fLabels[i]);
    }
    const fnW = (numRight - numX - gap * 3) / 4;
    for (let i = 0; i < 4; i++) {
      drawKey(numX + i * (fnW + gap), r0Y, fnW, r0H, fNumLabels[i]);
    }

    // Main keyboard rows (1..4)
    const rowSpecs = [
      { y: 62, h: 64, keys: [['`',1],['1',1],['2',1],['3',1],['4',1],['5',1],['6',1],['7',1],['8',1],['9',1],['0',1],['-',1],['=',1],['Backspace',2.05]] },
      { y: 134, h: 64, keys: [['Tab',1.5],['Q',1],['W',1],['E',1],['R',1],['T',1],['Y',1],['U',1],['I',1],['O',1],['P',1],['[',1],[']',1],['\\',1.55]] },
      { y: 206, h: 64, keys: [['Caps',1.8],['A',1],['S',1],['D',1],['F',1],['G',1],['H',1],['J',1],['K',1],['L',1],[';',1],["'",1],['Enter',2.25]] },
      { y: 278, h: 64, keys: [['Shift',2.3],['Z',1],['X',1],['C',1],['V',1],['B',1],['N',1],['M',1],[',',1],['.',1],['/',1],['Shift',1.75]] }
    ];

    rowSpecs.forEach((row, rIdx) => {
      const targetRight = rIdx === 3 ? mainRight - 68 : mainRight; // leave room for dropped Up arrow
      const totalUnits = row.keys.reduce((s, k) => s + k[1], 0);
      const unitW = (targetRight - padX - gap * (row.keys.length - 1)) / totalUnits;
      let cx = padX;
      for (const [lbl, units] of row.keys) {
        const kw = unitW * units;
        drawKey(cx, row.y, kw, row.h, lbl);
        cx += kw + gap;
      }
    });

    // Bottom row (Ctrl, Fn, Win, Alt, Space, Alt, Ctrl) + signature dropped arrow cluster
    const bY = 350;
    const bH = 64;
    const bottomKeys = [['Ctrl',1.2],['Fn',1.0],['Win',1.0],['Alt',1.1],['',5.2],['Alt',1.0],['Ctrl',1.1]];
    const bRight = mainRight - 208;
    const bUnits = bottomKeys.reduce((s, k) => s + k[1], 0);
    const bUnitW = (bRight - padX - gap * (bottomKeys.length - 1)) / bUnits;
    let bx = padX;
    for (const [lbl, units] of bottomKeys) {
      const kw = bUnitW * units;
      drawKey(bx, bY, kw, bH, lbl);
      bx += kw + gap;
    }

    // Signature LOQ stepped arrow cluster (Up between rows, Left/Down/Right dropped slightly lower)
    const arrowW = 58;
    const arrowH = 52;
    const leftX = mainRight - 190;
    drawKey(leftX + arrowW + gap, 304, arrowW, arrowH, '▲', true);
    drawKey(leftX, 366, arrowW, arrowH, '◀', true);
    drawKey(leftX + arrowW + gap, 366, arrowW, arrowH, '▼', true);
    drawKey(leftX + (arrowW + gap) * 2, 366, arrowW, arrowH, '▶', true);

    // 4-column Numpad (matches LOQ 15ARP9 layout with tall '+' and 'Enter')
    const nColW = (numRight - numX - gap * 3) / 4;
    const numGrid = [
      [['Num',1,1],['/',1,1],['*',1,1],['-',1,1]],
      [['7',1,1],['8',1,1],['9',1,1],['+',1,2]],
      [['4',1,1],['5',1,1],['6',1,1]],
      [['1',1,1],['2',1,1],['3',1,1],['Enter',1,2]],
      [['0',2,1],['.',1,1]]
    ];
    const rowY = [62, 134, 206, 278, 350];
    numGrid.forEach((nRow, rIdx) => {
      let col = 0;
      for (const [lbl, cs, rs] of nRow) {
        const kx = numX + col * (nColW + gap);
        const kw = nColW * cs + gap * (cs - 1);
        const kh = 64 * rs + gap * (rs - 1);
        drawKey(kx, rowY[rIdx], kw, kh, lbl);
        col += cs;
      }
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  }

  createLoqDeckTexture() {
    // Top palmrest & deck surface in Luna Grey with touchpad seam, AMD Ryzen & RTX stickers, and Lenovo edge plaque
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 680;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Warm matte Luna Grey surface (matching Lenovo LOQ 15ARP9)
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, '#5b5c60');
    grad.addColorStop(0.5, '#636469');
    grad.addColorStop(1, '#535459');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle recessed touchpad border outline (shifted left under spacebar)
    const tpX = 240;
    const tpY = 435;
    const tpW = 312;
    const tpH = 202;
    ctx.fillStyle = '#57585d';
    ctx.fillRect(tpX, tpY, tpW, tpH);
    ctx.strokeStyle = 'rgba(18, 20, 24, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(tpX, tpY, tpW, tpH);

    // AMD Ryzen 7 sticker (bottom-right palmrest)
    const stY = 554;
    ctx.fillStyle = '#202226';
    ctx.fillRect(768, stY, 60, 60);
    const ryzenGrad = ctx.createLinearGradient(768, stY, 828, stY + 60);
    ryzenGrad.addColorStop(0, '#ff6a00');
    ryzenGrad.addColorStop(1, '#4b2a14');
    ctx.fillStyle = ryzenGrad;
    ctx.fillRect(770, stY + 32, 56, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 9.5px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AMD', 798, stY + 17);
    ctx.font = '800 10.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText('RYZEN 7', 798, stY + 47);

    // NVIDIA GeForce RTX sticker
    ctx.fillStyle = '#16181c';
    ctx.fillRect(838, stY, 60, 60);
    ctx.fillStyle = '#76b900';
    ctx.fillRect(838, stY, 60, 15);
    ctx.fillStyle = '#111111';
    ctx.font = '700 8.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText('NVIDIA', 868, stY + 10.5);
    ctx.fillStyle = '#d1d5db';
    ctx.font = '600 8.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText('GEFORCE', 868, stY + 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 15px "Segoe UI", Arial, sans-serif';
    ctx.fillText('RTX', 868, stY + 48);

    // Vertical "Lenovo" dark plaque flush at right palmrest edge
    ctx.fillStyle = '#24262c';
    ctx.fillRect(968, 538, 36, 118);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(968, 538, 36, 118);
    ctx.save();
    ctx.translate(986, 597);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#b4bac4';
    ctx.font = '700 18px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Lenovo', 0, 0);
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  }

  createLoqLidLogoTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Warm matte Luna Grey lid finish
    const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    bg.addColorStop(0, '#5b5c60');
    bg.addColorStop(0.5, '#64666b');
    bg.addColorStop(1, '#525358');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Signature LOQ emblem stamped on left-center of lid (2024 LOQ 15ARP9 style)
    const drawLoqWordmark = (ox, oy, color) => {
      ctx.save();
      ctx.translate(225 + ox, canvas.height * 0.44 + oy);
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = '800 72px "Segoe UI", Arial, sans-serif';
      ctx.fillText('L', -74, 0);

      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, 0, 27, 0.24, Math.PI - 0.24);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 27, Math.PI + 0.24, Math.PI * 2 - 0.24);
      ctx.stroke();

      ctx.fillText('Q', 76, 0);
      ctx.restore();
    };
    drawLoqWordmark(1.5, 1.5, 'rgba(32, 34, 40, 0.75)');
    drawLoqWordmark(0, 0, '#d2d6de');

    // Subtle vertical "Lenovo" plaque at bottom-right corner of outer lid
    ctx.fillStyle = '#25272d';
    ctx.fillRect(canvas.width - 60, canvas.height - 144, 34, 110);
    ctx.save();
    ctx.translate(canvas.width - 43, canvas.height - 89);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#b4bac4';
    ctx.font = '700 17px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Lenovo', 0, 0);
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  }

  createLoqChinBadgeTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Transparent overlay so only subtle embossed dark-metallic LOQ lettering appears on chin
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#5b606b';
    ctx.font = '700 24px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LOQ', canvas.width / 2, canvas.height / 2);

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  }

  buildMacModel() {
    this.laptopGroup = new THREE.Group();

    // Lenovo LOQ 15ARP9 Luna Grey & Charcoal Materials
    const lunaGreyMaterial = new THREE.MeshStandardMaterial({
      color: 0x5c5e63,
      metalness: 0.36,
      roughness: 0.46
    });

    const deckTopTex = this.createLoqDeckTexture();
    const deckTopMaterial = new THREE.MeshStandardMaterial({
      map: deckTopTex || undefined,
      color: deckTopTex ? 0xffffff : 0x5c5e63,
      metalness: 0.34,
      roughness: 0.46
    });

    const gunmetalMaterial = new THREE.MeshStandardMaterial({
      color: 0x26282e,
      metalness: 0.42,
      roughness: 0.5
    });

    const bezelMaterial = new THREE.MeshStandardMaterial({
      color: 0x16181c,
      metalness: 0.14,
      roughness: 0.52
    });

    const keyboardTex = this.createLoqKeyboardTexture();
    const keyboardMaterial = new THREE.MeshStandardMaterial({
      map: keyboardTex || undefined,
      color: keyboardTex ? 0xffffff : 0x181a1f,
      roughness: 0.42,
      metalness: 0.12
    });

    const glassMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.12,
      metalness: 0.05,
      opacity: 0.05,
      transparent: true,
      depthWrite: false
    });

    this.ventAccentMat = new THREE.MeshBasicMaterial({ color: 0x3b4252 });
    this.powerRingMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

    // --- Lenovo LOQ 15ARP9 Base Chassis ---
    const baseWidth = 3.52;
    const baseHeight = 0.11;
    const baseDepth = 2.34;

    const baseMaterials = [
      lunaGreyMaterial, // right
      lunaGreyMaterial, // left
      deckTopMaterial,  // top palmrest & touchpad & stickers
      gunmetalMaterial, // bottom
      lunaGreyMaterial, // front
      gunmetalMaterial  // back
    ];
    const baseGeometry = new THREE.BoxGeometry(baseWidth, baseHeight, baseDepth);
    const baseMesh = new THREE.Mesh(baseGeometry, baseMaterials);
    baseMesh.position.y = baseHeight / 2;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    this.laptopGroup.add(baseMesh);

    // Signature LOQ Rear Port/Thermal Shelf extending behind forward hinges
    const shelfDepth = 0.25;
    const shelfGeo = new THREE.BoxGeometry(baseWidth, baseHeight + 0.008, shelfDepth);
    const shelfMesh = new THREE.Mesh(shelfGeo, gunmetalMaterial);
    shelfMesh.position.set(0, baseHeight / 2 + 0.002, -baseDepth / 2 + shelfDepth / 2);
    shelfMesh.castShadow = true;
    this.laptopGroup.add(shelfMesh);

    // Dual subtle dark rear cooling exhaust grilles on thermal shelf
    [-1.18, 1.18].forEach((vx) => {
      const ventBlock = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 0.055, 0.02),
        bezelMaterial
      );
      ventBlock.position.set(vx, baseHeight / 2, -baseDepth / 2 - 0.004);
      this.laptopGroup.add(ventBlock);

      const ventSlit = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.012, 0.012),
        this.ventAccentMat
      );
      ventSlit.position.set(vx, baseHeight / 2 + 0.016, -baseDepth / 2 - 0.01);
      this.laptopGroup.add(ventSlit);
    });

    // Recessed Full-Size Keyboard + Numpad (positioned cleanly like 15ARP9)
    const keyboardGeo = new THREE.BoxGeometry(3.26, 0.006, 1.14);
    const keyboardMesh = new THREE.Mesh(keyboardGeo, keyboardMaterial);
    keyboardMesh.position.set(0, baseHeight + 0.003, -0.22);
    this.laptopGroup.add(keyboardMesh);

    // Centered LOQ Circular Power Button with White/Theme LED Ring
    const powerBtnBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.006, 28),
      bezelMaterial
    );
    powerBtnBase.position.set(0, baseHeight + 0.003, -0.875);
    this.laptopGroup.add(powerBtnBase);

    const powerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.028, 0.041, 28),
      this.powerRingMat
    );
    powerRing.rotation.x = -Math.PI / 2;
    powerRing.position.set(0, baseHeight + 0.008, -0.875);
    this.laptopGroup.add(powerRing);

    // Dual Slim Hinges with central open gap above power button (signature LOQ 15ARP9 silhouette)
    const hingeZ = -baseDepth / 2 + shelfDepth + 0.02;
    [-1.12, 1.12].forEach((hx) => {
      const hinge = new THREE.Mesh(
        new THREE.BoxGeometry(0.30, 0.048, 0.068),
        gunmetalMaterial
      );
      hinge.position.set(hx, baseHeight + 0.015, hingeZ);
      this.laptopGroup.add(hinge);
    });

    // --- Lenovo LOQ 15ARP9 Display Lid ---
    const lidGroup = new THREE.Group();
    lidGroup.position.set(0, baseHeight + 0.018, hingeZ);

    const lidWidth = 3.50;
    const lidHeight = 2.08;
    const lidDepth = 0.048;

    const lidBackTex = this.createLoqLidLogoTexture();
    const lidBackMat = new THREE.MeshStandardMaterial({
      map: lidBackTex || undefined,
      color: lidBackTex ? 0xffffff : 0x5c5e63,
      metalness: 0.36,
      roughness: 0.46
    });

    const lidGeometry = new THREE.BoxGeometry(lidWidth, lidHeight, lidDepth);
    const lidMaterials = [
      lunaGreyMaterial, // right
      lunaGreyMaterial, // left
      bezelMaterial,    // top dark rim matching cam bump
      gunmetalMaterial, // bottom edge
      bezelMaterial,    // front dark bezel
      lidBackMat        // back lid with LOQ & Lenovo badges
    ];
    const lidMesh = new THREE.Mesh(lidGeometry, lidMaterials);
    lidMesh.position.set(0, lidHeight / 2, 0);
    lidMesh.castShadow = true;
    lidGroup.add(lidMesh);

    // Tapered Trapezoidal Webcam Notch Bump on top bezel (like 15ARP9)
    const camShape = new THREE.Shape();
    camShape.moveTo(-0.36, 0);
    camShape.lineTo(-0.29, 0.036);
    camShape.lineTo(0.29, 0.036);
    camShape.lineTo(0.36, 0);
    camShape.closePath();

    const camGeo = new THREE.ExtrudeGeometry(camShape, {
      depth: lidDepth,
      bevelEnabled: false
    });
    const camBump = new THREE.Mesh(camGeo, bezelMaterial);
    camBump.position.set(0, lidHeight - 0.002, -lidDepth / 2);
    lidGroup.add(camBump);

    const camLens = new THREE.Mesh(
      new THREE.CircleGeometry(0.014, 16),
      new THREE.MeshBasicMaterial({ color: 0x070a10 })
    );
    camLens.position.set(0, lidHeight + 0.016, lidDepth / 2 + 0.002);
    lidGroup.add(camLens);

    [-0.075, 0.075].forEach((mx) => {
      const micDot = new THREE.Mesh(
        new THREE.CircleGeometry(0.005, 10),
        new THREE.MeshBasicMaterial({ color: 0x090c12 })
      );
      micDot.position.set(mx, lidHeight + 0.016, lidDepth / 2 + 0.002);
      lidGroup.add(micDot);
    });

    // Slim-Bezel 16:9 Display Screen (starts with safe placeholder until video decodes)
    const screenWidth = 3.36;
    const screenHeight = 1.89;
    const screenGeometry = new THREE.PlaneGeometry(screenWidth, screenHeight);

    this.fallbackTexture = this.createPlaceholderTexture();
    this.screenMaterial = new THREE.MeshBasicMaterial({
      map: this.fallbackTexture
    });

    this.screenMesh = new THREE.Mesh(screenGeometry, this.screenMaterial);
    this.screenMesh.position.set(0, lidHeight / 2 + 0.044, lidDepth / 2 + 0.003);
    lidGroup.add(this.screenMesh);

    // Subtle anti-glare glass overlay
    const glassOverlay = new THREE.Mesh(screenGeometry, glassMaterial);
    glassOverlay.position.set(0, lidHeight / 2 + 0.044, lidDepth / 2 + 0.005);
    lidGroup.add(glassOverlay);

    // Subtle embossed "LOQ" on bottom bezel chin
    const chinTex = this.createLoqChinBadgeTexture();
    if (chinTex) {
      const chinMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.38, 0.048),
        new THREE.MeshStandardMaterial({
          map: chinTex,
          transparent: true,
          depthWrite: false,
          roughness: 0.45,
          metalness: 0.2
        })
      );
      chinMesh.position.set(0, 0.070, lidDepth / 2 + 0.003);
      lidGroup.add(chinMesh);
    }

    // Open angle matching Lenovo LOQ 15ARP9 presentation
    lidGroup.rotation.x = -Math.PI * 0.085;

    this.laptopGroup.add(lidGroup);
    this.scene.add(this.laptopGroup);

    // Floor Reflection Plane
    const floorGeo = new THREE.PlaneGeometry(16, 16);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x080a10,
      roughness: 0.72,
      metalness: 0.25
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  setupChakraParticles() {
    const particleCount = 110;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);

    const studioColors = [
      new THREE.Color(0x64748b), // Slate
      new THREE.Color(0x94a3b8), // Soft Steel
      new THREE.Color(0x60a5fa), // Cool Blue
      new THREE.Color(0xcbd5e1)  // Subtle Mist
    ];

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 6;
      positions[i * 3 + 1] = Math.random() * 3.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 6;

      const c = studioColors[Math.floor(Math.random() * studioColors.length)];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 0.025,
      vertexColors: true,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending
    });

    this.particles = new THREE.Points(geometry, material);
    this.scene.add(this.particles);
  }

  updateWallpaper(videoSrc, thumbSrc = null) {
    if (!this.video) return;

    const token = ++this.loadToken;
    this.showFallbackTexture();

    if (thumbSrc && this.textureLoader) {
      this.textureLoader.load(
        thumbSrc,
        (tex) => {
          if (token !== this.loadToken) {
            tex.dispose();
            return;
          }
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.generateMipmaps = false;
          const prev = this.fallbackTexture;
          this.fallbackTexture = tex;
          if (!this.isVideoReady && this.screenMaterial) {
            this.screenMaterial.map = this.fallbackTexture;
            this.screenMaterial.needsUpdate = true;
          }
          if (prev && prev !== tex) prev.dispose();
        },
        undefined,
        () => {}
      );
    }

    this.video.pause();
    this.video.src = videoSrc;
    this.video.load();
    this.video.play().catch(() => {
      if (!this.video.muted) {
        this.video.muted = true;
        this.video.play().catch(() => {});
      }
    });
  }

  setGlowColor(hexColor) {
    if (this.screenGlowLight) {
      this.screenGlowLight.color.setHex(hexColor);
    }
    if (this.powerRingMat) {
      this.powerRingMat.color.setHex(hexColor);
    }
    if (this.ventAccentMat) {
      this.ventAccentMat.color.setHex(hexColor);
    }
  }

  resetCamera() {
    if (this.controls) {
      this.controls.reset();
    }
    this.camera.position.set(0, 2.2, 5.2);
    if (this.controls) {
      this.controls.target.set(0, 0.6, 0);
    }
  }

  toggleAutoRotate() {
    this.isRotating = !this.isRotating;
    if (this.controls) {
      this.controls.autoRotate = this.isRotating;
      this.controls.autoRotateSpeed = 2.0;
    }
    return this.isRotating;
  }

  onWindowResize() {
    if (!this.container || !this.renderer || !this.camera) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  animate() {
    if (!this.isPageVisible) {
      this.animFrameId = null;
      return;
    }
    this.animFrameId = requestAnimationFrame(() => this.animate());

    if (this.controls) {
      this.controls.update();
    }

    // Animate chakra particles floating upward
    if (this.particles) {
      const positions = this.particles.geometry.attributes.position.array;
      for (let i = 1; i < positions.length; i += 3) {
        positions[i] += 0.005;
        if (positions[i] > 3.8) {
          positions[i] = 0.05;
        }
      }
      this.particles.geometry.attributes.position.needsUpdate = true;
      this.particles.rotation.y += 0.001;
    }

    if (
      this.isVideoReady &&
      this.videoTexture &&
      this.screenMaterial &&
      this.screenMaterial.map === this.videoTexture &&
      this.hasValidVideoFrame() &&
      !this.video.paused &&
      !this.video.ended
    ) {
      this.videoTexture.needsUpdate = true;
    } else if (this.screenMaterial && this.screenMaterial.map === this.videoTexture && !this.hasValidVideoFrame()) {
      this.showFallbackTexture();
    }

    this.renderer.render(this.scene, this.camera);
  }
}

window.MacPreviewStage = MacPreviewStage;
