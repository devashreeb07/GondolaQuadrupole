/**
 * audio.js
 * Procedural Web Audio API sound synthesizer for Gondola Quadrupole.
 * Zero external dependencies; safely degrades if Web Audio is unavailable or muted.
 */
(function (global) {
  'use strict';

  const GQ = (global.GQ = global.GQ || {});

  class AudioManager {
    constructor(settings = {}) {
      this.enabled = settings.soundEnabled !== false;
      this.volume = typeof settings.volume === 'number' ? settings.volume : 0.65;
      this.ctx = null;
      this._lastWarnTime = 0;
    }

    _ensureContext() {
      if (!this.enabled) return null;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        try {
          this.ctx = new AudioCtx();
        } catch (_err) {
          return null;
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setEnabled(enabled) {
      this.enabled = Boolean(enabled);
    }

    setVolume(vol) {
      this.volume = Math.max(0, Math.min(1, Number(vol) || 0));
    }

    _tone({ freq = 440, endFreq = null, duration = 0.12, type = 'sine', gain = 0.2, delay = 0 }) {
      const ctx = this._ensureContext();
      if (!ctx || this.volume <= 0) return;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null && endFreq > 0) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
      }

      const peak = Math.max(0.001, gain * this.volume);
      amp.gain.setValueAtTime(0.0001, now);
      amp.gain.linearRampToValueAtTime(peak, now + 0.012);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playButton() {
      this._tone({ freq: 520, endFreq: 720, duration: 0.06, type: 'triangle', gain: 0.14 });
    }

    playPolaritySwitch(polarity) {
      if (polarity > 0) {
        this._tone({ freq: 480, endFreq: 860, duration: 0.11, type: 'sine', gain: 0.18 });
      } else {
        this._tone({ freq: 640, endFreq: 340, duration: 0.12, type: 'triangle', gain: 0.18 });
      }
    }

    playFieldToggle(active) {
      if (active) {
        this._tone({ freq: 220, endFreq: 440, duration: 0.14, type: 'sine', gain: 0.16 });
      } else {
        this._tone({ freq: 360, endFreq: 160, duration: 0.1, type: 'sine', gain: 0.12 });
      }
    }

    playBoost() {
      this._tone({ freq: 330, endFreq: 990, duration: 0.25, type: 'sawtooth', gain: 0.13 });
      this._tone({ freq: 660, endFreq: 1320, duration: 0.22, type: 'sine', gain: 0.14, delay: 0.05 });
    }

    playCollision() {
      this._tone({ freq: 180, endFreq: 68, duration: 0.14, type: 'sawtooth', gain: 0.16 });
    }

    playGravityShift() {
      this._tone({ freq: 260, endFreq: 520, duration: 0.22, type: 'triangle', gain: 0.2 });
      this._tone({ freq: 390, endFreq: 780, duration: 0.24, type: 'sine', gain: 0.16, delay: 0.08 });
    }

    playTargetHit(progressRatio = 0.5) {
      const base = 520 + progressRatio * 360;
      this._tone({ freq: base, endFreq: base * 1.25, duration: 0.12, type: 'sine', gain: 0.18 });
    }

    playPowerup() {
      this._tone({ freq: 587, endFreq: 880, duration: 0.12, type: 'sine', gain: 0.16 });
      this._tone({ freq: 880, endFreq: 1175, duration: 0.16, type: 'triangle', gain: 0.16, delay: 0.09 });
    }

    playEnergyWarning() {
      const now = Date.now();
      if (now - this._lastWarnTime < 1400) return;
      this._lastWarnTime = now;
      this._tone({ freq: 440, endFreq: 320, duration: 0.14, type: 'square', gain: 0.1 });
    }

    playLevelComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this._tone({ freq: n, duration: 0.18, type: 'triangle', gain: 0.2, delay: idx * 0.09 });
      });
    }

    playGameOver() {
      const notes = [349.23, 293.66, 220.0];
      notes.forEach((n, idx) => {
        this._tone({ freq: n, duration: 0.24, type: 'sawtooth', gain: 0.13, delay: idx * 0.13 });
      });
    }

    playFinalVictory() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach((n, idx) => {
        this._tone({ freq: n, duration: 0.26, type: 'sine', gain: 0.18, delay: idx * 0.09 });
      });
    }
  }

  GQ.AudioManager = AudioManager;
})(typeof window !== 'undefined' ? window : globalThis);
