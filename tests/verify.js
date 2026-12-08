/**
 * Automated verification suite for Gondola Quadrupole.
 * Tests storage, physics, 5th-action 90-degree clockwise gravity rule,
 * quadrupole forces, collisions, full game state machine, pause freeze,
 * all failure conditions, and all 5 playable levels.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

// Mock minimal browser DOM + Canvas 2D context for full game integration tests
const domElements = new Map();
function makeMockElement(id) {
  const classes = new Set();
  const listeners = {};
  const el = {
    id,
    textContent: '',
    innerHTML: '',
    value: '65',
    checked: true,
    disabled: false,
    width: 1280,
    height: 720,
    style: {},
    children: [],
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      toggle: (c, force) => {
        if (force === undefined) {
          classes.has(c) ? classes.delete(c) : classes.add(c);
        } else if (force) {
          classes.add(c);
        } else {
          classes.delete(c);
        }
      },
      contains: (c) => classes.has(c)
    },
    addEventListener: (ev, fn) => {
      listeners[ev] = listeners[ev] || [];
      listeners[ev].push(fn);
    },
    removeEventListener: () => {},
    querySelector: () => makeMockElement(id + '-btn'),
    appendChild: (child) => el.children.push(child),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
    getContext: () => createMockCtx()
  };
  return el;
}

function createMockCtx() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return {
    save: noop, restore: noop, translate: noop, rotate: noop, scale: noop,
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
    arc: noop, ellipse: noop, roundRect: noop, quadraticCurveTo: noop, fillRect: noop,
    fill: noop, stroke: noop, fillText: noop, setLineDash: noop,
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1,
    font: '', textAlign: '', textBaseline: '', shadowColor: '', shadowBlur: 0,
    lineCap: '', lineJoin: '', lineDashOffset: 0
  };
}

global.window = global;
global.performance = { now: () => Date.now() };
global.requestAnimationFrame = () => 1;
global.cancelAnimationFrame = () => {};
global.addEventListener = () => {};
global.removeEventListener = () => {};
global.document = {
  readyState: 'complete',
  getElementById: (id) => {
    if (!domElements.has(id)) domElements.set(id, makeMockElement(id));
    return domElements.get(id);
  },
  createElement: (tag) => makeMockElement(tag),
  addEventListener: () => {}
};

const root = path.resolve(__dirname, '..');
const modules = [
  'js/storage.js',
  'js/audio.js',
  'js/physics.js',
  'js/quadrupole.js',
  'js/particles.js',
  'js/collision.js',
  'js/ions.js',
  'js/levels.js',
  'js/player.js',
  'js/ui.js',
  'js/game.js'
];

for (const rel of modules) {
  const code = fs.readFileSync(path.join(root, rel), 'utf8');
  eval(code); // eslint-disable-line no-eval
}

const { GQ } = global;

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

function testStorageAndProgression() {
  const mem = createMemoryStorage();
  const s1 = new GQ.StorageManager(mem);

  assert.strictEqual(s1.isLevelUnlocked(1), true, 'Level 1 must start unlocked');
  for (let id = 2; id <= 5; id++) {
    assert.strictEqual(s1.isLevelUnlocked(id), false, `Level ${id} must start locked`);
  }

  assert.strictEqual(s1.recordLevelCompletion(3, 5000, 3), false, 'Should reject locked level completion');
  assert.strictEqual(s1.recordLevelCompletion(1, 2400, 2), true);
  assert.strictEqual(s1.isLevelCompleted(1), true);
  assert.strictEqual(s1.isLevelUnlocked(2), true);
  assert.strictEqual(s1.isLevelUnlocked(3), false);

  const s2 = new GQ.StorageManager(mem);
  assert.strictEqual(s2.getBestScore(1), 2400);
  assert.strictEqual(s2.getStars(1), 2);
  assert.strictEqual(s2.isLevelUnlocked(2), true);

  s2.updateSettings({ soundEnabled: false, volume: 0.25 });
  s2.resetProgress();
  assert.strictEqual(s2.isLevelUnlocked(2), false);
  assert.strictEqual(s2.getSettings().soundEnabled, false);
  assert.strictEqual(s2.getSettings().volume, 0.25);
  console.log('✓ Storage & Progression tests passed');
}

function testFifthActionGravityRule() {
  const physics = new GQ.PhysicsEngine();
  const lvl2 = GQ.getLevelById(2);
  physics.configure(lvl2);

  assert.strictEqual(physics.getGravityInfo().name, 'DOWN');
  assert.strictEqual(physics.getGravityInfo().degrees, 0);

  for (let i = 0; i < 600; i++) {
    physics.update(0.05);
  }
  assert.strictEqual(physics.getGravityInfo().name, 'DOWN', 'Elapsed time must never rotate gravity');

  const expected = ['DOWN', 'LEFT', 'UP', 'RIGHT', 'DOWN'];
  let actionCount = 0;
  for (let cycle = 1; cycle <= 4; cycle++) {
    for (let step = 1; step <= 5; step++) {
      actionCount++;
      if (actionCount % lvl2.actionsPerGravityShift === 0) {
        physics.rotateGravityClockwise();
      }
      assert.strictEqual(
        physics.getGravityInfo().name,
        step < 5 ? expected[cycle - 1] : expected[cycle]
      );
    }
  }
  console.log('✓ Exact 5th-action 90° clockwise gravity rotation tests passed');
}

function testQuadrupoleAndCollisions() {
  const quad = new GQ.QuadrupoleMechanism();
  quad.reset({ startX: 400, startY: 360, initialPolarity: 1, initialFieldActive: true, fieldRadius: 200 });

  const posIon = { x: 400, y: 310, charge: 1 };
  const f1 = quad.computeForceOnIon(posIon);
  assert.strictEqual(f1.insideField, true);
  assert.ok(f1.ay > 0, 'Positive polarity must pull positive ion toward quadrupole center');

  quad.switchPolarity();
  const f2 = quad.computeForceOnIon(posIon);
  assert.ok(f2.ay < 0, 'Inverted polarity must saddle-deflect positive ion away from center');

  const distInfo = GQ.Collision.distanceToTube(200, 380, [{ x: 100, y: 360 }, { x: 400, y: 360 }]);
  assert.strictEqual(Math.round(distInfo.dist), 20);
  assert.strictEqual(GQ.Collision.checkObstacleHit({ x: 500, y: 300, radius: 7 }, { type: 'circle', x: 510, y: 300, radius: 10 }), true);
  assert.strictEqual(GQ.Collision.checkObstacleHit({ x: 500, y: 300, radius: 7 }, { type: 'rect', x: 495, y: 290, w: 30, h: 40 }), true);
  assert.strictEqual(GQ.Collision.isOutsideBounds({ x: 10, y: 360 }), true);
  assert.strictEqual(GQ.Collision.isOutsideBounds({ x: 640, y: 360 }), false);
  console.log('✓ Quadrupole force & collision geometry tests passed');
}

function testFullGameStateMachineAndFailures() {
  const storage = new GQ.StorageManager(createMemoryStorage());
  const audio = new GQ.AudioManager({ soundEnabled: false });
  const ui = new GQ.UIManager(storage, audio);
  const canvas = global.document.getElementById('game-canvas');
  const game = new GQ.GondolaGame(canvas, storage, audio, ui);

  game.init();
  assert.strictEqual(game.state, GQ.STATES.MAIN_MENU);

  // Locked level cannot be started
  assert.strictEqual(game.startLevel(2), false);
  assert.strictEqual(game.state, GQ.STATES.MAIN_MENU);

  // Start Level 1
  assert.strictEqual(game.startLevel(1), true);
  assert.strictEqual(game.state, GQ.STATES.PLAYING);

  // Pause freezes physics & timer
  const tBeforePause = game.timeRemaining;
  game.togglePause();
  assert.strictEqual(game.state, GQ.STATES.PAUSED);
  game.update(1.0);
  assert.strictEqual(game.timeRemaining, tBeforePause, 'Timer must freeze while paused');
  game.switchPolarity(); // Ignored while paused
  assert.strictEqual(game.actionCount, 0, 'Actions must not count while paused');

  game.resumeGame();
  assert.strictEqual(game.state, GQ.STATES.PLAYING);
  game.update(0.2);
  assert.ok(game.timeRemaining < tBeforePause, 'Timer must advance when resumed');
  game.render();

  // Failure condition 1: Energy depletion
  game.energy = 0.01;
  game.quadrupole.setFieldActive(true);
  game.update(0.1);
  assert.strictEqual(game.state, GQ.STATES.GAME_OVER);
  assert.ok(game.energy >= 0, 'Energy must never become negative');

  // Failure condition 2: Timer expiry
  game.restartLevel();
  assert.strictEqual(game.state, GQ.STATES.PLAYING);
  game.timeRemaining = 0.02;
  game.update(0.05);
  assert.strictEqual(game.state, GQ.STATES.GAME_OVER);

  // Failure condition 3: Excessive collisions
  game.restartLevel();
  game.ions.collisions = game.activeStageConfig.maxCollisions;
  game.update(0.02);
  assert.strictEqual(game.state, GQ.STATES.GAME_OVER);

  // Failure condition 4: Containment breach (lost ions)
  game.restartLevel();
  game.ions.lostIons = game.activeStageConfig.maxLostIons;
  game.update(0.02);
  assert.strictEqual(game.state, GQ.STATES.GAME_OVER);

  // Level 1 -> Level 5 unlock & Final Victory flow
  for (let id = 1; id <= 5; id++) {
    assert.strictEqual(game.startLevel(id), true);
    if (id === 2) {
      assert.strictEqual(game.physics.getGravityInfo().name, 'DOWN');
      for (let a = 1; a <= 4; a++) game.switchPolarity();
      assert.strictEqual(game.physics.getGravityInfo().name, 'DOWN');
      game.switchPolarity();
      assert.strictEqual(game.physics.getGravityInfo().name, 'LEFT');
    }
    if (id === 5) {
      game.ions.targets.forEach((t) => { t.delivered = t.required; t.completed = true; });
      game.update(0.02);
      assert.strictEqual(game.stageIndex, 1, 'Level 5 must advance from Stage 1 to Stage 2');
      assert.strictEqual(game.state, GQ.STATES.PLAYING);
      game.ions.targets.forEach((t) => { t.delivered = t.required; t.completed = true; });
      game.update(0.02);
      assert.strictEqual(game.state, GQ.STATES.FINAL_VICTORY);
      game.update(0.1);
      game.render();
    } else {
      game.ions.targets.forEach((t) => { t.delivered = t.required; t.completed = true; });
      game.update(0.02);
      assert.strictEqual(game.state, GQ.STATES.LEVEL_COMPLETE);
      assert.strictEqual(storage.isLevelUnlocked(id + 1), true);
    }
  }

  game.destroy();
  console.log('✓ Full game state machine, pause freeze, failure states, and L1–L5 victory tests passed');
}

function testAllFiveLevelsPlayableSimulation() {
  assert.strictEqual(GQ.LEVELS.length, 5, 'Must have exactly 5 levels');

  for (const lvl of GQ.LEVELS) {
    const stages = lvl.stages || [lvl];
    for (let sIdx = 0; sIdx < stages.length; sIdx++) {
      const cfg = { ...lvl, ...stages[sIdx] };
      const physics = new GQ.PhysicsEngine();
      const quad = new GQ.QuadrupoleMechanism();
      const particles = new GQ.ParticleSystem();
      const ions = new GQ.IonManager();

      physics.configure(cfg);
      quad.reset(cfg.quadrupole || {});
      ions.configure(cfg);

      if (lvl.id >= 3) {
        physics.update(0.5);
        const wind = physics.getWindForce();
        assert.ok(Math.hypot(wind.x, wind.y) > 0, `Level ${lvl.id} must have active crosswind`);
        assert.ok(lvl.cableSwayAmplitude >= 12, `Level ${lvl.id} must have strong cable sway`);
      }

      let deliveries = 0;
      for (let step = 0; step < 360; step++) {
        const dt = 1 / 30;
        physics.update(dt);
        quad.update(dt, physics.getCableState());
        ions.update(dt, physics, quad, particles, {
          onTargetDelivered: () => { deliveries++; }
        });
      }

      assert.ok(ions.ions.length > 0 || deliveries > 0, `Level ${lvl.id} stage ${sIdx + 1} must spawn and simulate ions`);
    }
  }
  console.log('✓ All 5 levels (including Level 5 multi-stage) simulation tests passed');
}

function testInputModifiersStabilizerAndCooldowns() {
  // 1. PlayerController modifier hotkey guard & quick-retry support
  let restartCalls = 0;
  let stateRestartable = true;
  const ctrl = new GQ.PlayerController(null, {
    isPlaying: () => false,
    isPaused: () => false,
    isRestartable: () => stateRestartable,
    onRestart: () => { restartCalls++; }
  });

  let prevented = false;
  ctrl._handleKeyDown({ code: 'KeyR', ctrlKey: true, repeat: false, preventDefault: () => { prevented = true; } });
  ctrl._handleKeyDown({ code: 'KeyR', metaKey: true, repeat: false, preventDefault: () => { prevented = true; } });
  assert.strictEqual(restartCalls, 0, 'Modifier-held Ctrl+R / Cmd+R must not trigger level restart');
  assert.strictEqual(prevented, false);

  ctrl._handleKeyDown({ code: 'KeyR', ctrlKey: false, metaKey: false, altKey: false, repeat: false, preventDefault: () => {} });
  assert.strictEqual(restartCalls, 1, 'Plain R must trigger restart when restartable');

  stateRestartable = false;
  ctrl._handleKeyDown({ code: 'KeyR', ctrlKey: false, metaKey: false, altKey: false, repeat: false, preventDefault: () => {} });
  assert.strictEqual(restartCalls, 1, 'R must not trigger restart when not restartable');

  // 2. PhysicsEngine stabilizer damping & expiry
  const physics = new GQ.PhysicsEngine();
  physics.configure(GQ.getLevelById(3));
  physics.update(0.5);
  const rawWindMag = Math.hypot(physics.getWindForce().x, physics.getWindForce().y);
  physics.activateStabilizer(2.0);
  assert.strictEqual(physics.isStabilized(), true);
  physics.update(0.1);
  const dampedWindMag = Math.hypot(physics.getWindForce().x, physics.getWindForce().y);
  assert.ok(dampedWindMag < rawWindMag, 'Stabilizer must damp active crosswind');
  physics.update(2.1);
  assert.strictEqual(physics.isStabilized(), false, 'Stabilizer must expire after its duration');

  // 3. Quadrupole boost cooldown enforcement
  const quad = new GQ.QuadrupoleMechanism();
  quad.reset();
  assert.strictEqual(quad.activateBoost(2.0, 5.0), true);
  assert.strictEqual(quad.activateBoost(2.0, 5.0), false, 'Boost must reject re-activation while active or on cooldown');
  quad.update(2.5, { offsetX: 0, offsetY: 0, angle: 0 });
  assert.strictEqual(quad.isBoostActive(), false);
  assert.strictEqual(quad.activateBoost(2.0, 5.0), false, 'Boost must stay locked during remaining cooldown');
  quad.update(3.0, { offsetX: 0, offsetY: 0, angle: 0 });
  assert.strictEqual(quad.activateBoost(2.0, 5.0), true, 'Boost must re-enable after cooldown expires');

  // 4. AudioManager volume clamping
  const audio = new GQ.AudioManager({ soundEnabled: false, volume: 0.5 });
  audio.setVolume(-2);
  assert.strictEqual(audio.volume, 0);
  audio.setVolume(4.5);
  assert.strictEqual(audio.volume, 1);

  console.log('✓ Input modifier guard, stabilizer damping, boost cooldown, and audio clamping tests passed');
}

testStorageAndProgression();
testFifthActionGravityRule();
testQuadrupoleAndCollisions();
testFullGameStateMachineAndFailures();
testAllFiveLevelsPlayableSimulation();
testInputModifiersStabilizerAndCooldowns();
console.log('ALL VERIFICATION TESTS PASSED!');
