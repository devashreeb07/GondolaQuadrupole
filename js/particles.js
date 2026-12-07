/**
 * particles.js
 * Lightweight pooled particle system for snow, wind streaks, sparks,
 * target captures, gravity shift rings, and core stabilization effects.
 */
(function (global) {
  'use strict';

  const GQ = (global.GQ = global.GQ || {});

  class ParticleSystem {
    constructor(width = 1280, height = 720) {
      this.width = width;
      this.height = height;
      this.particles = [];
      this.snowflakes = [];
      this.windStreaks = [];
      this.shockwaves = [];
      this.maxParticles = 320;
      this._initSnow();
    }

    _initSnow() {
      this.snowflakes = [];
      for (let i = 0; i < 72; i++) {
        this.snowflakes.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          r: 1 + Math.random() * 2.2,
          speedY: 16 + Math.random() * 28,
          drift: (Math.random() - 0.5) * 14,
          alpha: 0.25 + Math.random() * 0.55
        });
      }
    }

    clearEffects() {
      this.particles.length = 0;
      this.windStreaks.length = 0;
      this.shockwaves.length = 0;
    }

    emitBurst(x, y, color = '#00f0ff', count = 12, speed = 130, life = 0.5) {
      for (let i = 0; i < count; i++) {
        if (this.particles.length >= this.maxParticles) {
          this.particles.shift();
        }
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const mag = speed * (0.45 + Math.random() * 0.75);
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag,
          life,
          maxLife: life,
          r: 1.8 + Math.random() * 2.6,
          color
        });
      }
    }

    emitTrail(x, y, color = '#38bdf8') {
      if (this.particles.length >= this.maxParticles) return;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 4,
        y: y + (Math.random() - 0.5) * 4,
        vx: (Math.random() - 0.5) * 14,
        vy: (Math.random() - 0.5) * 14,
        life: 0.28,
        maxLife: 0.28,
        r: 2.0,
        color
      });
    }

    emitShockwave(x, y, color = '#a855f7', maxRadius = 220) {
      this.shockwaves.push({
        x,
        y,
        radius: 16,
        maxRadius,
        life: 0.55,
        maxLife: 0.55,
        color
      });
    }

    update(dt, wind = { x: 0, y: 0 }) {
      // Update snowflakes
      for (let i = 0; i < this.snowflakes.length; i++) {
        const s = this.snowflakes[i];
        s.x += (s.drift + wind.x * 1.4) * dt;
        s.y += (s.speedY + Math.max(-15, wind.y * 0.6)) * dt;
        if (s.y > this.height + 6) {
          s.y = -6;
          s.x = Math.random() * this.width;
        }
        if (s.x > this.width + 6) s.x = -6;
        if (s.x < -6) s.x = this.width + 6;
      }

      // Spawn wind streaks proportional to wind speed
      const windMag = Math.hypot(wind.x, wind.y);
      if (windMag > 14 && this.windStreaks.length < 28 && Math.random() < Math.min(0.65, windMag / 90)) {
        const fromLeft = wind.x >= 0;
        this.windStreaks.push({
          x: fromLeft ? -40 : this.width + 40,
          y: 60 + Math.random() * (this.height - 120),
          len: 35 + Math.random() * 60,
          vx: wind.x * 5.2,
          vy: wind.y * 3.2,
          life: 1.1,
          maxLife: 1.1
        });
      }

      for (let i = this.windStreaks.length - 1; i >= 0; i--) {
        const w = this.windStreaks[i];
        w.x += w.vx * dt;
        w.y += w.vy * dt;
        w.life -= dt;
        if (w.life <= 0) {
          this.windStreaks.splice(i, 1);
        }
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }

      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.life -= dt;
        const progress = 1 - sw.life / sw.maxLife;
        sw.radius = 16 + (sw.maxRadius - 16) * progress;
        if (sw.life <= 0) {
          this.shockwaves.splice(i, 1);
        }
      }
    }

    render(ctx) {
      // Snowflakes
      ctx.save();
      for (let i = 0; i < this.snowflakes.length; i++) {
        const s = this.snowflakes[i];
        ctx.fillStyle = `rgba(224, 242, 254, ${s.alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Wind streaks
      ctx.lineWidth = 1.4;
      for (let i = 0; i < this.windStreaks.length; i++) {
        const w = this.windStreaks[i];
        const alpha = (w.life / w.maxLife) * 0.28;
        ctx.strokeStyle = `rgba(186, 230, 253, ${alpha})`;
        const speed = Math.hypot(w.vx, w.vy) || 1;
        const dx = (w.vx / speed) * w.len;
        const dy = (w.vy / speed) * w.len;
        ctx.beginPath();
        ctx.moveTo(w.x, w.y);
        ctx.lineTo(w.x + dx, w.y + dy);
        ctx.stroke();
      }

      // Shockwaves
      for (let i = 0; i < this.shockwaves.length; i++) {
        const sw = this.shockwaves[i];
        const alpha = Math.max(0, sw.life / sw.maxLife) * 0.75;
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Sparks & trails
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  GQ.ParticleSystem = ParticleSystem;
})(typeof window !== 'undefined' ? window : globalThis);
