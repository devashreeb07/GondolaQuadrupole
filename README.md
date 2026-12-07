# Gondola Quadrupole

**Gondola Quadrupole** is a 2D Resource Management and Physics Puzzle browser game built with Vanilla JavaScript and the HTML5 Canvas 2D API. Set along high-altitude mountain aerial tramways, you pilot a four-pole cable-sheave quadrupole mechanism to focus and steer drifting ion streams through transparent winding energy tubes—managing capacitor energy, crosswind gusts, cable sway, and discrete 90° clockwise gravity shifts across five escalating sectors.

---

## Game Objectives

- Focus and guide drifting positive (`+` Cyan) and negative (`−` Violet) ion streams from tramway emitters through winding energy conduits into target collectors.
- Alternate four-pole magnetic polarity (`+ FOCUS` vs `− INVERT`) and toggle field activation strategically to conserve capacitor energy.
- Adapt to **discrete 90° clockwise gravity rotations** triggered after a fixed number of valid player actions (every 5th action in Sectors 2–3, every 3rd in Sector 4, and every 3rd/2nd in Sector 5).
- Survive dynamic alpine crosswinds, tramway cable sway, and static/moving obstacles across all five sectors to stabilize **The Gondola Core**.

---

## Five-Level Campaign Overview

| Sector | Title | Difficulty | Key Mechanics & Challenges |
| :--- | :--- | :--- | :--- |
| **Level 1** | **Alpine Calibration** | Easy | Guided interactive tutorial, single Cyan (`+`) ion stream, simple winding tube, minimal cable sway, stable gravity, generous timer, target proximity glow. |
| **Level 2** | **Split-Lane Synchronization** | Medium | Dual simultaneous streams (`+` Cyan & `−` Violet), two separate target lanes, **90° clockwise gravity rotation after every 5th valid action**, noticeable cable sway, limited energy, faster ions. |
| **Level 3** | **Crosswind Turbulence** | Medium-Hard | Strong horizontal & vertical wind forces with dynamic gusts, heavy cable movement, moving vertical/horizontal obstacles, primary & secondary streams, higher energy draw. |
| **Level 4** | **Gravity Inversion** | Hard | Three simultaneous ion streams, narrow complex winding tubes, gravity rotation every 3rd action, four moving obstacles, Field Stabilizer power-ups, tight timer. |
| **Level 5** | **The Gondola Core** | Expert | Multi-stage finale (Stage 1: Twin Outer Conduits → Stage 2: Central Energy Core Convergence), severe gales, strong cable sway, rapid gravity shifts, extremely limited energy, Core Stabilization finale. |

---

## Core Gameplay Mechanics

- **Four-Pole Cable-Sheave Quadrupole**: Displays four alternating `N`/`S` magnetic poles suspended from an overhead tramway rail.
  - **`+ FOCUS` (`N-S-N-S`, Cyan)**: Converges matching `+` ions smoothly toward the quadrupole core and damps wind/gravity drift.
  - **`− INVERT` (`S-N-S-N`, Violet)**: Focuses `−` ions while applying quadrupole saddle deflection to `+` ions (ideal for splitting lanes or bending streams around central hazards).
- **Strict Action-Counted Gravity Rule**: Gravity rotates **exactly 90° clockwise** (`DOWN → LEFT → UP → RIGHT → DOWN`) strictly when the valid player action counter reaches the sector threshold—never from elapsed time, frames, or pause state.
- **Resource & Failure Management**:
  - Active fields and Boost overdrive consume energy; standby mode reduces drain. Maintaining ≥78% tube alignment earns resonance energy recovery, and floating **Energy (`⚡`)** and **Stabilizer (`★`)** orbs replenish reserves or damp wind/sway.
  - Failure triggers cleanly with diagnostic feedback on **Energy Depletion**, **Timer Expiry**, **Excessive Collisions**, or **Containment Breach** (ions leaving the permitted area).
- **3-Star Scoring & Progression**: Awards points for deliveries, multi-target synchronization, remaining time, remaining energy, and high alignment. Unlocks sectors sequentially and saves progress, stars, high scores, and settings to `localStorage`.

---

## Technology Stack

- **HTML5 & CSS3**: Responsive 16:9 arcade viewport, glassmorphic HUD/overlays, zero page-scroll interference.
- **Vanilla JavaScript (Modular IIFE Architecture)**: Clean separation across 12 modules (`storage`, `audio`, `physics`, `quadrupole`, `particles`, `collision`, `ions`, `levels`, `player`, `ui`, `game`, `main`) compatible with both `file://` and local HTTP servers.
- **HTML5 Canvas 2D API**: Delta-time physics loop via `requestAnimationFrame`, parallax alpine peaks, moving gondola cabins, translucent winding conduits, pooled snow/spark/shockwave particles, and Core Stabilization finale animation.
- **Web Audio API**: Procedural sound synthesis for UI interactions, polarity switching, field toggling, gravity shifts, collisions, energy warnings, and victory fanfares (toggleable in HUD/Settings).
- **LocalStorage**: Persistent campaign unlocks, best scores, star ratings, and audio/motion preferences.

---

## Project Folder Structure

