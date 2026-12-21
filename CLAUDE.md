# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A vanilla-JS Tetris. No build, no dependencies, no package.json. Three source files: [index.html](index.html), [style.css](style.css), [game.js](game.js).

## Running

Open [index.html](index.html) directly in a browser, or serve statically (`python3 -m http.server 8000`, `npx serve .`). There is no build, lint, or test setup.

## Architecture (game.js)

All game logic lives in [game.js](game.js) as module-level functions over shared module-level mutable state (`board`, `current`, `next`, `score`, `lines`, `level`, etc.) — there is no class or encapsulation. `init()` resets all of it and is also the restart handler.

Key invariants to preserve when editing:

- **Board model**: `board` is a `ROWS × COLS` matrix; each cell is `0` (empty) or a color index `1–7`. The index is both the `PIECES`/`COLORS` array position and the piece identity. `PIECES[0]` and `COLORS[0]` are `null` placeholders so indices line up.
- **Pieces** are square matrices rotated by transpose-and-reverse (`rotateCW`); `tryRotate` applies basic wall kicks (`[0,-1,1,-2,2]`).
- **Game loop** is `requestAnimationFrame`-driven (`loop`), accumulating `dt` into `dropAccum` and dropping one row when it exceeds `dropInterval`. Pause/resume cancels and restarts the frame via `animId`; always `cancelAnimationFrame(animId)` before starting a new loop to avoid double loops.
- **Canvas sizing is implicit**: `board` canvas is `COLS*BLOCK × ROWS*BLOCK` (300×600) hard-coded in [index.html](index.html). If you change `COLS`, `ROWS`, or `BLOCK` in game.js, update the `<canvas id="board">` width/height to match or rendering breaks.
- **Spawn-time collision** = game over (`spawn` → `endGame`); there is no lock-delay or hold piece.

## Conventions

UI strings shown to the player are in Spanish (overlay text, controls). Keep new user-facing text in Spanish for consistency.
