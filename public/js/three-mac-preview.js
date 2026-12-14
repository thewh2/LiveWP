/**
 * LiveXP 3D Device Preview Stage
 * Interactive Three.js 3D display model with safe real-time video texture mapping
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

    // 6. Build 3D Laptop Model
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

  buildMacModel() {
    this.laptopGroup = new THREE.Group();

    // Materials
    const aluminumMaterial = new THREE.MeshStandardMaterial({
      color: 0x22262d, // Space Gray
      metalness: 0.85,
      roughness: 0.25
    });

    const darkPlasticMaterial = new THREE.MeshStandardMaterial({
      color: 0x12141a,
      roughness: 0.6
    });

    const keyboardMaterial = new THREE.MeshStandardMaterial({
      color: 0x0c0e12,
      roughness: 0.5
    });

    const glassMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.12,
      metalness: 0.05,
      opacity: 0.06,
      transparent: true,
      depthWrite: false
    });

    // --- Base Unit ---
    const baseWidth = 3.2;
    const baseHeight = 0.08;
    const baseDepth = 2.1;

    const baseGeometry = new THREE.BoxGeometry(baseWidth, baseHeight, baseDepth);
    const baseMesh = new THREE.Mesh(baseGeometry, aluminumMaterial);
    baseMesh.position.y = baseHeight / 2;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    this.laptopGroup.add(baseMesh);

    // Keyboard well & Trackpad
    const trackpadGeo = new THREE.BoxGeometry(1.0, 0.005, 0.7);
    const trackpadMesh = new THREE.Mesh(trackpadGeo, darkPlasticMaterial);
    trackpadMesh.position.set(0, baseHeight + 0.002, 0.55);
    this.laptopGroup.add(trackpadMesh);

    const keyboardGeo = new THREE.BoxGeometry(2.8, 0.005, 1.05);
    const keyboardMesh = new THREE.Mesh(keyboardGeo, keyboardMaterial);
    keyboardMesh.position.set(0, baseHeight + 0.002, -0.4);
    this.laptopGroup.add(keyboardMesh);

    // --- Screen Lid (Hinged) ---
    const lidGroup = new THREE.Group();
    lidGroup.position.set(0, baseHeight, -baseDepth / 2);

    const lidWidth = 3.2;
    const lidHeight = 2.05;
    const lidDepth = 0.05;

    // Back cover
    const lidGeometry = new THREE.BoxGeometry(lidWidth, lidHeight, lidDepth);
    const lidMesh = new THREE.Mesh(lidGeometry, aluminumMaterial);
    lidMesh.position.set(0, lidHeight / 2, 0);
    lidMesh.castShadow = true;
    lidGroup.add(lidMesh);

    // Screen Display Plane (starts with safe placeholder until video decodes a frame)
    const screenWidth = 3.0;
    const screenHeight = 1.88;
    const screenGeometry = new THREE.PlaneGeometry(screenWidth, screenHeight);

    this.fallbackTexture = this.createPlaceholderTexture();
    this.screenMaterial = new THREE.MeshBasicMaterial({
      map: this.fallbackTexture
    });

    this.screenMesh = new THREE.Mesh(screenGeometry, this.screenMaterial);
    this.screenMesh.position.set(0, lidHeight / 2, lidDepth / 2 + 0.002);
    lidGroup.add(this.screenMesh);

    // Glossy glass overlay
    const glassOverlay = new THREE.Mesh(screenGeometry, glassMaterial);
    glassOverlay.position.set(0, lidHeight / 2, lidDepth / 2 + 0.004);
    lidGroup.add(glassOverlay);

    // Apple Logo on Back
    const logoGeometry = new THREE.CircleGeometry(0.12, 32);
    const logoMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const logoMesh = new THREE.Mesh(logoGeometry, logoMaterial);
    logoMesh.position.set(0, lidHeight / 2, -lidDepth / 2 - 0.001);
    logoMesh.rotation.y = Math.PI;
    lidGroup.add(logoMesh);

    // Tilt screen open at ~105 degrees (natural laptop viewing angle)
    lidGroup.rotation.x = -Math.PI * 0.08;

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
