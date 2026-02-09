// game.js - Main game logic and Cesium viewer setup

class Game {
  constructor() {
    this.viewer = null;
    this.tileset = null;
    this.physics = new FlightPhysics();
    this.controls = new Controls();
    this.checkpoints = null;
    this.hud = new HUD();

    this.state = 'loading'; // loading, start, countdown, playing, ended
    this.elapsedTime = 0;
    this.lastTime = 0;

    this.startPosition = {
      lat: 46.5574,
      lon: 7.9616,
      alt: 3500,
    };

    this.apiKey = '';
  }

  async init() {
    // Get API key from input
    this.apiKey = document.getElementById('api-key-input').value.trim();

    document.getElementById('loading-overlay').style.display = 'flex';
    document.getElementById('loading-text').textContent = 'Initializing Cesium...';

    // Configure Cesium Ion token (user can provide one for world terrain)
    const cesiumToken = document.getElementById('cesium-token-input').value.trim();
    if (cesiumToken) {
      Cesium.Ion.defaultAccessToken = cesiumToken;
    }

    // Create viewer
    const viewerOptions = {
      animation: false,
      timeline: false,
      baseLayerPicker: false,
      fullscreenButton: false,
      geocoder: false,
      homeButton: false,
      infoBox: false,
      selectionIndicator: false,
      navigationHelpButton: false,
      sceneModePicker: false,
    };

    // Add terrain if Cesium Ion token is provided
    if (cesiumToken) {
      viewerOptions.terrain = Cesium.Terrain.fromWorldTerrain();
    }

    this.viewer = new Cesium.Viewer('cesiumContainer', viewerOptions);

    // Set a simple sky
    this.viewer.scene.skyBox = new Cesium.SkyBox({
        sources: {
          positiveX: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+P+/HgAFhAJ/wlseKgAAAABJRU5ErkJggg==',
          negativeX: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+P+/HgAFhAJ/wlseKgAAAABJRU5ErkJggg==',
          positiveY: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+P+/HgAFhAJ/wlseKgAAAABJRU5ErkJggg==',
          negativeY: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+P+/HgAFhAJ/wlseKgAAAABJRU5ErkJggg==',
          positiveZ: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+P+/HgAFhAJ/wlseKgAAAABJRU5ErkJggg==',
          negativeZ: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+P+/HgAFhAJ/wlseKgAAAABJRU5ErkJggg==',
        }
    });
    this.viewer.scene.skyAtmosphere = new Cesium.SkyAtmosphere();

    // Enable lighting
    this.viewer.scene.globe.enableLighting = true;

    // Disable default camera controls (we'll control camera manually)
    this.viewer.scene.screenSpaceCameraController.enableRotate = false;
    this.viewer.scene.screenSpaceCameraController.enableTranslate = false;
    this.viewer.scene.screenSpaceCameraController.enableZoom = false;
    this.viewer.scene.screenSpaceCameraController.enableTilt = false;
    this.viewer.scene.screenSpaceCameraController.enableLook = false;

    // Load Google 3D Tiles if API key provided
    if (this.apiKey) {
      document.getElementById('loading-text').textContent = 'Loading Google 3D Tiles...';
      try {
        this.tileset = await Cesium.Cesium3DTileset.fromUrl(
          `https://tile.googleapis.com/v1/3dtiles/root.json?key=${this.apiKey}`, {
            maximumScreenSpaceError: 8,
          }
        );
        this.viewer.scene.primitives.add(this.tileset);
      } catch (e) {
        console.warn('Failed to load Google 3D Tiles:', e);
        document.getElementById('loading-text').textContent = 'Google 3D Tiles failed, using default terrain...';
        await new Promise(r => setTimeout(r, 1500));
      }
    }

    // Set initial camera position
    this._setCameraToStart();

    // Init subsystems
    const canvas = this.viewer.scene.canvas;
    this.controls.init(canvas);
    this.controls.onParachute = () => {
      if (this.state === 'playing') {
        this.physics.deployParachute();
      }
    };

    this.checkpoints = new CheckpointManager(this.viewer);
    this.checkpoints.init();

    this.hud.init();

    // Hide loading, show start screen
    document.getElementById('loading-overlay').style.display = 'none';

    this.state = 'start';
    this._startRenderLoop();
  }

