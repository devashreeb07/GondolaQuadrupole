/**
 * game.js
 * Core game state machine, single requestAnimationFrame loop, Canvas 2D alpine
 * tramway renderer, scoring, failure checks, and level lifecycle.
 */
(function (global) {
  'use strict';

  const GQ = (global.GQ = global.GQ || {});

  const STATES = {
    MAIN_MENU: 'MAIN_MENU',
    LEVEL_SELECTION: 'LEVEL_SELECTION',
    TUTORIAL: 'TUTORIAL',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    FINAL_VICTORY: 'FINAL_VICTORY'
  };

  const LEVEL_PALETTES = {
    1: { skyTop: '#061226', skyBot: '#12315c', ridgeFar: '#0e2447', ridgeNear: '#153461', aurora: 'rgba(56, 189, 248, 0.14)' },
    2: { skyTop: '#071026', skyBot: '#182b5c', ridgeFar: '#112047', ridgeNear: '#182c5e', aurora: 'rgba(139, 92, 246, 0.16)' },
    3: { skyTop: '#061523', skyBot: '#15394f', ridgeFar: '#0e283b', ridgeNear: '#14384f', aurora: 'rgba(0, 240, 255, 0.18)' },
    4: { skyTop: '#0b0a24', skyBot: '#271a54', ridgeFar: '#1a143f', ridgeNear: '#231c52', aurora: 'rgba(168, 85, 247, 0.22)' },
    5: { skyTop: '#050819', skyBot: '#1b1648', ridgeFar: '#121338', ridgeNear: '#1a204d', aurora: 'rgba(0, 240, 255, 0.24)' }
  };

  class GondolaGame {
    constructor(canvas, storage, audio, ui) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext('2d') : null;
      this.width = 1280;
      this.height = 720;

      this.storage = storage;
      this.audio = audio;
      this.ui = ui;

      this.physics = new GQ.PhysicsEngine();
      this.quadrupole = new GQ.QuadrupoleMechanism();
      this.particles = new GQ.ParticleSystem(this.width, this.height);
      this.ions = new GQ.IonManager();

      this.state = STATES.MAIN_MENU;
      this.currentLevelId = 1;
      this.currentLevel = null;
      this.stageIndex = 0;
      this.activeStageConfig = null;

      this.energy = 100;
      this.maxEnergy = 100;
      this.timeRemaining = 90;
      this.timeElapsed = 0;
      this.score = 0;
      this.actionCount = 0;
      this.levelEnded = false;

      this.shakeTimer = 0;
      this.shakeStrength = 0;
      this.victoryAnimTimer = 0;
      this.tutorialStepIndex = 0;
      this._hasMoved = false;
      this._hasSwitched = false;

      // Ambient scenery state
      this.bgTime = 0;
      this.clouds = this._createClouds();
      this.gondolas = [
        { t: 0.18, speed: 0.022, dir: 1, lane: 'upper' },
        { t: 0.72, speed: 0.018, dir: -1, lane: 'upper' }
      ];

      this._rafId = null;
      this._lastTime = 0;

      this.player = new GQ.PlayerController(this.canvas, {
        isPlaying: () => this.state === STATES.PLAYING,
        isPaused: () => this.state === STATES.PAUSED,
        isRestartable: () => [STATES.PLAYING, STATES.PAUSED, STATES.GAME_OVER, STATES.LEVEL_COMPLETE].includes(this.state),
        onEscapePressed: () => this.ui && typeof this.ui.handleEscape === 'function' && this.ui.handleEscape(),
        onTogglePause: () => this.togglePause(),
        onRestart: () => this.restartLevel(),
        onToggleSound: () => this.toggleSound(),
        onMoveAction: () => this._recordValidAction('move'),
        onSwitchPolarity: () => this.switchPolarity(),
        onToggleField: () => this.toggleField(),
        onActivateBoost: () => this.activateBoost(),
        onCanvasClickMove: (x, y) => this.handleCanvasClick(x, y),
        onCanvasDrag: (x, y) => this.quadrupole.setTargetPosition(x, y)
      });
    }

    _createClouds() {
      const clouds = [];
      for (let i = 0; i < 7; i++) {
        clouds.push({
          x: i * 210 + Math.random() * 80,
          y: 75 + Math.random() * 145,
          w: 110 + Math.random() * 90,
          speed: 8 + Math.random() * 10,
          alpha: 0.08 + Math.random() * 0.08
        });
      }
      return clouds;
    }

    init() {
      this.player.attach();
      this.ui.bindEvents({
        onPlayDefault: () => this.startLevel(this.storage.getHighestUnlockedLevel()),
        onStartLevel: (id) => this.startLevel(id),
        onShowLevelSelect: () => this.setState(STATES.LEVEL_SELECTION),
        onShowHowToPlay: () => this.setState(STATES.TUTORIAL),
        onShowMainMenu: () => this.setState(STATES.MAIN_MENU),
        onTogglePause: () => this.togglePause(),
        onResume: () => this.resumeGame(),
        onRestart: () => this.restartLevel(),
        onNextLevel: () => {
          const next = Math.min(5, this.currentLevelId + 1);
          this.startLevel(next);
        },
        onToggleSound: () => this.toggleSound(),
        onSwitchPolarity: () => this.switchPolarity(),
        onToggleField: () => this.toggleField(),
        onActivateBoost: () => this.activateBoost(),
        onResetProgress: () => this.storage.resetProgress()
      });

      this.setState(STATES.MAIN_MENU);
      this._startLoop();
    }

    destroy() {
      if (this._rafId !== null) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      this.player.detach();
    }

    setState(newState) {
      this.state = newState;
      this.ui.showState(newState);
    }

    toggleSound() {
      const cur = this.storage.getSettings().soundEnabled;
      const next = !cur;
      this.storage.updateSettings({ soundEnabled: next });
      this.audio.setEnabled(next);
      this.ui.syncSoundIcon();
      this.ui.syncSettingsControls();
    }

    startLevel(levelId) {
      const id = Number(levelId);
      if (!this.storage.isLevelUnlocked(id)) {
        return false;
      }
      const level = GQ.getLevelById(id);
      if (!level) return false;

      this.currentLevelId = id;
      this.currentLevel = level;
      this.stageIndex = 0;

      this.maxEnergy = level.maxEnergy ?? 100;
      this.energy = level.startEnergy ?? this.maxEnergy;
      this.timeRemaining = level.timeLimit ?? 90;
      this.timeElapsed = 0;
      this.score = 0;
      this.actionCount = 0;
      this.levelEnded = false;
      this.victoryAnimTimer = 0;
      this.tutorialStepIndex = 0;
      this._hasMoved = false;
      this._hasSwitched = false;

      this.player.reset();
      this.particles.clearEffects();
      this.ui.resetHudCache();

      this._loadStage(0);
      this.setState(STATES.PLAYING);

      if (level.tutorialSteps && level.tutorialSteps.length > 0) {
        this.ui.showTutorial(level.tutorialSteps[0].text);
      } else {
        this.ui.hideTutorial();
      }

      this._pushHudUpdate();
      return true;
    }

    _loadStage(index) {
      this.stageIndex = index;
      const stages = this.currentLevel.stages;
      const stageCfg = stages && stages[index] ? { ...this.currentLevel, ...stages[index] } : this.currentLevel;
      this.activeStageConfig = stageCfg;

      this.physics.configure(stageCfg);
      this.quadrupole.reset(stageCfg.quadrupole || {});
      this.ions.configure(stageCfg);
    }

    restartLevel() {
      if (this.currentLevelId) {
        this.startLevel(this.currentLevelId);
      }
    }

    togglePause() {
      if (this.state === STATES.PLAYING) {
        this.player.reset();
        this.setState(STATES.PAUSED);
      } else if (this.state === STATES.PAUSED) {
        this.resumeGame();
      }
    }

    resumeGame() {
      if (this.state === STATES.PAUSED) {
        this._lastTime = performance.now();
        this.setState(STATES.PLAYING);
      }
    }

    handleCanvasClick(x, y) {
      if (this.state !== STATES.PLAYING) return;
      this.quadrupole.setTargetPosition(x, y);
      this.quadrupole.triggerPulse();
      this.particles.emitShockwave(this.quadrupole.effectiveX, this.quadrupole.effectiveY, '#38bdf8', 110);
      this._recordValidAction('click');
    }

    switchPolarity() {
      if (this.state !== STATES.PLAYING) return;
      const p = this.quadrupole.switchPolarity();
      this.audio.playPolaritySwitch(p);
      this.particles.emitShockwave(
        this.quadrupole.effectiveX,
        this.quadrupole.effectiveY,
        p > 0 ? '#00f0ff' : '#a855f7',
        130
      );
      this._recordValidAction('polarity');
    }

    toggleField() {
      if (this.state !== STATES.PLAYING) return;
      const active = this.quadrupole.toggleField();
      this.audio.playFieldToggle(active);
      this._recordValidAction('field');
    }

    activateBoost() {
      if (this.state !== STATES.PLAYING) return;
      if (this.energy < 14) {
        this.ui.showAlert('LOW ENERGY — BOOST UNAVAILABLE', 1.4);
        return;
      }
      const triggered = this.quadrupole.activateBoost(4.5, 7.0);
      if (!triggered) return;

      this.energy = Math.max(0, this.energy - 10);
      this.physics.activateStabilizer(4.5);
      this.audio.playBoost();
      this.particles.emitShockwave(this.quadrupole.effectiveX, this.quadrupole.effectiveY, '#00f0ff', 210);
      this._recordValidAction('boost');
    }

    /**
     * Records a valid player action and enforces the exact Nth-action 90° clockwise
     * gravity rotation rule (5th action in Levels 2-3, 3rd/2nd in Levels 4-5).
     */
    _recordValidAction(actionType) {
      if (this.state !== STATES.PLAYING || this.levelEnded) return;

      this.actionCount += 1;

      // Advance Level 1 interactive tutorial
      if (actionType === 'move' || actionType === 'click') this._hasMoved = true;
      if (actionType === 'polarity') this._hasSwitched = true;
      this._updateTutorialProgress();

      const cfg = this.activeStageConfig;
      if (cfg && cfg.gravityRotates && cfg.actionsPerGravityShift > 0) {
        if (this.actionCount % cfg.actionsPerGravityShift === 0) {
          const g = this.physics.rotateGravityClockwise();
          this.audio.playGravityShift();
          this.particles.emitShockwave(640, 360, '#a855f7', 340);
          this.ui.showAlert(`GRAVITY SHIFTED 90° CLOCKWISE → ${g.name} (${g.degrees}°)`, 2.1);
          this._triggerShake(0.28, 7);
        }
      }
    }

    _updateTutorialProgress() {
      const steps = this.currentLevel && this.currentLevel.tutorialSteps;
      if (!steps || steps.length === 0) return;

      if (this.tutorialStepIndex === 0 && this._hasMoved && steps[1]) {
        this.tutorialStepIndex = 1;
        this.ui.showTutorial(steps[1].text);
      } else if (this.tutorialStepIndex === 1 && this._hasSwitched && steps[2]) {
        this.tutorialStepIndex = 2;
        this.ui.showTutorial(steps[2].text);
      } else if (this.tutorialStepIndex <= 2 && this.ions.approachingTargetFlag && steps[3]) {
        this.tutorialStepIndex = 3;
        this.ui.showTutorial(steps[3].text);
      }
    }

    _triggerShake(duration, strength) {
      if (this.storage.getSettings().reducedMotion) return;
      this.shakeTimer = Math.max(this.shakeTimer, duration);
      this.shakeStrength = Math.max(this.shakeStrength, strength);
    }

    _startLoop() {
      if (this._rafId !== null) return;
      this._lastTime = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, Math.max(0, (now - this._lastTime) / 1000));
        this._lastTime = now;
        this.update(dt);
        this.render();
        this._rafId = requestAnimationFrame(tick);
      };
      this._rafId = requestAnimationFrame(tick);
    }

    update(dt) {
      this.bgTime += dt;
      this._updateAmbientScenery(dt);

      if (this.state === STATES.FINAL_VICTORY) {
        this.victoryAnimTimer += dt;
        this.particles.update(dt, { x: 0, y: -15 });
        if (Math.random() < 0.12) {
          this.particles.emitBurst(
            640 + (Math.random() - 0.5) * 420,
            220 + (Math.random() - 0.5) * 200,
            Math.random() < 0.5 ? '#00f0ff' : '#c084fc',
            10,
            140,
            0.7
          );
        }
        return;
      }

      if (this.state !== STATES.PLAYING || this.levelEnded) {
        // Gentle snow on menus
        this.particles.update(dt, { x: 6, y: 0 });
        return;
      }

      const cfg = this.activeStageConfig;
      this.timeElapsed += dt;
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      this.ui.tickAlert(dt);

      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      }

      this.player.update(dt, this.quadrupole);
      this.physics.update(dt);
      this.quadrupole.update(dt, this.physics.getCableState());
      this.particles.update(dt, this.physics.getWindForce());

      // Energy drain & resonance alignment bonus
      const drainMult = cfg.energyDrainMultiplier ?? 1.0;
      this.energy = Math.max(0, this.energy - this.quadrupole.getEnergyDrainRate() * drainMult * dt);

      if (this.ions.alignmentPct >= 78 && this.energy > 0) {
        this.energy = Math.min(this.maxEnergy, this.energy + 1.55 * dt);
      }

      if (this.energy <= 22 && this.energy > 0) {
        this.audio.playEnergyWarning();
      }

      // Update ion trajectories & collisions
      this.ions.update(dt, this.physics, this.quadrupole, this.particles, {
        onTargetDelivered: (target, _ion, syncBonus) => {
          const progress = this.ions.getTotalDeliveredProgress();
          this.audio.playTargetHit(progress.current / Math.max(1, progress.required));
          this.score += syncBonus ? 150 : 100;
          if (syncBonus) {
            this.energy = Math.min(this.maxEnergy, this.energy + 3);
          }
        },
        onCollision: () => {
          this.audio.playCollision();
          this._triggerShake(0.16, 4);
        },
        onIonLost: () => {
          // Slight score penalty on breach
          this.score = Math.max(0, this.score - 15);
        },
        onPowerupCollected: (pu) => {
          this.audio.playPowerup();
          this.score += 75;
          if (pu.kind === 'stabilizer') {
            this.physics.activateStabilizer(pu.duration || 5.0);
            this.ui.showAlert('FIELD STABILIZER ACTIVATED!', 1.8);
          } else {
            this.energy = Math.min(this.maxEnergy, this.energy + (pu.amount || 22));
            this.ui.showAlert(`+${pu.amount || 22} ENERGY RESTORED`, 1.4);
          }
        }
      });

      this._updateTutorialProgress();

      // Check failure conditions
      if (this.energy <= 0) {
        this._triggerGameOver('Energy reserves depleted! Toggle Standby (F) or collect Energy Cells.');
        return;
      }
      if (this.timeRemaining <= 0) {
        this._triggerGameOver('Countdown timer expired before all target conduits stabilized.');
        return;
      }
      if (this.ions.collisions >= (cfg.maxCollisions ?? 12)) {
        this._triggerGameOver('Too many ions collided with alpine hazards and insulators.');
        return;
      }
      if (this.ions.lostIons >= (cfg.maxLostIons ?? 15)) {
        this._triggerGameOver('Ion stream containment breach: too many ions left the permitted area.');
        return;
      }

      // Check target / stage completion
      if (this.ions.areAllTargetsCompleted()) {
        const stages = this.currentLevel.stages;
        if (stages && this.stageIndex < stages.length - 1) {
          this._advanceLevelStage();
        } else {
          this._triggerLevelComplete();
        }
        return;
      }

      this._pushHudUpdate();
    }

    _updateAmbientScenery(dt) {
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        c.x += c.speed * dt;
        if (c.x - c.w > this.width + 40) {
          c.x = -c.w - 40;
        }
      }
      for (let i = 0; i < this.gondolas.length; i++) {
        const g = this.gondolas[i];
        g.t += g.speed * g.dir * dt;
        if (g.t > 0.94) g.dir = -1;
        if (g.t < 0.06) g.dir = 1;
      }
    }

    _advanceLevelStage() {
      this.stageIndex += 1;
      this.energy = Math.min(this.maxEnergy, this.energy + 35);
      this.audio.playLevelComplete();
      this.particles.emitShockwave(640, 360, '#00f0ff', 420);
      this._loadStage(this.stageIndex);
      this.ui.showAlert('STAGE 2: CONVERGE ON THE CENTRAL GONDOLA CORE!', 2.6);
      this._pushHudUpdate();
    }

    _calculateStars(alignmentPct, remainingEnergyPct, collisions, maxCollisions) {
      let stars = 1;
      if (alignmentPct >= 70 && remainingEnergyPct >= 18) {
        stars = 2;
      }
      if (alignmentPct >= 82 && remainingEnergyPct >= 32 && collisions <= Math.ceil(maxCollisions * 0.45)) {
        stars = 3;
      }
      return stars;
    }

    _triggerLevelComplete() {
      if (this.levelEnded) return;
      this.levelEnded = true;
      this.player.reset();

      const cfg = this.activeStageConfig;
      const remainingEnergyPct = (this.energy / this.maxEnergy) * 100;
      const alignmentPct = this.ions.alignmentPct;

      const timeBonus = Math.round(this.timeRemaining * 18);
      const energyBonus = Math.round(this.energy * 14);
      const alignBonus = Math.round(alignmentPct * 12);
      const syncBonus = this.ions.syncHits * 45;
      const penalty = this.ions.collisions * 25;

      const finalScore = Math.max(250, Math.round(this.score + timeBonus + energyBonus + alignBonus + syncBonus - penalty));
      this.score = finalScore;

      const stars = this._calculateStars(alignmentPct, remainingEnergyPct, this.ions.collisions, cfg.maxCollisions ?? 12);

      this.storage.recordLevelCompletion(this.currentLevelId, finalScore, stars);

      if (this.currentLevelId === 5) {
        this.audio.playFinalVictory();
        this.particles.emitShockwave(1070, 360, '#00f0ff', 460);
        this.setState(STATES.FINAL_VICTORY);
        this.ui.showFinalVictory({ score: finalScore, stars });
      } else {
        this.audio.playLevelComplete();
        this.setState(STATES.LEVEL_COMPLETE);
        this.ui.showLevelComplete({
          levelId: this.currentLevelId,
          levelName: this.currentLevel.name,
          score: finalScore,
          stars,
          alignmentPct,
          remainingEnergyPct,
          timeTaken: this.timeElapsed
        });
      }
    }

    _triggerGameOver(reason) {
      if (this.levelEnded) return;
      this.levelEnded = true;
      this.player.reset();
      this.audio.playGameOver();

      const prog = this.ions.getTotalDeliveredProgress();
      this.setState(STATES.GAME_OVER);
      this.ui.showGameOver({
        reason,
        score: this.score,
        targetsDone: prog.current,
        targetsRequired: prog.required
      });
    }

    _pushHudUpdate() {
      const cfg = this.activeStageConfig;
      const prog = this.ions.getTotalDeliveredProgress();
      const maxCol = cfg.maxCollisions ?? 12;
      const integrityPct = Math.max(0, ((maxCol - this.ions.collisions) / maxCol) * 100);
      const shiftInterval = cfg.gravityRotates ? (cfg.actionsPerGravityShift || 5) : 0;
      const remainder = shiftInterval > 0 ? this.actionCount % shiftInterval : 0;
      const actionsUntilShift = shiftInterval > 0 ? (shiftInterval - remainder) : 0;

      this.ui.updateHUD({
        levelId: this.currentLevelId,
        levelName: this.currentLevel.name,
        stageIndex: this.stageIndex,
        totalStages: this.currentLevel.stages ? this.currentLevel.stages.length : 1,
        energyPct: (this.energy / this.maxEnergy) * 100,
        alignmentPct: this.ions.alignmentPct,
        targetsDone: prog.current,
        targetsRequired: prog.required,
        integrityPct,
        timeRemaining: this.timeRemaining,
        score: this.score,
        polarity: this.quadrupole.polarity,
        fieldActive: this.quadrupole.fieldActive,
        boostActive: this.quadrupole.isBoostActive(),
        boostTimer: this.quadrupole.boostTimer,
        boostCooldown: this.quadrupole.boostCooldown,
        gravity: this.physics.getGravityInfo(),
        actionCount: this.actionCount,
        actionsPerGravityShift: shiftInterval,
        actionsUntilShift,
        stabilityPct: this.physics.getCableState().stabilityPct,
        windLabel: this.physics.getWindLabel()
      });
    }

    // ======================== CANVAS RENDERING ========================

    render() {
      const ctx = this.ctx;
      if (!ctx) return;

      ctx.save();
      if (this.shakeTimer > 0 && this.state === STATES.PLAYING) {
        const sx = (Math.random() - 0.5) * this.shakeStrength * 2;
        const sy = (Math.random() - 0.5) * this.shakeStrength * 2;
        ctx.translate(sx, sy);
      }

      const palette = LEVEL_PALETTES[this.currentLevelId] || LEVEL_PALETTES[1];
      this._renderMountainBackdrop(ctx, palette);
      this._renderTramwayCables(ctx);

      if (this.state === STATES.PLAYING || this.state === STATES.PAUSED || this.state === STATES.LEVEL_COMPLETE || this.state === STATES.GAME_OVER) {
        this._renderTubes(ctx);
        this._renderPowerups(ctx);
        this._renderObstacles(ctx);
        this._renderTargets(ctx);
        this._renderEmitters(ctx);
        this._renderQuadrupole(ctx);
        this._renderIons(ctx);
        this._renderWindVane(ctx);
      } else if (this.state === STATES.FINAL_VICTORY) {
        this._renderVictoryCoreShow(ctx);
      }

      this.particles.render(ctx);
      ctx.restore();
    }

    _renderMountainBackdrop(ctx, palette) {
      const grad = ctx.createLinearGradient(0, 0, 0, this.height);
      grad.addColorStop(0, palette.skyTop);
      grad.addColorStop(1, palette.skyBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);

      // Aurora ribbon
      const aurGrad = ctx.createRadialGradient(640, 120, 40, 640, 180, 620);
      aurGrad.addColorStop(0, palette.aurora);
      aurGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = aurGrad;
      ctx.fillRect(0, 0, this.width, 420);

      // Drifting clouds
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        ctx.fillStyle = `rgba(186, 230, 253, ${c.alpha})`;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.w * 0.5, 18, 0, 0, Math.PI * 2);
        ctx.ellipse(c.x - c.w * 0.22, c.y + 6, c.w * 0.3, 14, 0, 0, Math.PI * 2);
        ctx.ellipse(c.x + c.w * 0.24, c.y + 5, c.w * 0.32, 13, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Far mountain ridge
      ctx.fillStyle = palette.ridgeFar;
      ctx.beginPath();
      ctx.moveTo(0, this.height);
      ctx.lineTo(0, 470);
      ctx.lineTo(180, 310);
      ctx.lineTo(350, 425);
      ctx.lineTo(540, 240);
      ctx.lineTo(740, 415);
      ctx.lineTo(950, 265);
      ctx.lineTo(1140, 390);
      ctx.lineTo(1280, 320);
      ctx.lineTo(1280, this.height);
      ctx.closePath();
      ctx.fill();

      // Snow caps on far peaks
      ctx.fillStyle = 'rgba(224, 242, 254, 0.28)';
      const peaks = [
        [180, 310, 128, 355, 224, 348],
        [540, 240, 475, 305, 595, 298],
        [950, 265, 892, 320, 1005, 315]
      ];
      peaks.forEach(([px, py, lx, ly, rx, ry]) => {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(lx, ly);
        ctx.lineTo(px, ly - 10);
        ctx.lineTo(rx, ry);
        ctx.closePath();
        ctx.fill();
      });

      // Near mountain silhouette
      ctx.fillStyle = palette.ridgeNear;
      ctx.beginPath();
      ctx.moveTo(0, this.height);
      ctx.lineTo(0, 560);
      ctx.lineTo(140, 465);
      ctx.lineTo(310, 585);
      ctx.lineTo(520, 470);
      ctx.lineTo(760, 590);
      ctx.lineTo(1020, 455);
      ctx.lineTo(1200, 550);
      ctx.lineTo(1280, 505);
      ctx.lineTo(1280, this.height);
      ctx.closePath();
      ctx.fill();
    }

    _renderTramwayCables(ctx) {
      const cable = this.physics.getCableState();
      const swayY = cable.offsetY * 0.45;

      // Background upper tramway cable + moving gondolas
      const sag = (t) => 104 + Math.sin(t * Math.PI) * 38 + swayY * Math.sin(t * Math.PI);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const x = t * this.width;
        const y = sag(t);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Towers
      [60, 1220].forEach((tx) => {
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(tx - 16, this.height);
        ctx.lineTo(tx, 72);
        ctx.lineTo(tx + 16, this.height);
        ctx.stroke();
      });

      // Foreground quadrupole sheave suspension cable rail
      const sheaveRailY = 74 + cable.offsetY * 0.6;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(60, 74);
      ctx.quadraticCurveTo(640, sheaveRailY + 12, 1220, 74);
      ctx.stroke();

      // Moving gondola cabins
      for (let i = 0; i < this.gondolas.length; i++) {
        const g = this.gondolas[i];
        const gx = g.t * this.width;
        const gy = sag(g.t);
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(cable.angle * 0.8);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 18);
        ctx.stroke();

        ctx.fillStyle = '#0f294a';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-14, 18, 28, 18, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(0, 240, 255, 0.55)';
        ctx.fillRect(-9, 22, 7, 7);
        ctx.fillRect(2, 22, 7, 7);
        ctx.restore();
      }
    }

    _renderTubes(ctx) {
      const tubes = this.ions.tubes;
      for (let i = 0; i < tubes.length; i++) {
        const tube = tubes[i];
        const pts = tube.points;
        if (pts.length < 2) continue;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Translucent interior corridor
        ctx.strokeStyle = 'rgba(14, 38, 74, 0.42)';
        ctx.lineWidth = tube.radius * 2;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
        ctx.stroke();

        // Glowing glass outer boundary
        ctx.strokeStyle = tube.color || 'rgba(56, 189, 248, 0.45)';
        ctx.globalAlpha = 0.34;
        ctx.lineWidth = tube.radius * 2 + 4;
        ctx.stroke();

        // Crisp inner dashed centerline showing flow
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = tube.color || '#38bdf8';
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 16]);
        ctx.lineDashOffset = -this.bgTime * 48;
        ctx.stroke();
        ctx.restore();
      }
    }

    _renderEmitters(ctx) {
      const emitters = this.ions.emitters;
      for (let i = 0; i < emitters.length; i++) {
        const em = emitters[i];
        const col = em.charge > 0 ? '#00f0ff' : '#c084fc';
        ctx.save();
        ctx.translate(em.x, em.y);
        ctx.fillStyle = '#0c1f3d';
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.font = 'bold 14px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(em.charge > 0 ? '+' : '−', 0, 1);
        ctx.restore();
      }
    }

    _renderObstacles(ctx) {
      const obstacles = this.ions.obstacles;
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i];
        ctx.save();

        // Draw movement track if dynamic obstacle
        if (o.moveAxis && o.moveRange) {
          ctx.strokeStyle = 'rgba(249, 115, 22, 0.32)';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          if (o.moveAxis === 'x') {
            ctx.moveTo(o.baseX - o.moveRange, o.baseY);
            ctx.lineTo(o.baseX + o.moveRange, o.baseY);
          } else {
            ctx.moveTo(o.baseX, o.baseY - o.moveRange);
            ctx.lineTo(o.baseX, o.baseY + o.moveRange);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (o.type === 'rect') {
          ctx.fillStyle = 'rgba(127, 29, 29, 0.72)';
          ctx.strokeStyle = '#fb923c';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(o.x, o.y, o.w, o.h, 6);
          ctx.fill();
          ctx.stroke();
        } else {
          const grad = ctx.createRadialGradient(o.x - 4, o.y - 4, 2, o.x, o.y, o.radius);
          grad.addColorStop(0, '#fb923c');
          grad.addColorStop(1, '#7f1d1d');
          ctx.fillStyle = grad;
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(o.x, o.y, o.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Hazard X
          ctx.strokeStyle = '#fecaca';
          ctx.lineWidth = 2;
          const d = o.radius * 0.42;
          ctx.beginPath();
          ctx.moveTo(o.x - d, o.y - d);
          ctx.lineTo(o.x + d, o.y + d);
          ctx.moveTo(o.x + d, o.y - d);
          ctx.lineTo(o.x - d, o.y + d);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _renderPowerups(ctx) {
      const powerups = this.ions.powerups;
      for (let i = 0; i < powerups.length; i++) {
        const pu = powerups[i];
        if (pu.collected) continue;
        const bobY = pu.y + Math.sin(pu.bobPhase) * 5;
        const isStab = pu.kind === 'stabilizer';
        const color = isStab ? '#facc15' : '#00f0ff';

        ctx.save();
        ctx.translate(pu.x, bobY);
        ctx.fillStyle = isStab ? 'rgba(250, 204, 21, 0.18)' : 'rgba(0, 240, 255, 0.18)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, (pu.radius || 14) + 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.font = 'bold 13px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isStab ? '★' : '⚡', 0, 1);
        ctx.restore();
      }
    }

    _renderTargets(ctx) {
      const targets = this.ions.targets;
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        const col = t.requiredCharge === -1 ? '#c084fc' : t.requiredCharge === 0 ? '#f8fafc' : '#00f0ff';
        const ratio = Math.min(1, t.delivered / Math.max(1, t.required));

        ctx.save();
        ctx.translate(t.x, t.y);

        // Approach visual feedback halo
        if (t.approachGlow > 0.02 && !t.completed) {
          ctx.strokeStyle = col;
          ctx.globalAlpha = t.approachGlow * 0.65;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, t.radius + 14 + Math.sin(this.bgTime * 10) * 4, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // Core fill
        ctx.fillStyle = t.completed ? 'rgba(34, 197, 94, 0.28)' : 'rgba(11, 24, 49, 0.85)';
        ctx.strokeStyle = t.completed ? '#22c55e' : col;
        ctx.lineWidth = 3 + t.pulse * 3;
        ctx.beginPath();
        ctx.arc(0, 0, t.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Progress arc
        ctx.strokeStyle = t.completed ? '#4ade80' : '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, t.radius + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${Math.min(t.delivered, t.required)}/${t.required}`, 0, 0);

        if (t.label) {
          ctx.fillStyle = '#bae6fd';
          ctx.font = '700 10px Segoe UI, sans-serif';
          ctx.fillText(t.label, 0, t.radius + 20);
        }
        ctx.restore();
      }
    }

    _renderQuadrupole(ctx) {
      const q = this.quadrupole;
      const qx = q.effectiveX;
      const qy = q.effectiveY;
      const fieldR = q.getFieldRadius();
      const primaryColor = q.polarity > 0 ? '#00f0ff' : '#a855f7';

      ctx.save();

      // Sheave suspension arm up to the foreground cable rail
      const railT = Math.max(0, Math.min(1, (qx - 60) / 1160));
      const cableSagOffset = this.physics.getCableState().offsetY * 0.6 + 12;
      const cableY = 74 + 2 * railT * (1 - railT) * cableSagOffset;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(qx, cableY);
      ctx.lineTo(qx, qy - q.ringRadius);
      ctx.stroke();

      // Sheave pulley wheel on upper rail
      ctx.fillStyle = '#1e3a6c';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(qx, cableY, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Magnetic field aura when active
      if (q.fieldActive) {
        const auraGrad = ctx.createRadialGradient(qx, qy, 12, qx, qy, fieldR);
        auraGrad.addColorStop(0, q.polarity > 0 ? 'rgba(0, 240, 255, 0.22)' : 'rgba(168, 85, 247, 0.24)');
        auraGrad.addColorStop(0.7, q.polarity > 0 ? 'rgba(56, 189, 248, 0.08)' : 'rgba(192, 132, 252, 0.09)');
        auraGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(qx, qy, fieldR, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = primaryColor;
        ctx.globalAlpha = q.isBoostActive() ? 0.72 : 0.35;
        ctx.lineWidth = q.isBoostActive() ? 2.5 : 1.4;
        ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -this.bgTime * 40 * q.polarity;
        ctx.beginPath();
        ctx.arc(qx, qy, fieldR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      // Stabilizer shield ring (from Boost or Stabilizer Orb)
      if (this.physics.isStabilized()) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(qx, qy, q.ringRadius + 10, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Visual low-energy warning pulse when capacitor is <= 22%
      if (this.energy / Math.max(1, this.maxEnergy) <= 0.22 && this.energy > 0) {
        ctx.strokeStyle = `rgba(249, 115, 22, ${0.4 + 0.4 * Math.sin(this.bgTime * 10)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(qx, qy, q.ringRadius + 16, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Quadrupole housing ring
      ctx.strokeStyle = q.fieldActive ? primaryColor : '#64748b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(qx, qy, q.ringRadius, 0, Math.PI * 2);
      ctx.stroke();

      // 4 Magnetic Poles (N / S / N / S)
      const poles = q.getPolePositions();
      for (let i = 0; i < poles.length; i++) {
        const p = poles[i];
        ctx.fillStyle = q.fieldActive ? p.color : '#475569';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#041021';
        ctx.font = 'bold 11px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.label, p.x, p.y + 0.5);
      }

      // Center core aperture
      ctx.fillStyle = q.fieldActive ? 'rgba(224, 242, 254, 0.85)' : 'rgba(148, 163, 184, 0.45)';
      ctx.beginPath();
      ctx.arc(qx, qy, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    _renderIons(ctx) {
      const ions = this.ions.ions;
      for (let i = 0; i < ions.length; i++) {
        const ion = ions[i];
        const color = ion.charge > 0 ? '#00f0ff' : '#c084fc';
        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = ion.focused ? 16 : 9;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(ion.x, ion.y, ion.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ion.x, ion.y, ion.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _renderWindVane(ctx) {
      const wind = this.physics.getWindForce();
      const mag = Math.hypot(wind.x, wind.y);
      if (mag <= 10) return;

      const cx = 96;
      const cy = 114;
      const angle = Math.atan2(wind.y, wind.x);
      const len = Math.min(20, 8 + mag * 0.16);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = 'rgba(8, 22, 46, 0.72)';
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.rotate(angle);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-len * 0.6, 0);
      ctx.lineTo(len * 0.75, 0);
      ctx.lineTo(len * 0.75 - 6, -5);
      ctx.moveTo(len * 0.75, 0);
      ctx.lineTo(len * 0.75 - 6, 5);
      ctx.stroke();
      ctx.restore();
    }

    _renderVictoryCoreShow(ctx) {
      const cx = 640;
      const cy = 260;
      const pulse = 55 + Math.sin(this.victoryAnimTimer * 4) * 10;

      ctx.save();
      const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, pulse * 3);
      g.addColorStop(0, 'rgba(0, 240, 255, 0.75)');
      g.addColorStop(0.5, 'rgba(168, 85, 247, 0.35)');
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, pulse * 3, 0, Math.PI * 2);
      ctx.fill();

      for (let r = 0; r < 3; r++) {
        ctx.strokeStyle = r % 2 === 0 ? '#00f0ff' : '#c084fc';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(
          cx,
          cy,
          pulse + r * 26,
          (pulse + r * 26) * 0.42,
          this.victoryAnimTimer * (r % 2 === 0 ? 1.1 : -0.9) + r,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  GQ.STATES = STATES;
  GQ.GondolaGame = GondolaGame;
})(typeof window !== 'undefined' ? window : globalThis);
