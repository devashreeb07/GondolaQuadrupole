/**
 * quadrupole.js
 * Four-pole magnetic cable-sheave mechanism with alternating polarity,
 * active/standby field states, energy boost overdrive, and deterministic force calculation.
 */
(function (global) {
  'use strict';

  const GQ = (global.GQ = global.GQ || {});

  class QuadrupoleMechanism {
    constructor() {
      this.x = 320;
      this.y = 360;
      this.targetX = 320;
      this.targetY = 360;
      this.bounds = { minX: 110, maxX: 1170, minY: 95, maxY: 625 };

      this.polarity = 1; // +1 = Cyan (+ Focus N-S-N-S), -1 = Violet (- Invert S-N-S-N)
      this.fieldActive = true;
      this.ringRadius = 46;
      this.baseFieldRadius = 185;
      this.baseStrength = 560;

      this.boostTimer = 0;
      this.boostCooldown = 0;
      this.pulseTimer = 0;
      this.rotationAngle = 0;
      this.effectiveX = this.x;
      this.effectiveY = this.y;
      this.cableAngle = 0;
    }

    reset(config = {}) {
      this.x = config.startX ?? 340;
      this.y = config.startY ?? 360;
      this.targetX = this.x;
      this.targetY = this.y;
      this.polarity = config.initialPolarity ?? 1;
      this.fieldActive = config.initialFieldActive !== false;
      this.baseFieldRadius = config.fieldRadius ?? 185;
      this.baseStrength = config.fieldStrength ?? 560;
      this.boostTimer = 0;
      this.boostCooldown = 0;
      this.pulseTimer = 0;
      this.rotationAngle = 0;
      this.effectiveX = this.x;
      this.effectiveY = this.y;
      this.cableAngle = 0;
    }

    setTargetPosition(x, y) {
      this.targetX = Math.max(this.bounds.minX, Math.min(this.bounds.maxX, x));
      this.targetY = Math.max(this.bounds.minY, Math.min(this.bounds.maxY, y));
    }

    nudge(dx, dy) {
      this.setTargetPosition(this.targetX + dx, this.targetY + dy);
    }

    switchPolarity() {
      this.polarity = this.polarity === 1 ? -1 : 1;
      this.pulseTimer = 0.28;
      return this.polarity;
    }

    toggleField() {
      this.fieldActive = !this.fieldActive;
      this.pulseTimer = 0.22;
      return this.fieldActive;
    }

    setFieldActive(active) {
      this.fieldActive = Boolean(active);
    }

    triggerPulse() {
      this.pulseTimer = 0.35;
    }

    activateBoost(duration = 4.5, cooldown = 7.0) {
      if (this.boostCooldown > 0 || this.boostTimer > 0) return false;
      this.boostTimer = duration;
      this.boostCooldown = cooldown;
      this.fieldActive = true;
      this.pulseTimer = 0.45;
      return true;
    }

    isBoostActive() {
      return this.boostTimer > 0;
    }

    getFieldRadius() {
      return this.boostTimer > 0 ? this.baseFieldRadius * 1.28 : this.baseFieldRadius;
    }

    getEnergyDrainRate() {
      if (!this.fieldActive) return 0.35; // minimal standby instrumentation draw
      return this.boostTimer > 0 ? 5.2 : 2.35;
    }

    update(dt, cableState = { offsetX: 0, offsetY: 0, angle: 0 }) {
      // Smooth carriage tracking along tramway cable & hoist
      const lerpFactor = 1 - Math.exp(-14 * dt);
      this.x += (this.targetX - this.x) * lerpFactor;
      this.y += (this.targetY - this.y) * lerpFactor;

      this.effectiveX = this.x + (cableState.offsetX || 0);
      this.effectiveY = this.y + (cableState.offsetY || 0);
      this.cableAngle = cableState.angle || 0;

      if (this.boostTimer > 0) {
        this.boostTimer = Math.max(0, this.boostTimer - dt);
      }
      if (this.boostCooldown > 0) {
        this.boostCooldown = Math.max(0, this.boostCooldown - dt);
      }
      if (this.pulseTimer > 0) {
        this.pulseTimer = Math.max(0, this.pulseTimer - dt);
      }

      const spinSpeed = this.fieldActive ? (this.boostTimer > 0 ? 2.4 : 0.9) : 0.15;
      this.rotationAngle += spinSpeed * this.polarity * dt;
    }

    /**
     * Computes magnetic force (ax, ay) and perpendicular damping applied to an ion.
     * Matching charge & polarity -> strong convergent focusing toward quadrupole axis.
     * Opposite charge & polarity -> quadrupole saddle deflection (splits/bends around center).
     */
    computeForceOnIon(ion) {
      if (!this.fieldActive) {
        return { ax: 0, ay: 0, damping: 1, insideField: false, distanceRatio: 1 };
      }

      const dx = this.effectiveX - ion.x;
      const dy = this.effectiveY - ion.y;
      const dist = Math.hypot(dx, dy);
      const radius = this.getFieldRadius();

      if (dist > radius) {
        return { ax: 0, ay: 0, damping: 1, insideField: false, distanceRatio: 1 };
      }

      const falloff = Math.pow(1 - dist / radius, 0.72);
      const boostMul = this.boostTimer > 0 ? 1.45 : 1.0;
      const pulseMul = this.pulseTimer > 0 ? 1.25 : 1.0;
      const strength = this.baseStrength * falloff * boostMul * pulseMul;

      const charge = ion.charge || 1;
      const alignmentSign = charge * this.polarity; // +1 = converging focus, -1 = saddle deflect

      if (alignmentSign >= 0) {
        // Convergent Quadrupole Focus: pulls ion smoothly toward the quadrupole core
        // and provides directional guidance while damping unwanted cross-drift.
        const normX = dist > 1 ? dx / dist : 0;
        const normY = dist > 1 ? dy / dist : 0;
        const radialScale = Math.min(1, dist / 28);
        return {
          ax: normX * strength * radialScale,
          ay: normY * strength * radialScale,
          damping: 0.965,
          insideField: true,
          distanceRatio: dist / radius
        };
      } else {
        // Saddle Deflection: pushes away along vertical offset while gently compressing horizontally,
        // enabling beam splitting and obstacle avoidance.
        const vSign = ion.y < this.effectiveY ? -1 : 1;
        const hPull = (dx / Math.max(24, radius)) * strength * 0.35;
        const vPush = vSign * strength * 0.92;
        return {
          ax: hPull,
          ay: vPush,
          damping: 0.985,
          insideField: true,
          distanceRatio: dist / radius
        };
      }
    }

    /**
     * Returns world positions of the 4 magnetic poles for rendering.
     */
    getPolePositions() {
      const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
      return angles.map((baseAngle, idx) => {
        const a = baseAngle + this.cableAngle;
        // Alternating N / S around the ring; polarity flips which pair is North vs South
        const isNorth = this.polarity > 0 ? idx % 2 === 0 : idx % 2 === 1;
        return {
          x: this.effectiveX + Math.cos(a) * this.ringRadius,
          y: this.effectiveY + Math.sin(a) * this.ringRadius,
          label: isNorth ? 'N' : 'S',
          color: isNorth ? '#00f0ff' : '#a855f7'
        };
      });
    }
  }

  GQ.QuadrupoleMechanism = QuadrupoleMechanism;
})(typeof window !== 'undefined' ? window : globalThis);
