# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

No build, package manager, linter, or test suite exists. The game is plain HTML/CSS/JS with zero dependencies.

- Run: open `index.html` directly, or serve the folder statically (e.g. `python3 -m http.server 8000`, then visit `http://localhost:8000`). A static server is preferred because it avoids file:// quirks.
- Tests and lint: none configured. Verify changes by running the game in a browser.

## Architecture

Three files, no modules. Load order matters: `index.html` links `style.css` and loads `game.js` at the end of `<body>`, so the DOM elements exist when `game.js` runs its top-level `getElementById` calls.

- `index.html` owns the DOM ids that `game.js` depends on: `#board` (the 300×600 playfield canvas), `#next-canvas`, `#score`, `#lines`, `#level`, `#overlay` / `#overlay-title` / `#overlay-score`, and `#restart-btn`. Renaming any of these breaks the game silently.
- `game.js` is one `'use strict'` script with global mutable state (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, `dropAccum`, `lastTime`, `animId`). Everything is coordinated through these globals rather than objects or classes.
- Board model: `board` is a `ROWS × COLS` 2D array; `0` is empty and `1..7` is a piece type, which doubles as the index into `COLORS` and `PIECES`. Piece shapes are square matrices using the same 1..7 values.
- Piece lifecycle: `spawn()` promotes `next` to `current` and draws a new `next`. `lockPiece()` = `merge()` → `clearLines()` → `spawn()`. Both soft drop, hard drop, and the timer-driven fall in `loop()` end in `lockPiece()`.
- Collision is centralized in `collide(shape, ox, oy)`. Rotation (`tryRotate`) tries `rotateCW` at kick offsets `[0, -1, 1, -2, 2]`. Any new movement or rotation should go through `collide` too.
- Game loop: `requestAnimationFrame` drives `loop(ts)`, which accumulates `dt` into `dropAccum` and advances the piece when it reaches `dropInterval`. `draw()` redraws everything every frame (grid, locked board, ghost, current piece) with no dirty tracking.
- Input: a single `keydown` listener. `KeyP` toggles pause and is handled before the `paused || gameOver` guard; all other keys are ignored while paused or game over.
- Lifecycle: `init()` resets all state and starts the loop. It is run once at load and again from the restart button. `endGame()` is called from `spawn()` when a new piece collides at spawn; it cancels the animation frame and shows the overlay.
- Scoring and speed are tied together: `clearLines()` updates `lines`, `level` (`floor(lines/10)+1`), and `dropInterval` (`max(100, 1000 - (level-1)*90)`). Line score is `LINE_SCORES[n] * level`. Soft drop adds 1 per row, hard drop adds 2 per row.

## Gotchas

- `game.js` runs `init()` at the bottom of the file; there is no `DOMContentLoaded` wrapper, so keep the script tag at the end of `<body>`.
- `README.md` is written in Spanish and documents the game's rules and tunable constants (`COLS`, `ROWS`, `BLOCK`, `COLORS`, `LINE_SCORES`, `dropInterval`). Changing `COLS`/`ROWS`/`BLOCK` also requires updating the `<canvas id="board">` width and height in `index.html`.
- Known issue: `loop()` calls `draw()` and `requestAnimationFrame(loop)` at the end of every tick, even when the tick just ended the game via `lockPiece() → spawn() → endGame()`. `endGame()` cancels only the frame id that has already fired, so the loop keeps running after Game Over. It is harmless visually but keeps re-locking pieces in the background; fix by returning early when `gameOver` is set.
