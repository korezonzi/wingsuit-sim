// hud.js - HUD display (speed, altitude, score, etc.)

class HUD {
  constructor() {
    this.elements = {};
    this.flashTimeout = null;
    this.compassCanvas = null;
    this.compassCtx = null;
  }

  init() {
    this.elements = {
      speed: document.getElementById('hud-speed'),
      altitude: document.getElementById('hud-altitude'),
      vspeed: document.getElementById('hud-vspeed'),
      score: document.getElementById('hud-score'),
      checkpoints: document.getElementById('hud-checkpoints'),
      timer: document.getElementById('hud-timer'),
      wingSpread: document.getElementById('hud-wing'),
      nextCp: document.getElementById('hud-next-cp'),
      flash: document.getElementById('hud-flash'),
      parachute: document.getElementById('hud-parachute'),
    };

    this.compassCanvas = document.getElementById('compass-canvas');
    if (this.compassCanvas) {
      this.compassCtx = this.compassCanvas.getContext('2d');
    }
  }

  update(physics, checkpointMgr, elapsedTime) {
    if (!this.elements.speed) return;

    // Speed
    this.elements.speed.textContent = Math.round(physics.speed);

    // Altitude
    this.elements.altitude.textContent = Math.round(physics.altitude);

    // Vertical speed
    const vs = physics.verticalSpeed;
    this.elements.vspeed.textContent = (vs >= 0 ? '+' : '') + vs.toFixed(1);
    this.elements.vspeed.style.color = vs < -15 ? '#ff4444' : vs < -5 ? '#ffaa00' : '#44ff44';

    // Score
    this.elements.score.textContent = checkpointMgr.totalScore;

    // Checkpoints
    const remaining = checkpointMgr.checkpoints.length - checkpointMgr.passedCount;
    this.elements.checkpoints.textContent = `${checkpointMgr.passedCount}/${checkpointMgr.checkpoints.length}`;

    // Timer
    this.elements.timer.textContent = this._formatTime(elapsedTime);

    // Wing spread indicator
    const spread = physics.wingSpread;
    const barWidth = Math.round(spread * 100);
    this.elements.wingSpread.innerHTML =
      `<div class="wing-bar" style="width:${barWidth}%"></div>`;

    // Next checkpoint direction
    const dir = checkpointMgr.getDirectionToNext(physics.position);
    if (dir) {
      const distText = dir.distance > 1000
        ? (dir.distance / 1000).toFixed(1) + 'km'
        : Math.round(dir.distance) + 'm';
      const altText = dir.altDiff >= 0 ? `↑${Math.round(dir.altDiff)}m` : `↓${Math.round(Math.abs(dir.altDiff))}m`;
      this.elements.nextCp.textContent = `${distText} ${altText}`;
    } else {
      this.elements.nextCp.textContent = 'COMPLETE';
    }

    // Compass
    if (this.compassCtx && dir) {
      this._drawCompass(physics.heading, dir.bearing);
    }

    // Parachute indicator
    this.elements.parachute.style.display = physics.parachuteDeployed ? 'block' : 'none';
  }

  _drawCompass(heading, targetBearing) {
    const ctx = this.compassCtx;
    const size = this.compassCanvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2 - 4;

    ctx.clearRect(0, 0, size, size);

    // Background
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Player direction (always up)
    ctx.beginPath();
    ctx.moveTo(cx, cy - r + 8);
    ctx.lineTo(cx - 4, cy - r + 16);
    ctx.lineTo(cx + 4, cy - r + 16);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Target direction relative to heading
    const relAngle = targetBearing - heading;
    const tx = cx + Math.sin(relAngle) * (r - 12);
    const ty = cy - Math.cos(relAngle) * (r - 12);

    ctx.beginPath();
    ctx.arc(tx, ty, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffff00';
    ctx.fill();

    // Line from center to target
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tx, ty);
    ctx.strokeStyle = 'rgba(255, 255, 0, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  _formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 10);
    return `${m}:${s.toString().padStart(2, '0')}.${ms}`;
  }

  flashCheckpoint(cpIndex, points) {
    const flash = this.elements.flash;
    if (!flash) return;

    flash.innerHTML = `<div class="flash-text">✓ Checkpoint ${cpIndex + 1}<br>+${points} pts</div>`;
    flash.style.display = 'block';
    flash.style.opacity = '1';

    clearTimeout(this.flashTimeout);
    this.flashTimeout = setTimeout(() => {
      flash.style.opacity = '0';
      setTimeout(() => { flash.style.display = 'none'; }, 500);
    }, 1500);
  }

  showMessage(text) {
    const flash = this.elements.flash;
    if (!flash) return;
    flash.innerHTML = `<div class="flash-text">${text}</div>`;
    flash.style.display = 'block';
    flash.style.opacity = '1';
  }

  hideMessage() {
    const flash = this.elements.flash;
    if (!flash) return;
    flash.style.opacity = '0';
    setTimeout(() => { flash.style.display = 'none'; }, 500);
  }

  show() {
    document.getElementById('hud').style.display = 'block';
  }

  hide() {
    document.getElementById('hud').style.display = 'none';
  }
}

window.HUD = HUD;
