# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Classic Tetris in vanilla JavaScript with Canvas 2D and CSS. There are no dependencies, no `package.json`, no build step, no linter and no tests.

The README and in-game UI text are in Spanish (panel labels such as SCORE/LINES are in English); code identifiers and comments are in English.

## Running

```bash
python3 -m http.server 8000   # then open http://localhost:8000
xdg-open index.html           # or open the file directly
```

## Architecture

All game logic lives in `game.js`, a classic (non-module) script loaded at the end of `<body>`. It grabs DOM elements by id at load time and calls `init()` immediately. State is a set of module-level `let` variables, reset by `init()`; new state must be reset there too, since the restart button just calls `init()` again.

- **Type index**: a piece's type (1–7) indexes both `PIECES` and `COLORS` (index 0 is `null`), and the same number is stored in the shape matrices and in `board[row][col]`, where 0 means empty. Adding a piece means extending both arrays, using its index as the cell value, and updating the hardcoded `7` in `randomPiece()`.
- **Movement**: every move is validated with `collide(shape, x, y)` before mutating `current`. Cells above the board (`y < 0`) are allowed by `collide`.
- **Locking**: gravity (`loop`), `softDrop` and `hardDrop` all end in `lockPiece()` → `merge()` → `clearLines()` → `spawn()`. `spawn()` triggers `endGame()` if the new piece collides.
- **Scoring and speed**: `clearLines()` updates lines, score, level and `dropInterval`. The starting `dropInterval` of 1000 is set separately in `init()`, so keep it consistent with the formula in `clearLines()`.
- **Loop and overlay**: `loop()` is driven by `requestAnimationFrame` through `animId`. Pause and game over share the single `#overlay` element, toggled with the `hidden` class. Pausing cancels the frame, and resuming must reset `lastTime` so the paused time isn't counted as gravity.
- **Rendering**: `draw()` repaints the whole board every frame. The next-piece preview is drawn only on `spawn()`, and the HUD only when `updateHUD()` is called.

## Coupled values

- Changing `COLS`, `ROWS` or `BLOCK` requires updating the `#board` canvas `width`/`height` in `index.html` (`COLS × BLOCK` by `ROWS × BLOCK`).
- `drawNext()` assumes a 4×4 grid of 30px cells, matching the 120×120 `#next-canvas`.
- Controls are listed in the `keydown` handler, the panel in `index.html`, and the README table.
