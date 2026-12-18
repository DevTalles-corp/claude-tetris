# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Tetris in vanilla JavaScript + HTML5 Canvas. No dependencies, no build step, no package.json, no tests, no linter. UI text and README are in Spanish.

## Running

Open `index.html` directly in a browser, or serve the folder (e.g. `python -m http.server` and visit `localhost:8000`). Reload to see changes.

## Architecture

Three files, all loaded by `index.html` (`game.js` via a plain `<script>`, so everything is global scope under `'use strict'`):

- `index.html` — fixed DOM: `#board` canvas (300x600 = 10x20 cells at `BLOCK`=30px), `#next-canvas` (120x120), HUD spans (`#score`, `#lines`, `#level`), and `#overlay` shared by PAUSA and GAME OVER.
- `style.css` — layout and theme.
- `game.js` — all logic, a single module-level state machine:
  - State lives in top-level `let` variables (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, ...), all reset in `init()`. Restart button calls `init()` again.
  - Board is a `ROWS x COLS` matrix of ints: `0` is empty, `1-7` index into both `COLORS` and `PIECES` (same index = same piece type). Piece `shape` is a square-ish matrix holding that index in filled cells.
  - Loop: `loop(ts)` via `requestAnimationFrame` accumulates `dropAccum` and gravity-drops when it passes `dropInterval`; it calls `draw()` every frame. Pause/game over stop it with `cancelAnimationFrame(animId)`; unpausing restarts it by calling `loop` directly.
  - Piece lifecycle: `lockPiece()` = `merge()` -> `clearLines()` -> `spawn()`. `spawn()` promotes `next`, generates a new `next`, and calls `endGame()` if the spawn position collides.
  - Rotation (`tryRotate`) rotates the matrix clockwise and tries horizontal kicks `[0,-1,1,-2,2]` (no SRS, no rotate-CCW).
  - `clearLines()` owns scoring/leveling: `LINE_SCORES[n] * level`, level = `floor(lines/10)+1`, `dropInterval = max(100, 1000 - (level-1)*90)`. Soft drop gives +1/cell, hard drop +2/cell.
  - Input is a single `keydown` listener (arrows, `X` rotate, `Space` hard drop, `P` pause); it calls `updateHUD()` after every key.
