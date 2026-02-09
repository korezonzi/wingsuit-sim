// physics.js - Wingsuit flight physics engine

class FlightPhysics {
  constructor() {
    // Physical constants
    this.gravity = 9.81;
    this.airDensity = 1.0;

    // Player state
    this.position = { lat: 46.5574, lon: 7.9616, alt: 3500 };
    this.velocity = { x: 0, y: 0, z: -5 }; // m/s (x=east, y=north, z=up)
    this.speed = 5;
    this.heading = 0;    // radians, 0=north, clockwise
    this.pitch = -0.15;  // radians, negative=descending
    this.roll = 0;       // radians

    // Wing configuration (0=tucked, 1=spread)
    this.wingSpread = 0.5;

    // Derived values
    this.groundSpeed = 0;
    this.verticalSpeed = 0;
    this.altitude = 3500;

    // Physics parameters
    this.maxSpeed = 250;        // km/h
    this.minSpeed = 60;         // km/h
    this.liftCoefficient = 0.8;
    this.dragCoefficient = 0.3;
    this.turnRate = 0.8;        // rad/s max

    // State
    this.parachuteDeployed = false;
    this.crashed = false;
    this.landed = false;
  }

  reset(startPos) {
    this.position = { ...startPos };
    this.altitude = startPos.alt;
    this.velocity = { x: 0, y: 0, z: -5 };
    this.speed = 60;
    this.heading = Math.PI;  // facing south
    this.pitch = -0.1;
    this.roll = 0;
    this.wingSpread = 0.5;
    this.parachuteDeployed = false;
    this.crashed = false;
    this.landed = false;
  }

  setWingSpread(value) {
    this.wingSpread = Math.max(0, Math.min(1, value));
  }

  deployParachute() {
    if (!this.parachuteDeployed) {
      this.parachuteDeployed = true;
    }
  }

  update(dt, controls, terrainHeight) {
    if (this.crashed || this.landed) return;

    dt = Math.min(dt, 0.05); // cap delta time

    // Wing spread affects lift and drag
    const spread = this.wingSpread;
    const lift = this.liftCoefficient * (0.3 + spread * 0.7);
    const drag = this.dragCoefficient * (0.4 + spread * 0.6);

    // Apply roll from controls
    this.roll += controls.rollInput * this.turnRate * dt;
    this.roll *= 0.92; // damping

    // Turn based on roll
    this.heading += Math.sin(this.roll) * this.turnRate * 0.6 * dt;
    this.heading = ((this.heading % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

    // Pitch control
    this.pitch += controls.pitchInput * 0.5 * dt;
    this.pitch = Math.max(-Math.PI / 3, Math.min(Math.PI / 12, this.pitch));
    this.pitch *= 0.98; // damping

    // Speed calculation
    // Gravity component along flight path
    const gravityAccel = this.gravity * Math.sin(-this.pitch);
    // Drag deceleration (proportional to speed squared)
    const speedMs = this.speed / 3.6;
    const dragDecel = drag * this.airDensity * speedMs * speedMs * 0.01;
    // Lift reduces vertical component
    const liftForce = lift * this.airDensity * speedMs * speedMs * 0.008;

    this.speed += (gravityAccel * 3.6 - dragDecel * 3.6) * dt;

    if (this.parachuteDeployed) {
      // Parachute: heavy drag, slow descent
      this.speed *= (1 - 2.0 * dt);
      this.speed = Math.max(15, this.speed);
      this.pitch = Math.max(this.pitch, -0.15);
      this.pitch += (- 0.08 - this.pitch) * dt * 2;
    }

    this.speed = Math.max(this.minSpeed, Math.min(this.maxSpeed, this.speed));

    // Convert speed to velocity components
    const speedMps = this.speed / 3.6;
    const hSpeed = speedMps * Math.cos(this.pitch);
    const vSpeed = speedMps * Math.sin(this.pitch) + liftForce * 0.3;

    this.velocity.x = hSpeed * Math.sin(this.heading);
    this.velocity.y = hSpeed * Math.cos(this.heading);
    this.velocity.z = vSpeed;

    this.groundSpeed = Math.sqrt(this.velocity.x ** 2 + this.velocity.y ** 2) * 3.6;
    this.verticalSpeed = this.velocity.z;

    // Update position (convert m/s to lat/lon degrees)
    const metersPerDegreeLat = 111320;
    const metersPerDegreeLon = 111320 * Math.cos(this.position.lat * Math.PI / 180);

    this.position.lat += (this.velocity.y * dt) / metersPerDegreeLat;
    this.position.lon += (this.velocity.x * dt) / metersPerDegreeLon;
    this.position.alt += this.velocity.z * dt;
    this.altitude = this.position.alt;

    // Terrain collision
    if (terrainHeight !== undefined && terrainHeight !== null) {
      if (this.position.alt <= terrainHeight + 2) {
        if (this.parachuteDeployed && this.speed < 40) {
          this.landed = true;
          this.position.alt = terrainHeight + 2;
        } else {
          this.crashed = true;
          this.position.alt = terrainHeight + 2;
        }
      }
    }

    // Minimum altitude check
    if (this.position.alt < 0) {
      this.crashed = true;
      this.position.alt = 0;
    }
  }
}

window.FlightPhysics = FlightPhysics;
