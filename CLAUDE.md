# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Vanilla JavaScript Tetris (HTML5 Canvas + CSS). No dependencies, no build step, no package.json, no tests, no linter. The README and UI text are in Spanish.

## Running

Open `index.html` directly, or serve statically (`python3 -m http.server 8000`) and visit `http://localhost:8000`.

## Architecture

Three files: `index.html` (canvas `#board` 300×600, side panel, `#overlay` for pause/game over), `style.css`, and `game.js` (all logic, loaded as a classic script, no modules).

`game.js` is a single-file procedural game built on module-level mutable globals (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, ...), all (re)initialized in `init()`, which is also the restart handler.

Key points that span several functions:
- Board cells and piece shapes both store color indices 1–8 (0 = empty), which index into `COLORS` and `PIECES`. Adding a piece means extending both arrays; `randomPiece` derives its range from `PIECES.length - 1`.
- Gravity runs in `loop()` (requestAnimationFrame + `dropAccum` vs `dropInterval`). Player input is handled separately in the `keydown` listener, so soft/hard drop and gravity each call `lockPiece()` (merge → `clearLines` → `spawn`) independently.
- `spawn()` promotes `next` to `current` and calls `endGame()` if it collides immediately. `endGame()` cancels the animation frame; `togglePause()` cancels/restarts the loop and reuses the same overlay as game over.
- Scoring and speed are computed in `clearLines()` (`LINE_SCORES[n] * level`; level = lines/10 + 1; `dropInterval = max(100, 1000 - (level-1)*90)`). Soft drop adds 1/row and hard drop 2/row in their own functions.
- Rotation (`tryRotate`) is clockwise only with simple horizontal kicks `[0,-1,1,-2,2]`, not SRS. `ghostY()` is used only for rendering and hard drop.
- Piece spawn rows start at `y = 0`; `collide()` tolerates `ny < 0`.
