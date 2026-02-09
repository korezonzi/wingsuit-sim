// controls.js - Keyboard + Mouse input handling

class Controls {
  constructor() {
    this.keys = {};
    this.rollInput = 0;
    this.pitchInput = 0;
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.isPointerLocked = false;
    this.enabled = false;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onPointerLockChange = this._onPointerLockChange.bind(this);
    this._onClick = this._onClick.bind(this);
  }

  init(canvas) {
    this.canvas = canvas;
    document.addEventListener('keydown', this._onKeyDown);
    document.addEventListener('keyup', this._onKeyUp);
    document.addEventListener('mousemove', this._onMouseMove);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    canvas.addEventListener('click', this._onClick);
  }

  enable() {
    this.enabled = true;
    this.keys = {};
    this.rollInput = 0;
    this.pitchInput = 0;
  }

  disable() {
    this.enabled = false;
    this.keys = {};
    this.rollInput = 0;
    this.pitchInput = 0;
    if (this.isPointerLocked) {
      document.exitPointerLock();
    }
  }

  requestPointerLock() {
    if (this.canvas && !this.isPointerLocked) {
      this.canvas.requestPointerLock();
    }
  }

  _onClick() {
    if (this.enabled && !this.isPointerLocked) {
      this.requestPointerLock();
    }
  }

  _onPointerLockChange() {
    this.isPointerLocked = document.pointerLockElement === this.canvas;
  }

  _onKeyDown(e) {
    if (!this.enabled) return;
    this.keys[e.code] = true;

    if (e.code === 'Space') {
      e.preventDefault();
      if (this.onParachute) this.onParachute();
    }
  }

  _onKeyUp(e) {
    this.keys[e.code] = false;
  }

  _onMouseMove(e) {
    if (!this.enabled || !this.isPointerLocked) return;
    this.mouseDeltaX += e.movementX;
    this.mouseDeltaY += e.movementY;
  }

  update(dt) {
    if (!this.enabled) return;

    // Keyboard: A/D for roll
    this.rollInput = 0;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) this.rollInput = -1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) this.rollInput = 1;

    // Mouse Y: pitch control
    const sensitivity = 0.003;
    this.pitchInput = -this.mouseDeltaY * sensitivity * 10;
    this.pitchInput = Math.max(-1, Math.min(1, this.pitchInput));

    // Mouse X: additional yaw via heading (handled in physics as roll-based turn)
    const yawFromMouse = this.mouseDeltaX * sensitivity;
    this.rollInput += Math.max(-0.5, Math.min(0.5, yawFromMouse));
    this.rollInput = Math.max(-1, Math.min(1, this.rollInput));

    // Reset mouse deltas
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
  }

  getWingSpreadInput() {
    // W: tuck (faster, more descent), S: spread (slower, more lift)
    if (this.keys['KeyW'] || this.keys['ArrowUp']) return -0.02;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) return 0.02;
    return 0;
  }

  destroy() {
    document.removeEventListener('keydown', this._onKeyDown);
    document.removeEventListener('keyup', this._onKeyUp);
    document.removeEventListener('mousemove', this._onMouseMove);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    if (this.canvas) {
      this.canvas.removeEventListener('click', this._onClick);
    }
  }
}

window.Controls = Controls;