  _setCameraToStart() {
    const pos = this.startPosition;
    this.viewer.camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(pos.lon, pos.lat, pos.alt + 50),
      orientation: {
        heading: Cesium.Math.toRadians(180),
        pitch: Cesium.Math.toRadians(-15),
        roll: 0,
      }
    });
  }

  async startGame() {
    document.getElementById('start-screen').style.display = 'none';

    // Reset
    this.physics.reset(this.startPosition);
    this.checkpoints.reset();
    this.elapsedTime = 0;

    // Countdown
    this.state = 'countdown';
    const countdownEl = document.getElementById('countdown');
    countdownEl.style.display = 'block';

    for (let i = 3; i >= 1; i--) {
      countdownEl.textContent = i;
      await new Promise(r => setTimeout(r, 1000));
    }
    countdownEl.textContent = 'GO!';
    await new Promise(r => setTimeout(r, 500));
    countdownEl.style.display = 'none';

    // Start playing
    this.state = 'playing';
    this.lastTime = performance.now();
    this.hud.show();
    this.controls.enable();

    // Request pointer lock on next click
    this.controls.requestPointerLock();
  }

  endGame(reason) {
    this.state = 'ended';
    this.controls.disable();
    this.hud.hide();

    const resultScreen = document.getElementById('result-screen');
    const resultTitle = resultScreen.querySelector('h2');
    const resultStats = resultScreen.querySelector('.result-stats');

    resultScreen.className = '';

    if (reason === 'crashed') {
      resultScreen.classList.add('crashed');
      resultTitle.textContent = 'CRASHED';
    } else if (reason === 'landed') {
      resultScreen.classList.add('success');
      resultTitle.textContent = 'LANDED SAFELY';
    } else if (reason === 'complete') {
      resultScreen.classList.add('success');
      resultTitle.textContent = 'COURSE COMPLETE!';
    }

    // Time bonus
    const timeBonus = reason !== 'crashed' ? Math.max(0, Math.round(300 - this.elapsedTime) * 10) : 0;
    const finalScore = this.checkpoints.totalScore + timeBonus;

    resultStats.innerHTML = `
      <div>Checkpoints: <span class="value">${this.checkpoints.passedCount}/${this.checkpoints.checkpoints.length}</span></div>
      <div>Time: <span class="value">${this._formatTime(this.elapsedTime)}</span></div>
      <div>Checkpoint Score: <span class="value">${this.checkpoints.totalScore}</span></div>
      <div>Time Bonus: <span class="value">+${timeBonus}</span></div>
      <div>Final Score: <span class="value" style="font-size:2rem;color:#00ff66">${finalScore}</span></div>
    `;

    resultScreen.style.display = 'flex';
  }

  restart() {
    document.getElementById('result-screen').style.display = 'none';
    this._setCameraToStart();
    this.startGame();
  }

  _startRenderLoop() {
    this.viewer.clock.onTick.addEventListener(() => {
      if (this.state === 'playing') {
        this._gameUpdate();
      }
    });
  }

  _gameUpdate() {
    const now = performance.now();
    const dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    this.elapsedTime += dt;

    // Update controls
    this.controls.update(dt);

    // Wing spread
    const wingDelta = this.controls.getWingSpreadInput();
    this.physics.setWingSpread(this.physics.wingSpread + wingDelta);

    // Get terrain height
    let terrainHeight = null;
    const cartographic = Cesium.Cartographic.fromDegrees(
      this.physics.position.lon,
      this.physics.position.lat
    );
    terrainHeight = this.viewer.scene.globe.getHeight(cartographic);

    // Update physics
    this.physics.update(dt, this.controls, terrainHeight);

    // Check collisions / state
    if (this.physics.crashed) {
      this.endGame('crashed');
      return;
    }
    if (this.physics.landed) {
      this.endGame('landed');
      return;
    }

    // Check checkpoints
    const cpResult = this.checkpoints.checkPassage(this.physics.position);
    if (cpResult) {
      this.hud.flashCheckpoint(cpResult.index, cpResult.points);

      if (this.checkpoints.allPassed()) {
        setTimeout(() => this.endGame('complete'), 1500);
        return;
      }
    }

    // Update camera
    this._updateCamera();

    // Update HUD
    this.hud.update(this.physics, this.checkpoints, this.elapsedTime);
  }

  _updateCamera() {
    const p = this.physics;
    const pos = Cesium.Cartesian3.fromDegrees(p.position.lon, p.position.lat, p.position.alt);

    // Third-person chase camera
    const cameraDistance = 15;
    const cameraHeight = 5;

    // Camera offset behind and above the player
    const offsetX = -Math.sin(p.heading) * cameraDistance;
    const offsetY = -Math.cos(p.heading) * cameraDistance;

    const metersPerDegreeLat = 111320;
    const metersPerDegreeLon = 111320 * Math.cos(p.position.lat * Math.PI / 180);

    const camLon = p.position.lon + offsetX / metersPerDegreeLon;
    const camLat = p.position.lat + offsetY / metersPerDegreeLat;
    const camAlt = p.position.alt + cameraHeight - p.pitch * 8;

    const camPos = Cesium.Cartesian3.fromDegrees(camLon, camLat, camAlt);

    // Look at player position (slightly ahead)
    const lookAheadX = Math.sin(p.heading) * 30;
    const lookAheadY = Math.cos(p.heading) * 30;
    const lookLon = p.position.lon + lookAheadX / metersPerDegreeLon;
    const lookLat = p.position.lat + lookAheadY / metersPerDegreeLat;
    const lookAlt = p.position.alt + p.pitch * 15;
    const lookTarget = Cesium.Cartesian3.fromDegrees(lookLon, lookLat, lookAlt);

    // Set camera with smooth lerp
    const direction = Cesium.Cartesian3.subtract(lookTarget, camPos, new Cesium.Cartesian3());
    Cesium.Cartesian3.normalize(direction, direction);

    const up = Cesium.Cartesian3.normalize(camPos, new Cesium.Cartesian3());

    // Apply roll to up vector
    if (Math.abs(p.roll) > 0.01) {
      const rollMatrix = Cesium.Matrix3.fromRotationZ(-p.roll * 0.3);
      const localUp = new Cesium.Cartesian3(0, 0, 1);
      Cesium.Matrix3.multiplyByVector(rollMatrix, localUp, localUp);
    }

    this.viewer.camera.setView({
      destination: camPos,
      orientation: {
        direction: direction,
        up: up,
      }
    });
  }

  _formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 10);
    return `${m}:${s.toString().padStart(2, '0')}.${ms}`;
  }
}

// Global game instance
window.game = null;

window.addEventListener('DOMContentLoaded', () => {
  const startBtn = document.getElementById('start-btn');
  const restartBtn = document.getElementById('restart-btn');

  startBtn.addEventListener('click', async () => {
    if (!window.game) {
      window.game = new Game();
      await window.game.init();
    }
    window.game.startGame();
  });

  restartBtn.addEventListener('click', () => {
    if (window.game) {
      window.game.restart();
    }
  });
});
