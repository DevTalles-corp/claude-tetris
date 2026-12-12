# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Vanilla JavaScript Tetris on HTML5 Canvas. No dependencies, no `package.json`, no build step, no linter, no test suite. The README and all user-facing strings (overlay text, button labels, controls list) are in Spanish; keep new UI text in Spanish.

## Running

Open `index.html` directly (`start index.html` on Windows), or serve the folder statically and visit `http://localhost:8000`:

```bash
python -m http.server 8000
# or: npx serve .
```

Changes are verified manually in the browser; there are no automated tests.

## Architecture

Three files: `index.html` (DOM + two canvases + overlay), `style.css` (dark theme), and `game.js`, which holds all logic as top-level functions sharing module-level mutable state (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropAccum`, `dropInterval`, `animId`). `init()` resets all of that state and is also the restart button handler.

Key conventions that span several functions:

- **Cell values are color indices.** `board` is a `ROWS × COLS` matrix of `0` (empty) or `1–7`. Each entry in `PIECES` uses its own type index as the filled-cell value, so `merge()` copies shape values straight into the board and `drawBlock()` looks them up in `COLORS`. Adding a piece type means adding to `PIECES` and `COLORS` at the same index and updating the `* 7` in `randomPiece()`.
- **`collide(shape, x, y)` is the single validity check** used for movement, rotation (with kicks `[0, -1, 1, -2, 2]` in `tryRotate`), gravity, ghost projection (`ghostY`), and game-over detection in `spawn()`. Cells with `y < 0` are allowed (above the board).
- **Piece lifecycle:** gravity in `loop()` or `softDrop`/`hardDrop` → `lockPiece()` → `merge()` → `clearLines()` (updates score/lines/level/`dropInterval`) → `spawn()` (promotes `next`, generates a new `next`, ends the game if the new piece collides, redraws the preview).
- **Game loop:** `requestAnimationFrame`-driven `loop(ts)` accumulates elapsed time into `dropAccum` and steps the piece once it exceeds `dropInterval`; it redraws the whole board every frame. Pause and game over stop it via `cancelAnimationFrame(animId)`; resuming calls `loop()` again after resetting `lastTime`.
- **HUD** is updated through `updateHUD()`; the keydown handler calls it after every input.

## Board size coupling

`COLS`, `ROWS`, and `BLOCK` in `game.js` must match the `<canvas id="board">` `width`/`height` in `index.html` (`COLS × BLOCK` by `ROWS × BLOCK`, currently 300 × 600). The next-piece preview assumes a 4×4 grid of 30px cells on the 120 × 120 `#next-canvas`.
