# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Vanilla JS Tetris: HTML5 Canvas + CSS, no dependencies, no build, no package.json, no tests, no linter. UI text and README are in Spanish; keep user-facing strings in Spanish.

## Running

Open `index.html` directly, or serve statically (preferred):

```bash
python -m http.server 8000   # then http://localhost:8000
```

## Architecture

Three files: `index.html` (DOM + two canvases + overlay), `style.css` (dark theme), `game.js` (all logic, global script with `'use strict'`, no modules).

`game.js` key points:
- State is module-level `let` globals (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, `animId`…), all reset in `init()`. Restart button calls `init()`.
- `board` is `ROWS × COLS` matrix; cell `0` = empty, `1–7` = piece type, which also indexes `COLORS` and `PIECES`. Piece shape matrices store their type number in filled cells, so merging copies color directly.
- Pieces: `{ type, shape, x, y }`. Rotation = `rotateCW` (transpose + reverse); `tryRotate` applies simple horizontal kicks `[0,-1,1,-2,2]` (not SRS). Only clockwise rotation exists.
- `collide(shape, ox, oy)` is the single source of truth for movement validity; allows cells above row 0 (`ny < 0`).
- Piece lifecycle: `lockPiece()` → `merge()` → `clearLines()` → `spawn()`; `spawn` triggers `endGame()` if the new piece collides immediately.
- Game loop: `requestAnimationFrame(loop)` accumulates `dt` into `dropAccum`; gravity step when ≥ `dropInterval`. Pause cancels the RAF; resume restarts `loop`.
- Scoring: `LINE_SCORES[cleared] * level`; soft drop +1/row, hard drop +2/row. Level = `floor(lines/10)+1`; `dropInterval = max(100, 1000 - (level-1)*90)`.
- Rendering: full redraw every frame (`draw`: grid → board → ghost at alpha 0.2 → current). `drawNext` only redraws on `spawn`, assuming a 4×4 grid of 30px cells in the 120×120 `#next-canvas`.

## Gotchas

- Changing `COLS`/`ROWS`/`BLOCK` requires updating `<canvas id="board">` `width`/`height` in `index.html` (`COLS*BLOCK` × `ROWS*BLOCK`).
- `togglePause` on resume does not re-hide `#overlay` (only `init()` adds `hidden`).
