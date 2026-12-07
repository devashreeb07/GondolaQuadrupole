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
    },
    {
      id: 3,
      name: 'Crosswind Turbulence',
      difficulty: 'Medium-Hard',
      shortDesc: 'Counter strong mountain crosswinds, dynamic gusts, cable sway, and moving hazards.',
      timeLimit: 85,
      startEnergy: 95,
      maxEnergy: 100,
      energyDrainMultiplier: 1.25,
      maxCollisions: 13,
      maxLostIons: 16,
      gravityRotates: true,
      actionsPerGravityShift: 5,
      initialGravityStep: 0,
      gravityStrength: 36,
      wind: { x: -18, y: 16 },
      gust: { x: 42, y: 36, freq: 0.65 },
      cableSwayAmplitude: 13,
      cableSwayFrequency: 1.55,
      quadrupole: {
        startX: 460,
        startY: 360,
        initialPolarity: 1,
        initialFieldActive: true,
        fieldRadius: 190,
        fieldStrength: 625
      },
      emitters: [
        {
          id: 'em-3a',
          x: 110,
          y: 230,
          vx: 165,
          vy: 15,
          charge: 1,
          spawnInterval: 0.54,
          tubeIndex: 0,
          maxSpeed: 255
        },
        {
          id: 'em-3b',
          x: 110,
          y: 495,
          vx: 165,
          vy: -15,
          charge: -1,
          spawnInterval: 0.6,
          tubeIndex: 1,
          maxSpeed: 250
        }
      ],
      tubes: [
        {
          id: 'tube-3a',
          radius: 47,
          color: '#00f0ff',
          points: [
            { x: 110, y: 230 },
            { x: 330, y: 315 },
            { x: 565, y: 175 },
            { x: 825, y: 300 },
            { x: 1125, y: 195 }
          ]
        },
        {
          id: 'tube-3b',
          radius: 47,
          color: '#c084fc',
          points: [
            { x: 110, y: 495 },
            { x: 340, y: 410 },
            { x: 585, y: 545 },
            { x: 845, y: 420 },
            { x: 1125, y: 520 }
          ]
        }
      ],
      targets: [
        {
          id: 'target-3a',
          label: 'PRIMARY +',
          x: 1125,
          y: 195,
          radius: 31,
          required: 11,
          requiredCharge: 1
        },
        {
          id: 'target-3b',
          label: 'SECONDARY −',
          x: 1125,
          y: 520,
          radius: 31,
          required: 11,
          requiredCharge: -1
        }
      ],
      obstacles: [
        { id: 'obs-3-1', type: 'circle', x: 455, y: 360, radius: 28, moveAxis: 'y', moveRange: 85, moveSpeed: 1.5 },
        { id: 'obs-3-2', type: 'circle', x: 710, y: 245, radius: 24, moveAxis: 'y', moveRange: 65, moveSpeed: 1.9, phase: 1.2 },
        { id: 'obs-3-3', type: 'circle', x: 960, y: 360, radius: 34 }
      ],
      powerups: [
        { id: 'pu-3-e1', kind: 'energy', x: 575, y: 360, radius: 14, amount: 24, respawnTime: 14 },
        { id: 'pu-3-e2', kind: 'energy', x: 840, y: 360, radius: 14, amount: 24, respawnTime: 16 }
      ]
    },
    {
      id: 4,
      name: 'Gravity Inversion',
      difficulty: 'Hard',
      shortDesc: 'Master three simultaneous streams through narrow winding conduits under rapid gravity shifts.',
      timeLimit: 80,
      startEnergy: 92,
      maxEnergy: 100,
      energyDrainMultiplier: 1.38,
      maxCollisions: 13,
      maxLostIons: 16,
      gravityRotates: true,
      actionsPerGravityShift: 3,
      initialGravityStep: 1,
      gravityStrength: 42,
      wind: { x: 16, y: -14 },
      gust: { x: 38, y: 38, freq: 0.72 },
      cableSwayAmplitude: 14,
      cableSwayFrequency: 1.7,
      quadrupole: {
        startX: 480,
        startY: 360,
        initialPolarity: 1,
        initialFieldActive: true,
        fieldRadius: 195,
        fieldStrength: 660
      },
      emitters: [
        {
          id: 'em-4a',
          x: 110,
          y: 175,
          vx: 175,
          vy: 0,
          charge: 1,
          spawnInterval: 0.65,
          tubeIndex: 0,
          maxSpeed: 270
        },
        {
          id: 'em-4b',
          x: 110,
          y: 360,
          vx: 175,
          vy: 0,
          charge: -1,
          spawnInterval: 0.65,
          tubeIndex: 1,
          maxSpeed: 270
        },
        {
          id: 'em-4c',
          x: 110,
          y: 545,
          vx: 175,
          vy: 0,
          charge: 1,
          spawnInterval: 0.68,
          tubeIndex: 2,
          maxSpeed: 270
        }
      ],
      tubes: [
        {
          id: 'tube-4a',
          radius: 41,
          color: '#00f0ff',
          points: [
            { x: 110, y: 175 },
            { x: 350, y: 225 },
            { x: 600, y: 145 },
            { x: 870, y: 225 },
            { x: 1130, y: 165 }
          ]
        },
        {
          id: 'tube-4b',
          radius: 41,
          color: '#c084fc',
          points: [
            { x: 110, y: 360 },
            { x: 355, y: 315 },
            { x: 615, y: 405 },
            { x: 880, y: 325 },
            { x: 1130, y: 360 }
          ]
        },
        {
          id: 'tube-4c',
          radius: 41,
          color: '#38bdf8',
          points: [
            { x: 110, y: 545 },
            { x: 350, y: 495 },
            { x: 605, y: 575 },
            { x: 875, y: 495 },
            { x: 1130, y: 555 }
          ]
        }
      ],
      targets: [
        { id: 'target-4a', label: 'NORTH +', x: 1130, y: 165, radius: 28, required: 8, requiredCharge: 1 },
        { id: 'target-4b', label: 'CORE −', x: 1130, y: 360, radius: 28, required: 8, requiredCharge: -1 },
        { id: 'target-4c', label: 'SOUTH +', x: 1130, y: 555, radius: 28, required: 8, requiredCharge: 1 }
      ],
      obstacles: [
        { id: 'obs-4-1', type: 'circle', x: 475, y: 268, radius: 22, moveAxis: 'y', moveRange: 45, moveSpeed: 1.9 },
        { id: 'obs-4-2', type: 'circle', x: 475, y: 452, radius: 22, moveAxis: 'y', moveRange: 45, moveSpeed: 1.9, phase: 2.0 },
        { id: 'obs-4-3', type: 'circle', x: 750, y: 265, radius: 22, moveAxis: 'x', moveRange: 55, moveSpeed: 1.7 },
        { id: 'obs-4-4', type: 'circle', x: 750, y: 460, radius: 22, moveAxis: 'x', moveRange: 55, moveSpeed: 1.7, phase: 1.4 }
      ],
      powerups: [
        { id: 'pu-4-s1', kind: 'stabilizer', x: 480, y: 360, radius: 15, duration: 5.5, respawnTime: 18 },
        { id: 'pu-4-e1', kind: 'energy', x: 660, y: 265, radius: 14, amount: 25, respawnTime: 15 },
        { id: 'pu-4-e2', kind: 'energy', x: 930, y: 440, radius: 14, amount: 25, respawnTime: 15 }
      ]
    },
    {
      id: 5,
      name: 'The Gondola Core',
      difficulty: 'Expert',
      shortDesc: 'Final two-stage challenge: survive severe gales and synchronize both streams into the Central Energy Core.',
      timeLimit: 95,
      startEnergy: 85,
      maxEnergy: 100,
      energyDrainMultiplier: 1.48,
      maxCollisions: 12,
      maxLostIons: 15,
      gravityRotates: true,
      actionsPerGravityShift: 3,
      initialGravityStep: 0,
      gravityStrength: 46,
      wind: { x: -24, y: 20 },
      gust: { x: 52, y: 42, freq: 0.85 },
      cableSwayAmplitude: 16.5,
      cableSwayFrequency: 1.85,
      quadrupole: {
        startX: 520,
        startY: 360,
        initialPolarity: 1,
        initialFieldActive: true,
        fieldRadius: 195,
        fieldStrength: 685
      },
      stages: [
        {
          stageName: 'Stage 1: Twin Outer Conduits',
          actionsPerGravityShift: 3,
          emitters: [
            { id: 'em-5s1-a', x: 110, y: 195, vx: 180, vy: 10, charge: 1, spawnInterval: 0.56, tubeIndex: 0, maxSpeed: 280 },
            { id: 'em-5s1-b', x: 110, y: 525, vx: 180, vy: -10, charge: -1, spawnInterval: 0.56, tubeIndex: 1, maxSpeed: 280 }
          ],
          tubes: [
            {
              id: 'tube-5s1-a',
              radius: 42,
              color: '#00f0ff',
              points: [
                { x: 110, y: 195 },
                { x: 345, y: 275 },
                { x: 590, y: 155 },
                { x: 865, y: 265 },
                { x: 1120, y: 195 }
              ]
            },
            {
              id: 'tube-5s1-b',
              radius: 42,
              color: '#c084fc',
              points: [
                { x: 110, y: 525 },
                { x: 345, y: 445 },
                { x: 590, y: 565 },
                { x: 865, y: 455 },
                { x: 1120, y: 525 }
              ]
            }
          ],
          targets: [
            { id: 'target-5s1-a', label: 'RELAY NORTH +', x: 1120, y: 195, radius: 29, required: 9, requiredCharge: 1 },
            { id: 'target-5s1-b', label: 'RELAY SOUTH −', x: 1120, y: 525, radius: 29, required: 9, requiredCharge: -1 }
          ],
          obstacles: [
            { id: 'obs-5s1-1', type: 'circle', x: 470, y: 360, radius: 34 },
            { id: 'obs-5s1-2', type: 'circle', x: 725, y: 245, radius: 24, moveAxis: 'y', moveRange: 75, moveSpeed: 2.0 },
            { id: 'obs-5s1-3', type: 'circle', x: 725, y: 475, radius: 24, moveAxis: 'y', moveRange: 75, moveSpeed: 2.0, phase: 2.1 }
          ],
          powerups: [
            { id: 'pu-5s1-s', kind: 'stabilizer', x: 590, y: 360, radius: 15, duration: 5.5, respawnTime: 17 },
            { id: 'pu-5s1-e', kind: 'energy', x: 940, y: 360, radius: 14, amount: 26, respawnTime: 14 }
          ]
        },
        {
          stageName: 'Stage 2: Central Energy Core Convergence',
          actionsPerGravityShift: 2,
          wind: { x: -28, y: -22 },
          gust: { x: 56, y: 46, freq: 0.95 },
          cableSwayAmplitude: 18,
          emitters: [
            { id: 'em-5s2-a', x: 110, y: 185, vx: 185, vy: 22, charge: 1, spawnInterval: 0.54, tubeIndex: 0, maxSpeed: 285 },
            { id: 'em-5s2-b', x: 110, y: 535, vx: 185, vy: -22, charge: -1, spawnInterval: 0.54, tubeIndex: 1, maxSpeed: 285 }
          ],
          tubes: [
            {
              id: 'tube-5s2-a',
              radius: 40,
              color: '#00f0ff',
              points: [
                { x: 110, y: 185 },
                { x: 360, y: 155 },
                { x: 615, y: 265 },
                { x: 865, y: 255 },
                { x: 1095, y: 360 }
              ]
            },
            {
              id: 'tube-5s2-b',
              radius: 40,
              color: '#c084fc',
              points: [
                { x: 110, y: 535 },
                { x: 360, y: 565 },
                { x: 615, y: 455 },
                { x: 865, y: 465 },
                { x: 1095, y: 360 }
              ]
            }
          ],
          targets: [
            { id: 'target-5-core', label: 'CENTRAL ENERGY CORE', x: 1095, y: 360, radius: 40, required: 16, requiredCharge: 0 }
          ],
          obstacles: [
            { id: 'obs-5s2-1', type: 'rect', x: 485, y: 325, w: 34, h: 70 },
            { id: 'obs-5s2-2', type: 'circle', x: 740, y: 360, radius: 28, moveAxis: 'y', moveRange: 105, moveSpeed: 2.2 },
            { id: 'obs-5s2-3', type: 'circle', x: 925, y: 220, radius: 22, moveAxis: 'x', moveRange: 48, moveSpeed: 1.8 }
          ],
          powerups: [
            { id: 'pu-5s2-s', kind: 'stabilizer', x: 615, y: 360, radius: 15, duration: 5.5, respawnTime: 16 },
            { id: 'pu-5s2-e1', kind: 'energy', x: 365, y: 360, radius: 14, amount: 28, respawnTime: 13 },
            { id: 'pu-5s2-e2', kind: 'energy', x: 865, y: 360, radius: 14, amount: 26, respawnTime: 15 }
          ]
        }
      ]
    }
  ];

  function getLevelById(id) {
    return LEVELS.find((lvl) => lvl.id === Number(id)) || null;
  }

  GQ.LEVELS = LEVELS;
  GQ.getLevelById = getLevelById;
})(typeof window !== 'undefined' ? window : globalThis);
