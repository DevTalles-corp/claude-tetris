# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Vanilla JS Tetris on HTML5 Canvas. No dependencies, no build, no package.json, no linter, no tests. README and UI text are in Spanish — keep user-facing strings Spanish.

## Run

- Open `index.html` directly (`start index.html` on Windows), or
- Static server: `python -m http.server 8000` / `npx serve .` → http://localhost:8000

Verification = manual play in browser (check devtools console for errors).

## Architecture

Three files: `index.html` (DOM + two canvases + overlay), `style.css` (dark theme), `game.js` (all logic, classic script, `'use strict'`, no modules).

`game.js` key points:
- **Global mutable state**: `board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId` declared at top; `init()` resets all (also used by restart button).
- **Board**: `ROWS×COLS` matrix; cell = 0 (empty) or piece type 1–7. Type doubles as index into each skin's `colors` and is the value stored in `PIECES` shape matrices — keep `SKINS[*].colors`/`PIECES` indices aligned (index 0 = `null`).
- **Piece**: `{type, shape, x, y}`; shapes are square matrices, rotation = `rotateCW` (transpose+reverse); `tryRotate` applies wall kicks `[0,-1,1,-2,2]` on x only.
- **Collision**: `collide(shape, ox, oy)` is the single source of truth for moves, rotation, ghost (`ghostY`), and spawn game-over. Cells with `ny < 0` are allowed (above board).
- **Lifecycle**: `lockPiece()` = `merge()` → `clearLines()` → `spawn()`. `spawn()` promotes `next`→`current`, rolls new `next`, triggers `endGame()` if spawn collides, redraws next preview.
- **Loop**: `requestAnimationFrame(loop)`; accumulates dt into `dropAccum`, gravity step when ≥ `dropInterval`. Pause/game over cancel `animId`; resume restarts loop with fresh `lastTime`.
- **Scoring/level**: `LINE_SCORES[cleared] * level`; soft drop +1/row, hard drop +2/row. `level = max(level, floor(lines/10)+1)` (starts at `startLevel`, chosen in pause menu), `dropInterval = intervalForLevel(level)` — recomputed in `clearLines()`.
- **Pause menu**: `#pause-menu` (separate from game-over `#overlay`); `openPauseMenu`/`closePauseMenu`. While paused, keys go to `handlePauseKey`; keys held on resume are ignored until released (`heldKeys`).
- **Rendering**: `draw()` redraws whole board each frame (grid → locked cells → ghost at alpha 0.2 → current). `drawBlock(context, x, y, colorIndex, size, alpha)` shared by board and next preview; it dispatches to `SKINS[skin].block` (pixel coords). `setSkin` persists to `localStorage` (`tetris-skin`) and redraws.
- **Records / start screen**: `#start-screen` shown on load; game starts via `startGame()`. Top 5 persisted in `localStorage` (`tetris-records`); name form on game-over `#overlay`. Keys ignored while typing in `#player-name`.

## Coupling gotchas

- Changing `COLS`/`ROWS`/`BLOCK` requires updating `<canvas id="board">` width/height in `index.html` (`COLS*BLOCK` × `ROWS*BLOCK`).
- Next preview assumes 4×4 grid of 30px (`NB = 30` in `drawNext`, canvas 120×120 in HTML).
- DOM element IDs in `index.html` are looked up at top of `game.js`; renaming one breaks both.
- Controls are listed in four places: `keydown` handler in `game.js`, side panel and pause menu lists in `index.html`, README table.
