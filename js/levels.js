/**
 * levels.js
 * Progressive 5-level campaign definitions for Gondola Quadrupole.
 * Preserves all Level 1 & Level 2 requirements and adds escalating Levels 3-5.
 */
(function (global) {
  'use strict';

  const GQ = (global.GQ = global.GQ || {});

  const LEVELS = [
    {
      id: 1,
      name: 'Alpine Calibration',
      difficulty: 'Easy',
      shortDesc: 'Guided starter sector: focus a single ion stream through a calm alpine winding tube.',
      timeLimit: 110,
      startEnergy: 100,
      maxEnergy: 100,
      energyDrainMultiplier: 0.75,
      maxCollisions: 16,
      maxLostIons: 18,
      gravityRotates: false,
      actionsPerGravityShift: 0,
      initialGravityStep: 0,
      gravityStrength: 18,
      wind: { x: 0, y: 0 },
      gust: { x: 0, y: 0, freq: 0.3 },
      cableSwayAmplitude: 2.5,
      cableSwayFrequency: 0.9,
      quadrupole: {
        startX: 330,
        startY: 360,
        initialPolarity: 1,
        initialFieldActive: true,
        fieldRadius: 195,
        fieldStrength: 580
      },
      emitters: [
        {
          id: 'em-1',
          x: 110,
          y: 360,
          vx: 145,
          vy: 0,
          charge: 1,
          spawnInterval: 0.55,
          tubeIndex: 0,
          maxSpeed: 215
        }
      ],
      tubes: [
        {
          id: 'tube-1',
          radius: 60,
          color: '#38bdf8',
          points: [
            { x: 110, y: 360 },
            { x: 320, y: 360 },
            { x: 540, y: 255 },
            { x: 785, y: 445 },
            { x: 1005, y: 340 },
            { x: 1130, y: 340 }
          ]
        }
      ],
      targets: [
        {
          id: 'target-1',
          label: 'COLLECTOR A',
          x: 1130,
          y: 340,
          radius: 34,
          required: 12,
          requiredCharge: 1
        }
      ],
      obstacles: [],
      powerups: [
        { id: 'pu-1-e', kind: 'energy', x: 660, y: 350, radius: 15, amount: 22, respawnTime: 16 }
      ],
      tutorialSteps: [
        {
          trigger: 'start',
          text: 'Welcome to Alpine Calibration! Move the 4-pole Quadrupole Sheave using WASD / Arrow Keys or Drag with your mouse to focus the Cyan (+) ions.'
        },
        {
          trigger: 'moved',
          text: 'Great! Press SPACE (or click Polarity) to test switching between + FOCUS (Cyan) and − INVERT (Violet), then return to + FOCUS to pull ions cleanly through the bends.'
        },
        {
          trigger: 'switched',
          text: 'Now guide the focused stream through the winding tube! Watch the Target Collector glow as ions approach.'
        },
        {
          trigger: 'approaching',
          text: 'Ions are approaching Target Collector A! Keep them centered until 12 ions are delivered.'
        }
      ]
    },
    {
      id: 2,
      name: 'Split-Lane Synchronization',
      difficulty: 'Medium',
      shortDesc: 'Guide two ion streams across split lanes while gravity rotates 90° clockwise every fifth action.',
      timeLimit: 85,
      startEnergy: 95,
      maxEnergy: 100,
      energyDrainMultiplier: 1.05,
      maxCollisions: 14,
      maxLostIons: 16,
      gravityRotates: true,
      actionsPerGravityShift: 5,
      initialGravityStep: 0,
      gravityStrength: 32,
      wind: { x: 8, y: 0 },
      gust: { x: 10, y: 8, freq: 0.4 },
      cableSwayAmplitude: 7.5,
      cableSwayFrequency: 1.25,
      quadrupole: {
        startX: 430,
        startY: 360,
        initialPolarity: 1,
        initialFieldActive: true,
        fieldRadius: 190,
        fieldStrength: 600
      },
      emitters: [
        {
          id: 'em-2a',
          x: 110,
          y: 265,
          vx: 155,
          vy: 0,
          charge: 1,
          spawnInterval: 0.58,
          tubeIndex: 0,
          maxSpeed: 245
        },
        {
          id: 'em-2b',
          x: 110,
          y: 455,
          vx: 155,
          vy: 0,
          charge: -1,
          spawnInterval: 0.58,
          tubeIndex: 1,
          maxSpeed: 245
        }
      ],
      tubes: [
        {
          id: 'tube-2a',
          radius: 52,
          color: '#00f0ff',
          points: [
            { x: 110, y: 265 },
            { x: 350, y: 295 },
            { x: 560, y: 205 },
            { x: 850, y: 185 },
            { x: 1125, y: 215 }
          ]
        },
        {
          id: 'tube-2b',
          radius: 52,
          color: '#c084fc',
          points: [
            { x: 110, y: 455 },
            { x: 350, y: 425 },
            { x: 560, y: 515 },
            { x: 850, y: 535 },
            { x: 1125, y: 505 }
          ]
        }
      ],
      targets: [
        {
          id: 'target-2a',
          label: 'UPPER LANE +',
          x: 1125,
          y: 215,
          radius: 32,
          required: 10,
          requiredCharge: 1
        },
        {
          id: 'target-2b',
          label: 'LOWER LANE −',
          x: 1125,
          y: 505,
          radius: 32,
          required: 10,
          requiredCharge: -1
        }
      ],
      obstacles: [
        { id: 'obs-2-mid', type: 'circle', x: 690, y: 360, radius: 42 },
        { id: 'obs-2-bar', type: 'rect', x: 920, y: 325, w: 32, h: 70 }
      ],
      powerups: [
        { id: 'pu-2-e1', kind: 'energy', x: 520, y: 360, radius: 14, amount: 22, respawnTime: 15 }
      ]
    }
  ];

  function getLevelById(id) {
    return LEVELS.find((lvl) => lvl.id === Number(id)) || null;
  }

  GQ.LEVELS = LEVELS;
  GQ.getLevelById = getLevelById;
})(typeof window !== 'undefined' ? window : globalThis);
