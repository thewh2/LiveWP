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
    const ambientLight = new THREE.AmbientLight(0x222638, 1.2);
    this.scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffeedd, 1.8);
    keyLight.position.set(4, 6, 4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x4060ff, 0.8);
    fillLight.position.set(-4, 3, -2);
    this.scene.add(fillLight);

    // Dynamic screen glow light casting down on keyboard
    this.screenGlowLight = new THREE.PointLight(0xff7700, 1.2, 3);
    this.screenGlowLight.position.set(0, 1.4, 0.3);
    this.scene.add(this.screenGlowLight);
  }

  createLoqKeyboardTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 384;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Matte black keyboard well
    ctx.fillStyle = '#0e1015';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle 4-zone RGB / LOQ cyan-amber ambient underglow
    const glow = ctx.createLinearGradient(0, 0, canvas.width, 0);
    glow.addColorStop(0, 'rgba(0, 212, 255, 0.22)');
    glow.addColorStop(0.35, 'rgba(56, 189, 248, 0.20)');
    glow.addColorStop(0.7, 'rgba(255, 119, 0, 0.18)');
    glow.addColorStop(1, 'rgba(0, 212, 255, 0.22)');
    ctx.fillStyle = glow;
    ctx.fillRect(14, 14, canvas.width - 28, canvas.height - 28);

    const drawKey = (x, y, w, h, accentColor = 'rgba(0, 216, 255, 0.42)') => {
      ctx.fillStyle = '#181c24';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    };

    // Main keyboard rows (left 74% width) + Numpad (right 22% width)
    const rows = [
      { count: 14, numCount: 4, h: 42 },
      { count: 14, numCount: 4, h: 52 },
      { count: 13, numCount: 4, h: 52 },
      { count: 12, numCount: 4, h: 52 },
      { count: 11, numCount: 4, h: 52 },
      { count: 8, numCount: 3, h: 54 }
    ];

    let curY = 20;
    const mainW = 740;
    const numX = 788;
    const numW = 216;
    const gap = 6;

    rows.forEach((row, rIdx) => {
      // Main block
      let curX = 20;
      const keyW = (mainW - gap * (row.count - 1)) / row.count;
      for (let c = 0; c < row.count; c++) {
        let w = keyW;
        if (rIdx === 5 && c === 3) {
          w = keyW * 3.4; // Spacebar
        } else if (rIdx === 5 && c > 3) {
          w = keyW * 0.65;
        }
        const isWasd = (rIdx === 2 && c === 2) || (rIdx === 3 && c >= 1 && c <= 3);
        const accent = isWasd ? 'rgba(0, 238, 255, 0.85)' : 'rgba(130, 180, 220, 0.34)';
        if (curX + w <= 20 + mainW + 4) {
          drawKey(curX, curY, w, row.h, accent);
        }
        curX += w + gap;
      }

      // Numpad block
      let nx = numX;
      const nKeyW = (numW - gap * (row.numCount - 1)) / row.numCount;
      for (let c = 0; c < row.numCount; c++) {
        let nw = nKeyW;
        if (rIdx === 5 && c === 0) nw = nKeyW * 2 + gap;
        if (nx + nw <= numX + numW + 2) {
          drawKey(nx, curY, nw, row.h, 'rgba(130, 180, 220, 0.34)');
        }
        nx += nw + gap;
      }

      curY += row.h + gap;
    });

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

    // Luna Grey brushed metallic lid surface
    const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    bg.addColorStop(0, '#626975');
    bg.addColorStop(0.5, '#727a87');
    bg.addColorStop(1, '#585f6b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle horizontal rear-lid styling groove
    ctx.fillStyle = 'rgba(20, 24, 32, 0.16)';
    ctx.fillRect(0, canvas.height - 62, canvas.width, 3);

    // Signature centered Lenovo LOQ stylized emblem
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height * 0.48);
    ctx.fillStyle = '#e5e9f0';
    ctx.strokeStyle = '#e5e9f0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // "L"
    ctx.font = '800 96px "Segoe UI", Arial, sans-serif';
    ctx.fillText('L', -96, 0);

    // Split geometric "O" (signature LOQ motif)
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0.22, Math.PI - 0.22);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 36, Math.PI + 0.22, Math.PI * 2 - 0.22);
    ctx.stroke();

    // "Q"
    ctx.fillText('Q', 98, 0);
    ctx.restore();

    // Small "Lenovo" badge plaque on bottom-left corner of lid
    ctx.fillStyle = 'rgba(30, 34, 43, 0.85)';
    ctx.fillRect(36, canvas.height - 108, 128, 34);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, canvas.height - 108, 128, 34);
    ctx.fillStyle = '#d8dee9';
    ctx.font = '700 20px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Lenovo', 100, canvas.height - 91);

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

    ctx.fillStyle = '#111319';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#9aa4b5';
    ctx.font = '700 24px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('L E N O V O   L O Q', canvas.width / 2, canvas.height / 2);

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  }

  buildMacModel() {
    this.laptopGroup = new THREE.Group();

    // Lenovo LOQ Luna Grey & Gunmetal Materials
    const lunaGreyMaterial = new THREE.MeshStandardMaterial({
      color: 0x676f7d,
      metalness: 0.62,
      roughness: 0.34
    });

    const gunmetalMaterial = new THREE.MeshStandardMaterial({
      color: 0x1d212a,
      metalness: 0.55,
      roughness: 0.45
    });

    const bezelMaterial = new THREE.MeshStandardMaterial({
      color: 0x101218,
      roughness: 0.55
    });

    const trackpadMaterial = new THREE.MeshStandardMaterial({
      color: 0x4b525e,
      metalness: 0.4,
      roughness: 0.42
    });

    const keyboardTex = this.createLoqKeyboardTexture();
    const keyboardMaterial = new THREE.MeshStandardMaterial({
      map: keyboardTex || undefined,
      color: keyboardTex ? 0xffffff : 0x11141c,
      roughness: 0.45,
      metalness: 0.15
    });

    const glassMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.12,
      metalness: 0.05,
      opacity: 0.05,
      transparent: true,
      depthWrite: false
    });

    this.ventAccentMat = new THREE.MeshBasicMaterial({ color: 0x00d8ff });
    this.powerRingMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });

    // --- Lenovo LOQ Base Chassis ---
    const baseWidth = 3.46;
    const baseHeight = 0.11;
    const baseDepth = 2.28;

    const baseGeometry = new THREE.BoxGeometry(baseWidth, baseHeight, baseDepth);
    const baseMesh = new THREE.Mesh(baseGeometry, lunaGreyMaterial);
    baseMesh.position.y = baseHeight / 2;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    this.laptopGroup.add(baseMesh);

    // Signature LOQ Rear Thermal Shelf behind forward-mounted hinge
    const shelfDepth = 0.28;
    const shelfGeo = new THREE.BoxGeometry(baseWidth + 0.02, baseHeight + 0.012, shelfDepth);
    const shelfMesh = new THREE.Mesh(shelfGeo, gunmetalMaterial);
    shelfMesh.position.set(0, baseHeight / 2 + 0.004, -baseDepth / 2 + shelfDepth / 2);
    shelfMesh.castShadow = true;
    this.laptopGroup.add(shelfMesh);

    // Dual rear exhaust vent accent strips + subtle vent grilles
    [-1.12, 1.12].forEach((vx) => {
      const ventBlock = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.055, 0.03),
        bezelMaterial
      );
      ventBlock.position.set(vx, baseHeight / 2, -baseDepth / 2 - 0.005);
      this.laptopGroup.add(ventBlock);

      const accentLine = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.012, 0.012),
        this.ventAccentMat
      );
      accentLine.position.set(vx, baseHeight / 2 + 0.024, -baseDepth / 2 - 0.012);
      this.laptopGroup.add(accentLine);
    });

    // Full-size LOQ Keyboard (with Numpad) recessed deck
    const keyboardGeo = new THREE.BoxGeometry(3.16, 0.006, 1.06);
    const keyboardMesh = new THREE.Mesh(keyboardGeo, keyboardMaterial);
    keyboardMesh.position.set(0, baseHeight + 0.003, -0.22);
    this.laptopGroup.add(keyboardMesh);

    // Centered LOQ Circular Power Button + LED Ring above keyboard
    const powerBtnBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.008, 24),
      bezelMaterial
    );
    powerBtnBase.position.set(0, baseHeight + 0.003, -0.85);
    this.laptopGroup.add(powerBtnBase);

    const powerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.024, 0.038, 24),
      this.powerRingMat
    );
    powerRing.rotation.x = -Math.PI / 2;
    powerRing.position.set(0, baseHeight + 0.009, -0.85);
    this.laptopGroup.add(powerRing);

    // Offset Precision Touchpad (shifted slightly left under spacebar, like Lenovo LOQ)
    const trackpadGeo = new THREE.BoxGeometry(1.06, 0.006, 0.72);
    const trackpadMesh = new THREE.Mesh(trackpadGeo, trackpadMaterial);
    trackpadMesh.position.set(-0.28, baseHeight + 0.002, 0.68);
    this.laptopGroup.add(trackpadMesh);

    // Dual Hinges connecting thermal shelf & display lid
    const hingeZ = -baseDepth / 2 + shelfDepth + 0.01;
    [-1.08, 1.08].forEach((hx) => {
      const hinge = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 0.34, 16),
        gunmetalMaterial
      );
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(hx, baseHeight + 0.012, hingeZ);
      this.laptopGroup.add(hinge);
    });

    // --- Lenovo LOQ Screen Lid (Hinged ahead of rear thermal shelf) ---
    const lidGroup = new THREE.Group();
    lidGroup.position.set(0, baseHeight + 0.01, hingeZ);

    const lidWidth = 3.44;
    const lidHeight = 2.04;
    const lidDepth = 0.055;

    // Back lid textured with Lenovo LOQ branding
    const lidBackTex = this.createLoqLidLogoTexture();
    const lidBackMat = new THREE.MeshStandardMaterial({
      map: lidBackTex || undefined,
      color: lidBackTex ? 0xffffff : 0x676f7d,
      metalness: 0.62,
      roughness: 0.34
    });

    const lidGeometry = new THREE.BoxGeometry(lidWidth, lidHeight, lidDepth);
    const lidMaterials = [
      lunaGreyMaterial, // right
      lunaGreyMaterial, // left
      lunaGreyMaterial, // top
      lunaGreyMaterial, // bottom
      bezelMaterial,    // front bezel face
      lidBackMat        // back lid with LOQ logo
    ];
    const lidMesh = new THREE.Mesh(lidGeometry, lidMaterials);
    lidMesh.position.set(0, lidHeight / 2, 0);
    lidMesh.castShadow = true;
    lidGroup.add(lidMesh);

    // Iconic Lenovo LOQ Top Webcam Notch Bump + Camera Lens
    const camBump = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.046, lidDepth),
      lunaGreyMaterial
    );
    camBump.position.set(0, lidHeight + 0.018, 0);
    lidGroup.add(camBump);

    const camLens = new THREE.Mesh(
      new THREE.CircleGeometry(0.016, 16),
      new THREE.MeshBasicMaterial({ color: 0x1b2838 })
    );
    camLens.position.set(0, lidHeight + 0.012, lidDepth / 2 + 0.002);
    lidGroup.add(camLens);

    // Screen Display Plane (16:9 widescreen, starts with safe placeholder until video decodes)
    const screenWidth = 3.20;
    const screenHeight = 1.80;
    const screenGeometry = new THREE.PlaneGeometry(screenWidth, screenHeight);

    this.fallbackTexture = this.createPlaceholderTexture();
    this.screenMaterial = new THREE.MeshBasicMaterial({
      map: this.fallbackTexture
    });

    this.screenMesh = new THREE.Mesh(screenGeometry, this.screenMaterial);
    this.screenMesh.position.set(0, lidHeight / 2 + 0.04, lidDepth / 2 + 0.003);
    lidGroup.add(this.screenMesh);

    // Subtle anti-glare glass overlay
    const glassOverlay = new THREE.Mesh(screenGeometry, glassMaterial);
    glassOverlay.position.set(0, lidHeight / 2 + 0.04, lidDepth / 2 + 0.005);
    lidGroup.add(glassOverlay);

    // Lower bezel "LENOVO LOQ" chin strip
    const chinTex = this.createLoqChinBadgeTexture();
    if (chinTex) {
      const chinMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.11),
        new THREE.MeshBasicMaterial({ map: chinTex })
      );
      chinMesh.position.set(0, 0.075, lidDepth / 2 + 0.003);
      lidGroup.add(chinMesh);
    }

    // Tilt screen open at natural gaming laptop viewing angle
    lidGroup.rotation.x = -Math.PI * 0.085;

    this.laptopGroup.add(lidGroup);
    this.scene.add(this.laptopGroup);

    // Floor Reflection Plane
    const floorGeo = new THREE.PlaneGeometry(16, 16);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x07080d,
      roughness: 0.6,
      metalness: 0.4
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  setupChakraParticles() {
    const particleCount = 180;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);

    const chakraColors = [
      new THREE.Color(0xff7700), // Orange
      new THREE.Color(0xffaa00), // Gold
      new THREE.Color(0xff2a4b), // Sharingan Red
      new THREE.Color(0x00e5ff)  // Chidori Cyan
    ];

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 6;
      positions[i * 3 + 1] = Math.random() * 3.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 6;

      const c = chakraColors[Math.floor(Math.random() * chakraColors.length)];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 0.045,
      vertexColors: true,
      transparent: true,
      opacity: 0.7,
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
