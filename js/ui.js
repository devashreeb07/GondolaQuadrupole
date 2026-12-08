/**
 * ui.js
 * Manages all screen overlays, level selection cards, settings/credits modals,
 * and efficient delta-checked HUD updates.
 */
(function (global) {
  'use strict';

  const GQ = (global.GQ = global.GQ || {});

  class UIManager {
    constructor(storage, audio) {
      this.storage = storage;
      this.audio = audio;
      this.callbacks = {};
      this._cache = {};
      this._alertTimer = 0;
      this._prevModalReturnState = 'MAIN_MENU';
      this._resetArmed = false;
      this._resetTimer = null;
      this._els = this._queryElements();
    }

    _queryElements() {
      const id = (s) => document.getElementById(s);
      return {
        hud: id('hud-overlay'),
        screens: {
          MAIN_MENU: id('screen-main-menu'),
          LEVEL_SELECTION: id('screen-level-select'),
          TUTORIAL: id('screen-how-to-play'),
          PAUSED: id('screen-pause'),
          LEVEL_COMPLETE: id('screen-level-complete'),
          GAME_OVER: id('screen-game-over'),
          FINAL_VICTORY: id('screen-final-victory'),
          SETTINGS: id('screen-settings'),
          CREDITS: id('screen-credits')
        },
        menuTotalScore: id('menu-total-score'),
        menuTotalStars: id('menu-total-stars'),
        menuStatus: id('menu-completion-status'),
        levelGrid: id('level-cards-grid'),

        // HUD elements
        hudLevelName: id('hud-level-name'),
        hudStageBadge: id('hud-stage-badge'),
        hudEnergyBar: id('hud-energy-bar'),
        hudEnergyVal: id('hud-energy-val'),
        hudAlignBar: id('hud-alignment-bar'),
        hudAlignVal: id('hud-alignment-val'),
        hudTargetsVal: id('hud-targets-val'),
        hudIntegrityVal: id('hud-integrity-val'),
        hudTimerVal: id('hud-timer-val'),
        hudScoreVal: id('hud-score-val'),
        hudPolarityBtn: id('btn-hud-polarity'),
        hudPolarityText: id('hud-polarity-text'),
        hudFieldBtn: id('btn-hud-field'),
        hudFieldText: id('hud-field-text'),
        hudBoostBtn: id('btn-hud-boost'),
        hudBoostText: id('hud-boost-text'),
        hudGravityArrow: id('hud-gravity-arrow'),
        hudGravityLabel: id('hud-gravity-label'),
        hudActionCount: id('hud-action-count'),
        hudActionCycle: id('hud-action-cycle'),
        hudStabilityVal: id('hud-stability-val'),
        hudWindVal: id('hud-wind-val'),
        hudSoundBtn: id('btn-hud-sound'),

        tutorialBanner: id('hud-tutorial-banner'),
        tutorialText: id('hud-tutorial-text'),
        alertBanner: id('hud-alert-banner'),
        alertText: id('hud-alert-text'),

        // Result modals
        completeTitle: id('complete-title'),
        completeStars: id('complete-stars'),
        completeScore: id('complete-score'),
        completeAlignment: id('complete-alignment'),
        completeEnergy: id('complete-energy'),
        completeTime: id('complete-time'),
        completeNextBtn: id('btn-complete-next'),

        gameoverReason: id('gameover-reason'),
        gameoverScore: id('gameover-score'),
        gameoverTargets: id('gameover-targets'),

        victoryStars: id('victory-stars'),
        victoryLevelScore: id('victory-level-score'),
        victoryTotalScore: id('victory-total-score'),
        victoryTotalStars: id('victory-total-stars'),

        // Settings
        settingSound: id('setting-sound'),
        settingVolume: id('setting-volume'),
        settingReducedMotion: id('setting-reduced-motion')
      };
    }

    bindEvents(callbacks) {
      this.callbacks = callbacks;
      const bindClick = (id, fn) => {
        const el = document.getElementById(id);
        if (el) {
          el.addEventListener('click', () => {
            if (this.audio) this.audio.playButton();
            fn();
          });
        }
      };

      bindClick('btn-play-game', () => callbacks.onPlayDefault && callbacks.onPlayDefault());
      bindClick('btn-level-select', () => callbacks.onShowLevelSelect && callbacks.onShowLevelSelect());
      bindClick('btn-how-to-play', () => callbacks.onShowHowToPlay && callbacks.onShowHowToPlay());
      bindClick('btn-settings', () => this.openSettings('MAIN_MENU'));
      bindClick('btn-credits', () => this.openCredits());

      bindClick('btn-levels-back', () => callbacks.onShowMainMenu && callbacks.onShowMainMenu());
      bindClick('btn-howto-back', () => callbacks.onShowMainMenu && callbacks.onShowMainMenu());
      bindClick('btn-howto-play-now', () => callbacks.onPlayDefault && callbacks.onPlayDefault());

      bindClick('btn-hud-pause', () => callbacks.onTogglePause && callbacks.onTogglePause());
      bindClick('btn-hud-restart', () => callbacks.onRestart && callbacks.onRestart());
      bindClick('btn-hud-sound', () => callbacks.onToggleSound && callbacks.onToggleSound());
      bindClick('btn-hud-polarity', () => callbacks.onSwitchPolarity && callbacks.onSwitchPolarity());
      bindClick('btn-hud-field', () => callbacks.onToggleField && callbacks.onToggleField());
      bindClick('btn-hud-boost', () => callbacks.onActivateBoost && callbacks.onActivateBoost());
      bindClick('btn-tutorial-dismiss', () => this.hideTutorial());

      bindClick('btn-pause-resume', () => callbacks.onResume && callbacks.onResume());
      bindClick('btn-pause-restart', () => callbacks.onRestart && callbacks.onRestart());
      bindClick('btn-pause-settings', () => this.openSettings('PAUSED'));
      bindClick('btn-pause-menu', () => callbacks.onShowMainMenu && callbacks.onShowMainMenu());

      bindClick('btn-complete-next', () => callbacks.onNextLevel && callbacks.onNextLevel());
      bindClick('btn-complete-replay', () => callbacks.onRestart && callbacks.onRestart());
      bindClick('btn-complete-menu', () => callbacks.onShowMainMenu && callbacks.onShowMainMenu());

      bindClick('btn-gameover-retry', () => callbacks.onRestart && callbacks.onRestart());
      bindClick('btn-gameover-menu', () => callbacks.onShowMainMenu && callbacks.onShowMainMenu());

      bindClick('btn-victory-replay', () => callbacks.onStartLevel && callbacks.onStartLevel(1));
      bindClick('btn-victory-menu', () => callbacks.onShowMainMenu && callbacks.onShowMainMenu());

      bindClick('btn-settings-close', () => this.closeSettings());
      bindClick('btn-credits-close', () => this.closeCredits());
      bindClick('btn-reset-progress', () => this._handleResetProgressClick());

      if (this._els.settingSound) {
        this._els.settingSound.addEventListener('change', (e) => {
          const soundEnabled = Boolean(e.target.checked);
          this.storage.updateSettings({ soundEnabled });
          if (this.audio) this.audio.setEnabled(soundEnabled);
          this.syncSoundIcon();
        });
      }
      if (this._els.settingVolume) {
        this._els.settingVolume.addEventListener('input', (e) => {
          const volume = Number(e.target.value) / 100;
          this.storage.updateSettings({ volume });
          if (this.audio) this.audio.setVolume(volume);
        });
      }
      if (this._els.settingReducedMotion) {
        this._els.settingReducedMotion.addEventListener('change', (e) => {
          this.storage.updateSettings({ reducedMotion: Boolean(e.target.checked) });
        });
      }

      this.syncSettingsControls();
      this.syncSoundIcon();
    }

    showState(stateName) {
      const screens = this._els.screens;
      Object.keys(screens).forEach((key) => {
        if (screens[key]) screens[key].classList.add('hidden');
      });

      if (stateName === 'PLAYING') {
        this._els.hud.classList.remove('hidden');
      } else if (stateName === 'PAUSED') {
        this._els.hud.classList.remove('hidden');
        if (screens.PAUSED) screens.PAUSED.classList.remove('hidden');
      } else {
        this._els.hud.classList.add('hidden');
        if (screens[stateName]) screens[stateName].classList.remove('hidden');
      }

      if (stateName === 'MAIN_MENU') {
        this.refreshMenuStats();
      } else if (stateName === 'LEVEL_SELECTION') {
        this.renderLevelCards();
      }
    }

    openSettings(returnState = 'MAIN_MENU') {
      this._prevModalReturnState = returnState;
      this._disarmResetButton();
      this.syncSettingsControls();
      Object.values(this._els.screens).forEach((s) => s && s.classList.add('hidden'));
      this._els.screens.SETTINGS.classList.remove('hidden');
    }

    closeSettings() {
      this._disarmResetButton();
      this.showState(this._prevModalReturnState);
    }

    openCredits() {
      Object.values(this._els.screens).forEach((s) => s && s.classList.add('hidden'));
      this._els.screens.CREDITS.classList.remove('hidden');
    }

    closeCredits() {
      this.showState('MAIN_MENU');
    }

    handleEscape() {
      const s = this._els.screens;
      if (s.SETTINGS && !s.SETTINGS.classList.contains('hidden')) {
        this.closeSettings();
        return true;
      }
      if (s.CREDITS && !s.CREDITS.classList.contains('hidden')) {
        this.closeCredits();
        return true;
      }
      if ((s.LEVEL_SELECTION && !s.LEVEL_SELECTION.classList.contains('hidden')) ||
          (s.TUTORIAL && !s.TUTORIAL.classList.contains('hidden'))) {
        if (this.callbacks.onShowMainMenu) this.callbacks.onShowMainMenu();
        return true;
      }
      return false;
    }

    _disarmResetButton() {
      this._resetArmed = false;
      if (this._resetTimer) {
        clearTimeout(this._resetTimer);
        this._resetTimer = null;
      }
      const btn = document.getElementById('btn-reset-progress');
      if (btn) btn.textContent = 'Reset Data';
    }

    _handleResetProgressClick() {
      const btn = document.getElementById('btn-reset-progress');
      if (!this._resetArmed) {
        this._resetArmed = true;
        if (btn) btn.textContent = 'Confirm Reset?';
        this._resetTimer = setTimeout(() => this._disarmResetButton(), 3000);
        return;
      }
      this._disarmResetButton();
      if (this.callbacks.onResetProgress) this.callbacks.onResetProgress();
      this.refreshMenuStats();
      this.renderLevelCards();
      if (btn) btn.textContent = 'Cleared!';
      setTimeout(() => {
        if (btn && !this._resetArmed) btn.textContent = 'Reset Data';
      }, 1500);
    }

    syncSettingsControls() {
      const s = this.storage.getSettings();
      if (this._els.settingSound) this._els.settingSound.checked = s.soundEnabled;
      if (this._els.settingVolume) this._els.settingVolume.value = Math.round((s.volume ?? 0.65) * 100);
      if (this._els.settingReducedMotion) this._els.settingReducedMotion.checked = Boolean(s.reducedMotion);
    }

    syncSoundIcon() {
      const enabled = this.storage.getSettings().soundEnabled;
      if (this._els.hudSoundBtn) {
        this._els.hudSoundBtn.textContent = enabled ? '🔊' : '🔇';
      }
    }

    refreshMenuStats() {
      if (this._els.menuTotalScore) {
        this._els.menuTotalScore.textContent = this.storage.getTotalScore().toLocaleString();
      }
      if (this._els.menuTotalStars) {
        this._els.menuTotalStars.textContent = `${this.storage.getTotalStars()} / 15 ★`;
      }
      if (this._els.menuStatus) {
        if (this.storage.data.gameCompleted) {
          this._els.menuStatus.textContent = 'Core Mastered';
        } else {
          this._els.menuStatus.textContent = `Sector ${this.storage.getHighestUnlockedLevel()} Ready`;
        }
      }
    }

    renderLevelCards() {
      const grid = this._els.levelGrid;
      if (!grid) return;
      grid.innerHTML = '';

      GQ.LEVELS.forEach((lvl) => {
        const unlocked = this.storage.isLevelUnlocked(lvl.id);
        const completed = this.storage.isLevelCompleted(lvl.id);
        const best = this.storage.getBestScore(lvl.id);
        const stars = this.storage.getStars(lvl.id);

        const card = document.createElement('div');
        card.className = `level-card ${unlocked ? 'unlocked' : 'locked'} ${completed ? 'completed' : ''}`;

        const diffClass = lvl.difficulty.toLowerCase().includes('expert')
          ? 'expert'
          : lvl.difficulty.toLowerCase().includes('hard')
            ? 'hard'
            : '';

        const starsStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
        const statusLabel = !unlocked ? '🔒 Locked' : completed ? '✓ Cleared' : 'Available';

        card.innerHTML = `
          <div class="level-card-top">
            <span class="level-num">SECTOR 0${lvl.id}</span>
            <span class="difficulty-badge ${diffClass}">${lvl.difficulty}</span>
          </div>
          <h3>${lvl.name}</h3>
          <p>${lvl.shortDesc}</p>
          <div class="level-card-meta">
            <span class="level-stars" aria-label="${stars} out of 3 stars">${starsStr}</span>
            <span>${best > 0 ? best.toLocaleString() + ' pts' : statusLabel}</span>
          </div>
          <button type="button" class="level-card-btn" ${unlocked ? '' : 'disabled'}>
            ${unlocked ? (completed ? 'Replay Sector' : 'Launch Sector') : 'Locked'}
          </button>
        `;

        if (unlocked) {
          const btn = card.querySelector('.level-card-btn');
          btn.addEventListener('click', () => {
            if (this.audio) this.audio.playButton();
            if (this.callbacks.onStartLevel) this.callbacks.onStartLevel(lvl.id);
          });
        }

        grid.appendChild(card);
      });
    }

    showTutorial(text) {
      if (!this._els.tutorialBanner || !this._els.tutorialText) return;
      this._els.tutorialText.textContent = text;
      this._els.tutorialBanner.classList.remove('hidden');
    }

    hideTutorial() {
      if (this._els.tutorialBanner) {
        this._els.tutorialBanner.classList.add('hidden');
      }
    }

    showAlert(text, duration = 1.9) {
      if (!this._els.alertBanner || !this._els.alertText) return;
      this._els.alertText.textContent = text;
      this._els.alertBanner.classList.remove('hidden');
      this._alertTimer = duration;
    }

    tickAlert(dt) {
      if (this._alertTimer > 0) {
        this._alertTimer -= dt;
        if (this._alertTimer <= 0 && this._els.alertBanner) {
          this._els.alertBanner.classList.add('hidden');
        }
      }
    }

    _setText(key, el, value) {
      if (!el || this._cache[key] === value) return;
      this._cache[key] = value;
      el.textContent = value;
    }

    resetHudCache() {
      this._cache = {};
      this._alertTimer = 0;
      if (this._els.alertBanner) this._els.alertBanner.classList.add('hidden');
    }

    updateHUD(hudData) {
      this._setText('lvl', this._els.hudLevelName, `L${hudData.levelId}: ${hudData.levelName}`);

      if (this._els.hudStageBadge) {
        if (hudData.totalStages > 1) {
          this._els.hudStageBadge.classList.remove('hidden');
          this._setText('stage', this._els.hudStageBadge, `STAGE ${hudData.stageIndex + 1}/${hudData.totalStages}`);
        } else {
          this._els.hudStageBadge.classList.add('hidden');
        }
      }

      const energyPct = Math.max(0, Math.min(100, Math.round(hudData.energyPct)));
      if (this._cache.energyPct !== energyPct) {
        this._cache.energyPct = energyPct;
        this._els.hudEnergyBar.style.width = `${energyPct}%`;
        this._els.hudEnergyBar.classList.toggle('low', energyPct <= 25);
        this._els.hudEnergyVal.textContent = `${energyPct}%`;
      }

      const alignPct = Math.max(0, Math.min(100, Math.round(hudData.alignmentPct)));
      if (this._cache.alignPct !== alignPct) {
        this._cache.alignPct = alignPct;
        this._els.hudAlignBar.style.width = `${alignPct}%`;
        this._els.hudAlignVal.textContent = `${alignPct}%`;
      }

      this._setText('targets', this._els.hudTargetsVal, `${hudData.targetsDone} / ${hudData.targetsRequired}`);
      this._setText('integrity', this._els.hudIntegrityVal, `${Math.max(0, Math.round(hudData.integrityPct))}%`);

      const mins = Math.floor(Math.max(0, hudData.timeRemaining) / 60);
      const secs = Math.floor(Math.max(0, hudData.timeRemaining) % 60);
      const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      this._setText('timer', this._els.hudTimerVal, timeStr);
      if (this._els.hudTimerVal) {
        this._els.hudTimerVal.classList.toggle('danger-text', hudData.timeRemaining <= 15);
      }

      this._setText('score', this._els.hudScoreVal, Math.round(hudData.score).toLocaleString());

      // Polarity button
      if (this._cache.polarity !== hudData.polarity) {
        this._cache.polarity = hudData.polarity;
        const isPos = hudData.polarity > 0;
        this._els.hudPolarityBtn.classList.toggle('polarity-cyan', isPos);
        this._els.hudPolarityBtn.classList.toggle('polarity-violet', !isPos);
        this._els.hudPolarityText.textContent = isPos ? '+ FOCUS (N-S-N-S)' : '− INVERT (S-N-S-N)';
      }

      // Field toggle button
      if (this._cache.fieldActive !== hudData.fieldActive) {
        this._cache.fieldActive = hudData.fieldActive;
        this._els.hudFieldBtn.classList.toggle('field-on', hudData.fieldActive);
        this._els.hudFieldBtn.classList.toggle('field-off', !hudData.fieldActive);
        this._els.hudFieldText.textContent = hudData.fieldActive ? 'ACTIVE' : 'STANDBY';
      }

      // Boost button
      const boostLabel = hudData.boostActive
        ? `BOOST ${hudData.boostTimer.toFixed(1)}s`
        : hudData.boostCooldown > 0
          ? `COOL ${Math.ceil(hudData.boostCooldown)}s`
          : 'BOOST (E)';
      this._setText('boost', this._els.hudBoostText, boostLabel);
      if (this._els.hudBoostBtn) {
        this._els.hudBoostBtn.classList.toggle('active', hudData.boostActive);
        this._els.hudBoostBtn.disabled = !hudData.boostActive && hudData.boostCooldown > 0;
      }

      // Gravity dial
      this._setText('gArrow', this._els.hudGravityArrow, hudData.gravity.arrow);
      this._setText('gLabel', this._els.hudGravityLabel, `${hudData.gravity.name} (${hudData.gravity.degrees}°)`);

      // Action counter
      this._setText('actCount', this._els.hudActionCount, String(hudData.actionCount));
      const cycleText = hudData.actionsPerGravityShift > 0
        ? `Next Shift: ${hudData.actionsUntilShift}`
        : 'Gravity Locked';
      this._setText('actCycle', this._els.hudActionCycle, cycleText);

      // Stability & Wind
      this._setText('stab', this._els.hudStabilityVal, `${hudData.stabilityPct}%`);
      this._setText('wind', this._els.hudWindVal, `Wind: ${hudData.windLabel}`);
    }

    showLevelComplete(stats) {
      this._els.completeTitle.textContent = `Sector ${stats.levelId}: ${stats.levelName}`;
      this._els.completeStars.textContent = '★'.repeat(stats.stars) + '☆'.repeat(3 - stats.stars);
      this._els.completeScore.textContent = Math.round(stats.score).toLocaleString();
      this._els.completeAlignment.textContent = `${Math.round(stats.alignmentPct)}%`;
      this._els.completeEnergy.textContent = `${Math.round(stats.remainingEnergyPct)}%`;
      const mins = Math.floor(stats.timeTaken / 60);
      const secs = Math.floor(stats.timeTaken % 60);
      this._els.completeTime.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      this._els.completeNextBtn.style.display = stats.levelId < 5 ? 'block' : 'none';
      this.showState('LEVEL_COMPLETE');
    }

    showGameOver(info) {
      this._els.gameoverReason.textContent = info.reason;
      this._els.gameoverScore.textContent = Math.round(info.score).toLocaleString();
      this._els.gameoverTargets.textContent = `${info.targetsDone} / ${info.targetsRequired}`;
      this.showState('GAME_OVER');
    }

    showFinalVictory(stats) {
      const totalStars = this.storage.getTotalStars();
      this._els.victoryStars.textContent = `${totalStars} / 15 ★`;
      this._els.victoryLevelScore.textContent = Math.round(stats.score).toLocaleString();
      this._els.victoryTotalScore.textContent = this.storage.getTotalScore().toLocaleString();
      this._els.victoryTotalStars.textContent = `${totalStars} / 15`;
      this.showState('FINAL_VICTORY');
    }
  }

  GQ.UIManager = UIManager;
})(typeof window !== 'undefined' ? window : globalThis);
