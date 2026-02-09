// checkpoints.js - Checkpoint ring management

class CheckpointManager {
  constructor(viewer) {
    this.viewer = viewer;
    this.checkpoints = [];
    this.currentIndex = 0;
    this.passedCount = 0;
    this.totalScore = 0;
    this.entities = [];
  }

  init() {
    // 10 checkpoints along a route through the Swiss Alps
    const route = [
      { lat: 46.5520, lon: 7.9580, alt: 3300, points: 100 },
      { lat: 46.5450, lon: 7.9500, alt: 3100, points: 100 },
      { lat: 46.5380, lon: 7.9400, alt: 2900, points: 150 },
      { lat: 46.5300, lon: 7.9320, alt: 2750, points: 150 },
      { lat: 46.5230, lon: 7.9200, alt: 2600, points: 200 },
      { lat: 46.5180, lon: 7.9100, alt: 2400, points: 200 },
      { lat: 46.5120, lon: 7.9000, alt: 2200, points: 250 },
      { lat: 46.5060, lon: 7.8920, alt: 2000, points: 250 },
      { lat: 46.5000, lon: 7.8850, alt: 1800, points: 300 },
      { lat: 46.4940, lon: 7.8780, alt: 1600, points: 500 },
    ];

    this.checkpoints = route.map((cp, i) => ({
      ...cp,
      index: i,
      passed: false,
      radius: 150,  // meters - passage detection radius
    }));

    this._createEntities();
  }

  _createEntities() {
    // Remove existing entities
    this.entities.forEach(e => this.viewer.entities.remove(e));
    this.entities = [];

    this.checkpoints.forEach((cp, i) => {
      const position = Cesium.Cartesian3.fromDegrees(cp.lon, cp.lat, cp.alt);
      const isCurrent = i === this.currentIndex;
      const isPassed = cp.passed;

      // Ring visualization using a cylinder
      const entity = this.viewer.entities.add({
        position: position,
        ellipse: {
          semiMajorAxis: cp.radius,
          semiMinorAxis: cp.radius,
          height: cp.alt,
          material: isPassed
            ? Cesium.Color.GREEN.withAlpha(0.15)
            : isCurrent
              ? Cesium.Color.YELLOW.withAlpha(0.4)
              : Cesium.Color.CYAN.withAlpha(0.2),
          outline: true,
          outlineColor: isPassed
            ? Cesium.Color.GREEN
            : isCurrent
              ? Cesium.Color.YELLOW
              : Cesium.Color.CYAN,
          outlineWidth: 3,
        },
        label: {
          text: isPassed ? `✓ CP ${i + 1}` : `CP ${i + 1} [${cp.points}pts]`,
          font: isCurrent ? 'bold 18px sans-serif' : '14px sans-serif',
          fillColor: isPassed ? Cesium.Color.GREEN : isCurrent ? Cesium.Color.YELLOW : Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: new Cesium.Cartesian2(0, -20),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          show: !isPassed || isCurrent,
        }
      });

      // Vertical ring indicator (torus-like effect with polyline)
      const ringPoints = [];
      const segments = 36;
      for (let s = 0; s <= segments; s++) {
        const angle = (s / segments) * Math.PI * 2;
        const rLat = cp.lat + (cp.radius / 111320) * Math.cos(angle);
        const rLon = cp.lon + (cp.radius / (111320 * Math.cos(cp.lat * Math.PI / 180))) * Math.sin(angle);
        ringPoints.push(rLon, rLat, cp.alt);
      }

      const ringEntity = this.viewer.entities.add({
        polyline: {
          positions: Cesium.Cartesian3.fromDegreesArrayHeights(ringPoints),
          width: isCurrent ? 4 : 2,
          material: isPassed
            ? Cesium.Color.GREEN.withAlpha(0.5)
            : isCurrent
              ? Cesium.Color.YELLOW
              : Cesium.Color.CYAN.withAlpha(0.5),
          clampToGround: false,
        }
      });

      this.entities.push(entity, ringEntity);
    });
  }

  checkPassage(playerPos) {
    if (this.currentIndex >= this.checkpoints.length) return null;

    const cp = this.checkpoints[this.currentIndex];
    if (cp.passed) return null;

    // Calculate distance
    const dist = this._distance(playerPos, cp);

    if (dist < cp.radius) {
      cp.passed = true;
      this.passedCount++;
      this.totalScore += cp.points;
      this.currentIndex++;

      // Refresh visual
      this._createEntities();

      return {
        index: cp.index,
        points: cp.points,
        totalScore: this.totalScore,
        remaining: this.checkpoints.length - this.passedCount,
      };
    }

    return null;
  }

  _distance(pos1, pos2) {
    const R = 6371000; // Earth radius in meters
    const dLat = (pos2.lat - pos1.lat) * Math.PI / 180;
    const dLon = (pos2.lon - pos1.lon) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
              Math.cos(pos1.lat * Math.PI / 180) * Math.cos(pos2.lat * Math.PI / 180) *
              Math.sin(dLon / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const horizontalDist = R * c;
    const verticalDist = Math.abs(pos1.alt - pos2.alt);
    return Math.sqrt(horizontalDist ** 2 + verticalDist ** 2);
  }

  getNextCheckpoint() {
    if (this.currentIndex >= this.checkpoints.length) return null;
    return this.checkpoints[this.currentIndex];
  }

  getDirectionToNext(playerPos) {
    const next = this.getNextCheckpoint();
    if (!next) return null;

    const dLon = next.lon - playerPos.lon;
    const dLat = next.lat - playerPos.lat;
    const bearing = Math.atan2(dLon * Math.cos(playerPos.lat * Math.PI / 180), dLat);
    const dist = this._distance(playerPos, next);

    return { bearing, distance: dist, altDiff: next.alt - playerPos.alt };
  }

  allPassed() {
    return this.passedCount >= this.checkpoints.length;
  }

  reset() {
    this.currentIndex = 0;
    this.passedCount = 0;
    this.totalScore = 0;
    this.checkpoints.forEach(cp => cp.passed = false);
    this._createEntities();
  }

  destroy() {
    this.entities.forEach(e => this.viewer.entities.remove(e));
    this.entities = [];
  }
}

window.CheckpointManager = CheckpointManager;
