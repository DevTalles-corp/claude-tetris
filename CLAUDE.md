# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Vanilla JS Tetris on HTML5 Canvas. No dependencies, no `package.json`, no build, no tests, no linter. UI text and README are in Spanish — keep user-facing strings in Spanish.

## Run

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```
Opening `index.html` directly also works.

## Architecture

Three files: `index.html` (DOM + two canvases + overlay), `style.css` (dark theme), `game.js` (all logic, global script, `'use strict'`, no modules).

Key points in `game.js`:
- **State** is module-level `let` globals (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, `animId`, …), all reset in `init()`. Restart button calls `init()`.
- **Board**: `ROWS × COLS` matrix; cells hold `0` or a piece type index 1–7, which indexes both `PIECES` and `COLORS` (index 0 is `null` in both). Piece shape matrices store their own type index as cell values, so `merge()` copies values straight into the board.
- **Movement** always goes through `collide(shape, x, y)`; rotation is `rotateCW` + wall kicks `[0,-1,1,-2,2]` in `tryRotate`.
- **Piece lifecycle**: `lockPiece()` → `merge()` → `clearLines()` (updates score/level/`dropInterval`) → `spawn()` (promotes `next`, triggers `endGame()` if spawn collides).
- **Loop**: `requestAnimationFrame(loop)` accumulates `dt` into `dropAccum` and drops one row per `dropInterval`. Pause/game-over stop it via `cancelAnimationFrame(animId)`.
- **HUD** is DOM (`updateHUD()`), not canvas; called after every keydown and line clear.

## Gotchas

- Changing `COLS`/`ROWS`/`BLOCK` requires updating `<canvas id="board">` width/height in `index.html` (`COLS×BLOCK` × `ROWS×BLOCK`).
- Next-piece preview assumes a 4×4 grid of 30px on a 120×120 canvas (`drawNext`).
