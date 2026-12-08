/**
 * ions.js
 * Ion stream emitters, delta-time trajectory integration, tube conduit physics,
 * alignment tracking, obstacle/powerup/target interaction.
 */
(function (global) {
  'use strict';

  const GQ = (global.GQ = global.GQ || {});

  class IonManager {
    constructor() {
      this.ions = [];
      this.emitters = [];
      this.tubes = [];
      this.targets = [];
      this.obstacles = [];
      this.powerups = [];

      this.alignmentPct = 100;
      this.collisions = 0;
      this.lostIons = 0;
      this.deliveredTotal = 0;
      this.approachingTargetFlag = false;
      this.syncWindowTimer = 0;
      this.lastTargetIdHit = null;
      this.syncHits = 0;
    }

    configure(levelConfig) {
      this.ions = [];
      this.emitters = (levelConfig.emitters || []).map((e) => ({
        ...e,
        timer: e.initialDelay ?? 0.3
      }));
      this.tubes = (levelConfig.tubes || []).map((t) => ({
        ...t,
        points: t.points.map((p) => ({ ...p }))
      }));
      this.targets = (levelConfig.targets || []).map((t) => ({
        ...t,
        delivered: 0,
        completed: false,
        pulse: 0,
        approachGlow: 0
      }));
      this.obstacles = (levelConfig.obstacles || []).map((o) => ({
        ...o,
        baseX: o.x,
        baseY: o.y,
        phase: o.phase || 0
      }));
      this.powerups = (levelConfig.powerups || []).map((p) => ({
        ...p,
        collected: false,
        respawnTimer: 0,
        bobPhase: Math.random() * Math.PI * 2
      }));

      this.alignmentPct = 100;
      this.collisions = 0;
      this.lostIons = 0;
      this.deliveredTotal = 0;
      this.approachingTargetFlag = false;
      this.syncWindowTimer = 0;
      this.lastTargetIdHit = null;
      this.syncHits = 0;
    }

    _spawnIon(emitter) {
      const charge = emitter.charge ?? 1;
      this.ions.push({
        x: emitter.x,
        y: emitter.y,
        vx: emitter.vx,
        vy: emitter.vy,
        charge,
        radius: 6.5,
        tubeIndex: emitter.tubeIndex ?? 0,
        maxSpeed: emitter.maxSpeed ?? 230,
        age: 0,
        focused: false,
        aligned: true,
        trailTimer: 0
      });
    }

    _getTubeTangent(tube, segIndex) {
      const pts = tube.points;
      const idx = Math.max(0, Math.min(pts.length - 2, segIndex));
      const dx = pts[idx + 1].x - pts[idx].x;
      const dy = pts[idx + 1].y - pts[idx].y;
      const len = Math.hypot(dx, dy) || 1;
      return { tx: dx / len, ty: dy / len };
    }

    update(dt, physics, quadrupole, particles, callbacks = {}) {
      const Collision = GQ.Collision;
      const envAccel = physics.getIonEnvironmentalAcceleration();

      if (this.syncWindowTimer > 0) {
        this.syncWindowTimer = Math.max(0, this.syncWindowTimer - dt);
      }

      // Update moving obstacles
      for (let i = 0; i < this.obstacles.length; i++) {
        const obs = this.obstacles[i];
        if (obs.moveAxis && obs.moveRange) {
          obs.phase += dt * (obs.moveSpeed || 1.5);
          const offset = Math.sin(obs.phase) * obs.moveRange;
          if (obs.moveAxis === 'x') obs.x = obs.baseX + offset;
          else obs.y = obs.baseY + offset;
        }
      }

      // Update power-ups
      for (let i = 0; i < this.powerups.length; i++) {
        const pu = this.powerups[i];
        pu.bobPhase += dt * 2.5;
        if (pu.collected) {
          if (pu.respawnTime && pu.respawnTimer > 0) {
            pu.respawnTimer -= dt;
            if (pu.respawnTimer <= 0) pu.collected = false;
          }
          continue;
        }
        // Quadrupole center sweeping directly over a power-up collects it too
        const qDist = Math.hypot(quadrupole.effectiveX - pu.x, quadrupole.effectiveY - pu.y);
        if (qDist <= quadrupole.ringRadius + (pu.radius || 14)) {
          this._collectPowerup(pu, particles, callbacks);
        }
      }

      // Update target pulse animations
      for (let i = 0; i < this.targets.length; i++) {
        const t = this.targets[i];
        if (t.pulse > 0) t.pulse = Math.max(0, t.pulse - dt * 2.5);
        t.approachGlow = Math.max(0, t.approachGlow - dt * 2.0);
      }

      // Emit new ions
      for (let i = 0; i < this.emitters.length; i++) {
        const em = this.emitters[i];
        em.timer -= dt;
        if (em.timer <= 0) {
          em.timer = em.spawnInterval || 0.48;
          if (this.ions.length < 48) {
            this._spawnIon(em);
          }
        }
      }

      let alignedSamples = 0;
      let sampleCount = 0;
      this.approachingTargetFlag = false;

      for (let i = this.ions.length - 1; i >= 0; i--) {
        const ion = this.ions[i];
        ion.age += dt;

        // 1. Environmental acceleration (gravity + crosswind)
        ion.vx += envAccel.ax * dt;
        ion.vy += envAccel.ay * dt;

        // 2. Quadrupole magnetic force
        const mag = quadrupole.computeForceOnIon(ion);
        if (mag.insideField) {
          ion.vx += mag.ax * dt;
          ion.vy += mag.ay * dt;
          if (mag.damping < 1) {
            const coreBlend = mag.distanceRatio < 0.25 ? 0.5 : 1.0;
            const effectiveDamping = 1 - (1 - mag.damping) * coreBlend;
            const dampFactor = Math.pow(effectiveDamping, dt * 60);
            ion.vx *= dampFactor;
            ion.vy *= dampFactor;
          }
          ion.focused = true;
        } else {
          ion.focused = false;
        }

        // 3. Tube conduit guidance & soft magnetic wall containment
        const tube = this.tubes[ion.tubeIndex] || this.tubes[0];
        if (tube) {
          const hit = Collision.distanceToTube(ion.x, ion.y, tube.points);
          const tangent = this._getTubeTangent(tube, hit.segIndex);

          // Gentle forward conduit propulsion when inside the tube
          if (hit.dist <= tube.radius) {
            ion.aligned = true;
            alignedSamples++;
            const forwardDot = ion.vx * tangent.tx + ion.vy * tangent.ty;
            if (forwardDot < 135) {
              ion.vx += tangent.tx * 95 * dt;
              ion.vy += tangent.ty * 95 * dt;
            }
          } else {
            ion.aligned = false;
          }

          // Tube boundary wall check (if within conduit wall envelope, reflect gently; if breached violently, escapes!)
          const wallLimit = tube.radius - ion.radius;
          if (hit.dist > wallLimit && hit.dist < tube.radius + 26) {
            const outwardSpeed = ion.vx * hit.nx + ion.vy * hit.ny;
            if (outwardSpeed > 0) {
              // If unfocused and slamming hard into wall under heavy wind/gravity, risk wall escape
              if (!ion.focused && outwardSpeed > 155) {
                if (particles) particles.emitBurst(ion.x, ion.y, '#fb923c', 5, 65, 0.25);
              } else {
                // Soft conduit wall deflection keeps ion inside tube
                ion.vx -= 1.45 * outwardSpeed * hit.nx;
                ion.vy -= 1.45 * outwardSpeed * hit.ny;
                ion.x = hit.closestX + hit.nx * wallLimit;
                ion.y = hit.closestY + hit.ny * wallLimit;
                if (Math.random() < 0.3 && particles) {
                  particles.emitBurst(ion.x, ion.y, '#38bdf8', 3, 45, 0.22);
                }
              }
            }
          }
          sampleCount++;
        }

        // Clamp max velocity
        const speed = Math.hypot(ion.vx, ion.vy);
        if (speed > ion.maxSpeed) {
          const scale = ion.maxSpeed / speed;
          ion.vx *= scale;
          ion.vy *= scale;
        }

        // Integrate position
        ion.x += ion.vx * dt;
        ion.y += ion.vy * dt;

        // Trail particles
        ion.trailTimer += dt;
        if (ion.trailTimer >= 0.045 && particles) {
          ion.trailTimer = 0;
          const color = ion.charge > 0 ? '#00f0ff' : '#c084fc';
          particles.emitTrail(ion.x, ion.y, color);
        }

        // 4. Power-up collection by ions
        for (let pIdx = 0; pIdx < this.powerups.length; pIdx++) {
          const pu = this.powerups[pIdx];
          if (!pu.collected && Collision.checkCircleCollision(ion.x, ion.y, ion.radius, pu.x, pu.y, pu.radius || 14)) {
            this._collectPowerup(pu, particles, callbacks);
          }
        }

        // 5. Check approaching target visual feedback
        const approaching = Collision.findApproachingTarget(ion, this.targets, 185);
        if (approaching) {
          approaching.target.approachGlow = Math.max(approaching.target.approachGlow, 1 - approaching.dist / 185);
          this.approachingTargetFlag = true;
        }

        // 6. Target delivery check
        const reached = Collision.findReachedTarget(ion, this.targets);
        if (reached) {
          reached.delivered++;
          reached.pulse = 1.0;
          this.deliveredTotal++;
          if (reached.delivered >= reached.required) {
            reached.completed = true;
          }

          let syncBonus = false;
          if (this.targets.length > 1 && this.syncWindowTimer > 0 && this.lastTargetIdHit && this.lastTargetIdHit !== reached.id) {
            syncBonus = true;
            this.syncHits++;
          }
          this.lastTargetIdHit = reached.id;
          this.syncWindowTimer = 1.8;

          if (particles) {
            const color = ion.charge > 0 ? '#00f0ff' : '#c084fc';
            particles.emitBurst(reached.x, reached.y, color, 14, 150, 0.45);
          }
          if (callbacks.onTargetDelivered) {
            callbacks.onTargetDelivered(reached, ion, syncBonus);
          }
          this.ions.splice(i, 1);
          continue;
        }

        // 7. Obstacle collision check
        let hitObstacle = false;
        for (let oIdx = 0; oIdx < this.obstacles.length; oIdx++) {
          if (Collision.checkObstacleHit(ion, this.obstacles[oIdx])) {
            hitObstacle = true;
            break;
          }
        }
        if (hitObstacle) {
          this.collisions++;
          if (particles) {
            particles.emitBurst(ion.x, ion.y, '#ef4444', 12, 140, 0.4);
          }
          if (callbacks.onCollision) {
            callbacks.onCollision(ion);
          }
          this.ions.splice(i, 1);
          continue;
        }

        // 8. Permitted gameplay area bounds check
        if (Collision.isOutsideBounds(ion) || ion.age > 24) {
          this.lostIons++;
          if (particles) {
            particles.emitBurst(
              Math.max(25, Math.min(1255, ion.x)),
              Math.max(60, Math.min(660, ion.y)),
              '#f97316',
              8,
              90,
              0.32
            );
          }
          if (callbacks.onIonLost) {
            callbacks.onIonLost(ion);
          }
          this.ions.splice(i, 1);
        }
      }

      if (sampleCount > 0) {
        const instantAlign = (alignedSamples / sampleCount) * 100;
        this.alignmentPct = this.alignmentPct * 0.92 + instantAlign * 0.08;
      }
    }

    _collectPowerup(pu, particles, callbacks) {
      pu.collected = true;
      pu.respawnTimer = pu.respawnTime || 0;
      if (particles) {
        const col = pu.kind === 'stabilizer' ? '#facc15' : '#00f0ff';
        particles.emitBurst(pu.x, pu.y, col, 16, 155, 0.5);
      }
      if (callbacks.onPowerupCollected) {
        callbacks.onPowerupCollected(pu);
      }
    }

    areAllTargetsCompleted() {
      return this.targets.length > 0 && this.targets.every((t) => t.completed);
    }

    getTotalDeliveredProgress() {
      let current = 0;
      let required = 0;
      for (let i = 0; i < this.targets.length; i++) {
        current += Math.min(this.targets[i].delivered, this.targets[i].required);
        required += this.targets[i].required;
      }
      return { current, required };
    }
  }

  GQ.IonManager = IonManager;
})(typeof window !== 'undefined' ? window : globalThis);