```text
gondola-quadrupole/
├── index.html               # Entry point, Canvas stage, HUD, and all UI screen overlays
├── LICENSE                  # MIT License
├── README.md                # Project documentation
├── css/
│   └── style.css            # Alpine arcade theme, responsive HUD, and screen styles
├── js/
│   ├── main.js              # Application bootstrapper
│   ├── game.js              # Game state machine, RAF loop, Canvas renderer, scoring
│   ├── player.js            # Keyboard & mouse controls, scroll lock, action events
│   ├── ions.js              # Ion emitters, trajectory integration, target tracking
│   ├── quadrupole.js        # 4-pole magnetic field model, polarity & boost overdrive
│   ├── physics.js           # 90° gravity vectors, crosswind gusts, cable sway
│   ├── levels.js            # Progressive 5-level & multi-stage definitions
│   ├── collision.js         # Tube, obstacle, power-up, target, and bounds geometry
│   ├── particles.js         # Pooled snow, wind streaks, sparks, and shockwaves
│   ├── ui.js                # Menu screens, level cards, settings, delta HUD updates
│   ├── storage.js           # LocalStorage persistence and unlock enforcement
│   └── audio.js             # Procedural Web Audio synthesizer
├── tests/
│   └── verify.js            # Automated Node.js unit & integration verification suite
└── assets/
    ├── audio/               # Audio notes (procedural synthesis used)
    └── images/              # Captured gameplay screenshots
```

---

## Installation & Running Locally

No build tools, package managers, API keys, or backend servers are required.

1. **Clone or download the repository:**
   ```bash
   git clone <your-repository-url>
   cd "Gondola Quadrupole"
   ```
2. **Option A — Open directly in a desktop browser:**
   Double-click `index.html` (works directly over `file://`).
3. **Option B — Serve over a local static server (recommended):**
   ```bash
   python -m http.server 8080
   ```
   Then open `http://localhost:8080` in Chrome, Edge, or Firefox.

---

## Keyboard & Mouse Controls

| Input | Action |
| :--- | :--- |
| `W` `A` `S` `D` / `Arrow Keys` | Steer the Cable-Sheave Quadrupole |
| `Mouse Drag` / `Left-Click` | Position Quadrupole & trigger magnetic pulse |
| `Spacebar` | Switch Magnetic Polarity (`+ FOCUS` ↔ `− INVERT`) |
| `F` or `Right-Click` | Toggle Magnetic Field (`ACTIVE` ↔ `STANDBY`) |
| `E` | Activate Energy Boost & Cable Stabilizer |
| `P` or `Escape` | Pause / Resume Simulation |
| `R` | Instant Restart Current Level |
| `M` | Mute / Unmute Audio |

Visible HUD buttons are also provided for Polarity, Field Toggle, Boost, Sound, Restart, and Pause.

---

## Screenshots

### Main Menu
![Gondola Quadrupole Main Menu](assets/images/main-menu.png)

### Level Selection
![Level Selection Screen](assets/images/level-select.png)

### Level 1 — Alpine Calibration
![Level 1 Alpine Calibration Gameplay](assets/images/level-1-gameplay.png)

### Level 2 — Split-Lane Synchronization (5th-Action Gravity Shift)
![Level 2 Split-Lane Gravity Shift](assets/images/level-2-gravity-shift.png)

### Level 5 — The Gondola Core
![Level 5 The Gondola Core Gameplay](assets/images/level-5-gondola-core.png)

---

## Game Features

- **8 Clean Game States**: `MAIN_MENU`, `LEVEL_SELECTION`, `TUTORIAL`, `PLAYING`, `PAUSED`, `LEVEL_COMPLETE`, `GAME_OVER`, and `FINAL_VICTORY`.
- **Interactive Level 1 Tutorial**: Contextual guidance banner that adapts as you move, switch polarity, and approach the target collector.
- **Dynamic Alpine Environment**: Parallax snow-capped ridges, drifting clouds, moving gondola cabins, crosswind streaks, and cable sway coupled to wind load.
- **Persistent Progression**: Locked levels cannot be entered until unlocked sequentially; best scores, star ratings, total score, and settings persist across page reloads.

---

## Testing & Verification

Run the automated Node.js verification suite:

```bash
node tests/verify.js
```

Verified behaviors:
- **Unit & Integration (`tests/verify.js`)**: Storage unlocking & persistence, exact 5th-action 90° clockwise gravity rotation (never time-based), quadrupole convergent vs saddle deflection forces, tube/obstacle/target/bounds collisions, pause timer/action freeze, all four failure conditions, and multi-stage Level 5 → Final Victory flow across all 5 levels.
- **Headless Chrome E2E Verification**: Verified zero console/runtime errors, Main Menu, Level Selection lock enforcement, How to Play, Level 1 ion simulation, Pause/Resume freeze, `localStorage` persistence across `Page.reload`, Level 2 fifth-action gravity shift to `LEFT (90°)`, and Level 5 rendering.

---

## Future Improvements

- Custom level editor / community conduit sharing via JSON import/export.
- Replay ghost trace recording for 3-star speedruns.
- Gamepad controller analog stick support for quadrupole steering.

---

## Credits & License

Developed as a complete original HTML5 Canvas 2D physics puzzle game.  
Released under the [MIT License](LICENSE).
