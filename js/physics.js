/**
 * physics.js
 * Environmental physics simulation: discrete 90-degree clockwise gravity,
 * crosswind turbulence with dynamic gusts, and aerial tramway cable sway.
 */
(function (global) {
  'use strict';

  const GQ = (global.GQ = global.GQ || {});

  // Clockwise screen-space sequence (+X right, +Y down): (vx, vy) -> (-vy, vx)
  const GRAVITY_STATES = [
    { name: 'DOWN', degrees: 0, arrow: '↓', vx: 0, vy: 1 },
    { name: 'LEFT', degrees: 90, arrow: '←', vx: -1, vy: 0 },
    { name: 'UP', degrees: 180, arrow: '↑', vx: 0, vy: -1 },
    { name: 'RIGHT', degrees: 270, arrow: '→', vx: 1, vy: 0 }
  ];

  class PhysicsEngine {
    constructor() {
      this.gravityStep = 0;
      this.gravityStrength = 34;
      this.baseWind = { x: 0, y: 0 };
      this.gust = { x: 0, y: 0, freq: 0.45 };
      this.swayAmplitude = 4;
      this.swayFrequency = 1.1;
      this.elapsedTime = 0;
      this.stabilizerTimer = 0;
      this.currentWind = { x: 0, y: 0 };
      this.cableState = { offsetX: 0, offsetY: 0, angle: 0, stabilityPct: 100 };
    }

    configure(levelConfig) {
      this.gravityStep = levelConfig.initialGravityStep || 0;
      this.gravityStrength = levelConfig.gravityStrength ?? 34;
      this.baseWind = { ...(levelConfig.wind || { x: 0, y: 0 }) };
      this.gust = {
        x: levelConfig.gust?.x || 0,
        y: levelConfig.gust?.y || 0,
        freq: levelConfig.gust?.freq || 0.45
      };
      this.swayAmplitude = levelConfig.cableSwayAmplitude ?? 4;
      this.swayFrequency = levelConfig.cableSwayFrequency ?? 1.1;
      this.elapsedTime = 0;
      this.stabilizerTimer = 0;
      this.update(0);
    }

    /**
     * Rotates gravity strictly 90 degrees clockwise.
     * Invoked only by discrete valid player action threshold, never by elapsed time.
     */
    rotateGravityClockwise() {
      this.gravityStep = (this.gravityStep + 1) % 4;
      return this.getGravityInfo();
    }

    getGravityInfo() {
      const state = GRAVITY_STATES[this.gravityStep];
      return {
        step: this.gravityStep,
        name: state.name,
        degrees: state.degrees,
        arrow: state.arrow,
        ax: state.vx * this.gravityStrength,
        ay: state.vy * this.gravityStrength,
        vx: state.vx,
        vy: state.vy
      };
    }

    /**
     * Activates temporary wind and cable sway damping (from Boost or Stabilizer orb).
     * Extends active stabilization if the requested duration exceeds remaining time.
     * @param {number} [durationSeconds=4.5]
     */
    activateStabilizer(durationSeconds = 4.5) {
      this.stabilizerTimer = Math.max(this.stabilizerTimer, durationSeconds);
    }

    isStabilized() {
      return this.stabilizerTimer > 0;
    }

    update(dt) {
      if (dt > 0) {
        this.elapsedTime += dt;
        if (this.stabilizerTimer > 0) {
          this.stabilizerTimer = Math.max(0, this.stabilizerTimer - dt);
        }
      }

      const damping = this.stabilizerTimer > 0 ? 0.2 : 1.0;
      const t = this.elapsedTime;

      // Smooth deterministic crosswind + harmonic gust modulation
      const gustWaveX = Math.sin(t * this.gust.freq * 2.1) * 0.65 + Math.cos(t * this.gust.freq * 0.9) * 0.35;
      const gustWaveY = Math.cos(t * this.gust.freq * 1.7 + 0.8) * 0.6 + Math.sin(t * this.gust.freq * 0.7) * 0.4;

      this.currentWind.x = (this.baseWind.x + this.gust.x * gustWaveX) * damping;
      this.currentWind.y = (this.baseWind.y + this.gust.y * gustWaveY) * damping;

      // Cable sway coupled with wind & harmonic resonance
      const swayPhase = t * this.swayFrequency;
      const windLoadX = this.currentWind.x * 0.14;
      const rawOffsetX = (Math.sin(swayPhase * 0.85) * this.swayAmplitude * 0.55 + windLoadX) * damping;
      const rawOffsetY = (Math.sin(swayPhase * 1.65) * this.swayAmplitude + Math.cos(swayPhase * 0.7) * (this.swayAmplitude * 0.35)) * damping;
      const angle = (rawOffsetX * 0.0045 + Math.sin(swayPhase) * 0.003 * this.swayAmplitude) * damping;

      const windMag = Math.hypot(this.currentWind.x, this.currentWind.y);
      const instability = Math.min(82, (Math.abs(rawOffsetY) * 1.55) + (windMag * 0.42));
      const stabilityPct = Math.round(Math.max(12, Math.min(100, 100 - instability)));

      this.cableState = {
        offsetX: rawOffsetX,
        offsetY: rawOffsetY,
        angle,
        stabilityPct
      };
    }

    getWindForce() {
      return { x: this.currentWind.x, y: this.currentWind.y };
    }

    getWindLabel() {
      const mag = Math.hypot(this.currentWind.x, this.currentWind.y);
      if (this.stabilizerTimer > 0) return 'Stabilized';
      if (mag < 10) return 'Calm';
      if (mag < 32) return 'Breeze';
      if (mag < 62) return 'Crosswind';
      return 'Severe Gale';
    }

    getCableState() {
      return this.cableState;
    }

    /**
     * Computes net environmental acceleration (gravity + wind) for an ion.
     */
    getIonEnvironmentalAcceleration() {
      const g = this.getGravityInfo();
      return {
        ax: g.ax + this.currentWind.x,
        ay: g.ay + this.currentWind.y
      };
    }
  }

  GQ.GRAVITY_STATES = GRAVITY_STATES;
  GQ.PhysicsEngine = PhysicsEngine;
})(typeof window !== 'undefined' ? window : globalThis);
