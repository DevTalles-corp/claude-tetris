# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Vanilla JS Tetris on HTML5 Canvas. No dependencies, no build step, no package.json, no tests, no linter. The README and UI strings are in Spanish; keep user-facing text in Spanish.

## Running

- Open `index.html` directly, or serve statically: `python3 -m http.server 8000` and visit `http://localhost:8000`.

## Architecture

Three files, loaded in order by `index.html`: `style.css`, then `game.js` as a classic (non-module) script at the end of `<body>`.

`game.js` is a single file using module-level mutable state (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, ...) declared on one `let` line and reset in `init()`. It looks up DOM elements by id at load time, so any id renamed in `index.html` (`board`, `next-canvas`, `score`, `lines`, `level`, `overlay`, `overlay-title`, `overlay-score`, `restart-btn`) must be renamed in `game.js` too.

Game flow:
- `loop(ts)` is the `requestAnimationFrame` loop. It accumulates `dropAccum` and applies gravity when it passes `dropInterval`, then calls `draw()`. Pause and game over stop it with `cancelAnimationFrame(animId)`. Unpausing restarts it by calling `loop` directly.
- Piece lifecycle: `lockPiece()` → `merge()` → `clearLines()` → `spawn()`. `spawn()` promotes `next` to `current` and calls `endGame()` if the new piece collides immediately.
- `board` is a `ROWS × COLS` grid of 0 or a piece type index (1–7). That index also selects the entry in `COLORS` and `PIECES`, which are parallel arrays with `null` at index 0.
- Rotation (`rotateCW` + `tryRotate`) works by rotating the shape matrix clockwise and trying horizontal kicks `[0, -1, 1, -2, 2]`. There is no counter-clockwise rotation and no vertical kick.
- Scoring and speed live in `clearLines()`: `LINE_SCORES[cleared] * level`, level = `floor(lines/10) + 1`, `dropInterval = max(100, 1000 - (level-1)*90)`. Soft drop gives +1 per cell and hard drop +2 per cell.
- The board is 300×600 px, and the `BLOCK = 30` constant must match `COLS`/`ROWS` and the canvas `width`/`height` attributes in `index.html`.
