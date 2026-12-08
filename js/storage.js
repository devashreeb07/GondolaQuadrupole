/**
 * storage.js
 * Persistent progress, level unlocks, best scores, star ratings, and settings
 * backed by LocalStorage with safe in-memory fallback.
 */
(function (global) {
  'use strict';

  const GQ = (global.GQ = global.GQ || {});
  const STORAGE_KEY = 'gondola_quadrupole_save_v1';

  const DEFAULT_DATA = {
    unlockedLevels: [1],
    completedLevels: [],
    bestScores: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    stars: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    totalScore: 0,
    gameCompleted: false,
    settings: {
      soundEnabled: true,
      volume: 0.65,
      reducedMotion: false
    }
  };

  function cloneDefaults() {
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }

  class StorageManager {
    constructor(storageImpl) {
      this.storage = storageImpl || this._detectLocalStorage();
      this.data = this.load();
    }

    _detectLocalStorage() {
      try {
        if (typeof global.localStorage !== 'undefined') {
          const probe = '__gq_probe__';
          global.localStorage.setItem(probe, '1');
          global.localStorage.removeItem(probe);
          return global.localStorage;
        }
      } catch (_err) {
        // Ignore security/quota errors and fall back to memory
      }
      return null;
    }

    load() {
      const base = cloneDefaults();
      if (!this.storage) return base;
      try {
        const raw = this.storage.getItem(STORAGE_KEY);
        if (!raw) return base;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return base;

        const merged = {
          unlockedLevels: Array.isArray(parsed.unlockedLevels)
            ? Array.from(new Set([1, ...parsed.unlockedLevels.filter((n) => n >= 1 && n <= 5)])).sort((a, b) => a - b)
            : [1],
          completedLevels: Array.isArray(parsed.completedLevels)
            ? Array.from(new Set(parsed.completedLevels.filter((n) => n >= 1 && n <= 5))).sort((a, b) => a - b)
            : [],
          bestScores: { ...base.bestScores, ...(parsed.bestScores || {}) },
          stars: { ...base.stars, ...(parsed.stars || {}) },
          totalScore: 0,
          gameCompleted: Boolean(parsed.gameCompleted),
          settings: { ...base.settings, ...(parsed.settings || {}) }
        };
        merged.totalScore = this._computeTotalScore(merged.bestScores);
        return merged;
      } catch (_err) {
        return base;
      }
    }

    _computeTotalScore(bestScores) {
      return [1, 2, 3, 4, 5].reduce((acc, lvl) => acc + Math.max(0, Number(bestScores[lvl]) || 0), 0);
    }

    save() {
      this.data.totalScore = this._computeTotalScore(this.data.bestScores);
      if (!this.storage) return false;
      try {
        this.storage.setItem(STORAGE_KEY, JSON.stringify(this.data));
        return true;
      } catch (_err) {
        return false;
      }
    }

    isLevelUnlocked(levelId) {
      return this.data.unlockedLevels.includes(Number(levelId));
    }

    isLevelCompleted(levelId) {
      return this.data.completedLevels.includes(Number(levelId));
    }

    getBestScore(levelId) {
      return this.data.bestScores[levelId] || 0;
    }

    getStars(levelId) {
      return this.data.stars[levelId] || 0;
    }

    getTotalStars() {
      return [1, 2, 3, 4, 5].reduce((sum, id) => sum + (this.data.stars[id] || 0), 0);
    }

    getTotalScore() {
      return this.data.totalScore;
    }

    getHighestUnlockedLevel() {
      return Math.max(...this.data.unlockedLevels);
    }

    /**
     * Persists level completion, updates best score/stars monotonically,
     * and unlocks the next sequential level when eligible.
     * @param {number} levelId - Completed level index (1-5).
     * @param {number} score - Final computed level score.
     * @param {number} starsEarned - Star rating earned (1-3).
     * @returns {boolean} True if recorded; false if invalid or level is locked.
     */
    recordLevelCompletion(levelId, score, starsEarned) {
      const id = Number(levelId);
      if (id < 1 || id > 5) return false;
      // Enforce sequential unlocking: can only complete unlocked levels
      if (!this.isLevelUnlocked(id)) return false;

      if (!this.data.completedLevels.includes(id)) {
        this.data.completedLevels.push(id);
        this.data.completedLevels.sort((a, b) => a - b);
      }

      if (score > (this.data.bestScores[id] || 0)) {
        this.data.bestScores[id] = Math.round(score);
      }
      if (starsEarned > (this.data.stars[id] || 0)) {
        this.data.stars[id] = Math.min(3, Math.max(1, starsEarned));
      }

      if (id < 5 && !this.data.unlockedLevels.includes(id + 1)) {
        this.data.unlockedLevels.push(id + 1);
        this.data.unlockedLevels.sort((a, b) => a - b);
      }

      if (id === 5) {
        this.data.gameCompleted = true;
      }

      this.save();
      return true;
    }

    getSettings() {
      return { ...this.data.settings };
    }

    updateSettings(partial) {
      this.data.settings = {
        ...this.data.settings,
        ...partial
      };
      this.save();
      return this.getSettings();
    }

    resetProgress() {
      const preservedSettings = this.getSettings();
      this.data = cloneDefaults();
      this.data.settings = preservedSettings;
      this.save();
    }
  }

  GQ.StorageManager = StorageManager;
})(typeof window !== 'undefined' ? window : globalThis);
