# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Running the game

No build step or install needed. Open `index.html` directly in a browser or via a local static server:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
npx serve .
```

## Architecture

Four files, no framework, no bundler:

- **`index.html`** — DOM structure: a `<canvas id="board">` (300×600 px) plus a sidebar with score/lines/level displays, a `<canvas id="next-canvas">` for the next-piece preview, and a shared overlay div that covers both Pause and Game Over states.
- **`style.css`** — Dark retro-arcade theme; uses CSS variables, flexbox, and `backdrop-filter` on the overlay.
- **`powerups.js`** — Power-up system, loaded before `game.js`: `POWERUP_CONFIG` (spawn tuning), `WILDCARD` color index (8), and `POWERUP_REGISTRY` filled via `registerPowerUp(def)`. Each def is self-contained: `apply(api)` mutates the board and returns animation data; `render(ctx, progress, data, helpers)` draws the effect. Adding a power-up = one `registerPowerUp` call, no `game.js` changes.
- **`game.js`** — All game logic (~300 lines, `'use strict'`). Key globals: `board` (10×20 matrix of color indices), `current`/`next` (piece objects with `{type, shape, x, y}`), and a handful of scalar state vars (`score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, `dropAccum`, `animId`).

### Core function map in `game.js`

| Function | Purpose |
|---|---|
| `collide(shape, ox, oy)` | Bounds + overlap check |
| `rotateCW(shape)` | Transpose + reverse for clockwise rotation |
| `tryRotate()` | Rotation with ±1/±2 column wall kicks |
| `ghostY()` | Projects landing row for ghost piece |
| `lockPiece()` | `merge → activatePowerUp → clearLines → spawn` |
| `clearLines()` | Removes full rows, updates score/level/speed |
| `loop(ts)` | `requestAnimationFrame` game loop; drives gravity via `dropAccum` |
| `init()` | Full reset, starts the loop |

### Tunable constants

`COLS`, `ROWS`, `BLOCK`, `COLORS`, `LINE_SCORES`, initial `dropInterval`. If `COLS`, `ROWS`, or `BLOCK` change, update the `width`/`height` attributes on `<canvas id="board">` in `index.html` accordingly (`COLS×BLOCK` and `ROWS×BLOCK`).

### Power-ups flow

- Every `linesPerRoll` cleared lines, `rollPowerUp()` rolls `spawnChance` (respecting `cooldownPieces` and max one special piece). A hit is attached to the **next** piece (`piece.powerUp = id`).
- `lockPiece()` becomes `merge → activatePowerUp → clearLines → spawn`; the effect origin is the piece's center cell. Bonus = `def.bonus × level`, added once.
- Freeze uses `freezeRemaining`, decremented by the loop's `dt` (no `setTimeout`), so manual pause stops it automatically.
- Animations live in `activeEffects` and are purely visual (board is already updated).
- Debug: open with `?debug=1` and press `1`–`5` to give the current piece a power-up.
