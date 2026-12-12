# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

There is no package.json, build step, linter, or test suite. Don't look for one.

- Run the game: open `index.html` directly in a browser, or serve the folder statically (e.g. `python3 -m http.server 8000`, then open http://localhost:8000). Both work because there are no modules or fetches.
- Verify changes by playing in the browser. `game.js` defines everything as top-level globals with no exports, so the logic functions (`collide`, `rotateCW`, `clearLines`, `ghostY`) can't be unit-tested as-is.

## Architecture

Three files, no modules: `index.html` (DOM and canvases), `style.css` (dark theme), `game.js` (all logic). `game.js` is loaded at the end of `<body>` and calls `init()` immediately.

**State** is a set of top-level `let` globals in `game.js` (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropAccum`, `dropInterval`, `animId`). `init()` resets all of them and is also the restart button's handler. Any new state must be added to `init()` too.

**Board and pieces share one integer encoding.** Board cells hold `0` (empty) or `1–8`, which index both `COLORS` and `PIECES` (1=I, 2=O, 3=T, 4=S, 5=Z, 6=J, 7=L, 8=Ring 3x3). `randomPiece()` draws from `PIECES.length - 1`, so new pieces are picked up automatically. `merge()` copies a piece's cell values straight into `board`, so the color comes from the piece's shape matrix. A piece is `{type, shape, x, y}`, where `(x, y)` is the shape's top-left in board coordinates.

**Two entry points drive the game:**
- The `requestAnimationFrame` loop (`loop`) handles gravity and calls `draw()` every frame. `draw()` clears and redraws everything: grid, board, ghost, current piece.
- The `keydown` listener on `document` mutates `current` (move, rotate, drop) and only calls `updateHUD()`. It doesn't draw; the next loop frame does. Keys are ignored while paused or game over, except `P`.

**Locking.** Gravity and hard drop both end in `lockPiece()`, which runs `merge()`, then `clearLines()`, then `spawn()`. `spawn()` is the only place that calls `endGame()`, and only when the new piece collides on arrival.

**Rotation** (`tryRotate`) rotates the matrix clockwise and tries horizontal kicks `[0, -1, 1, -2, 2]`. There are no vertical kicks.

**Scoring and speed** live in `clearLines()`. Points are `LINE_SCORES[n] * level`, using the level from before the clear. Then `level = floor(lines / 10) + 1` and `dropInterval = max(100, 1000 - (level - 1) * 90)`. Soft drop scores 1 point per row and hard drop 2 per row, both in their handlers.

**Rendering constants** are duplicated: `COLS`, `ROWS`, and `BLOCK` in `game.js`, and the hardcoded `width="300" height="600"` on the board canvas in `index.html`. Changing the grid size means changing both. The next-piece preview is a separate 120×120 canvas, drawn only in `drawNext()` (called from `spawn()`), not on every frame.

**Game over.** `loop()` returns early when `gameOver` is set, both at entry and after `draw()`. That second check matters because `endGame()` can run inside the frame (via `lockPiece()` → `spawn()`), and without it the loop would reschedule itself and keep locking pieces in the background. Keep both checks if you change `loop()`. `endGame()` calls `draw()` once so the final board is shown, and `draw()` returns before painting the ghost and current piece when `gameOver` is set, because `current` is the piece that failed to spawn and overlaps the stack.

## Language

The README and all UI strings (`GAME OVER`, `PAUSA`, `Reiniciar`, the controls panel) are in Spanish. Keep user-facing text in Spanish. Code identifiers and comments are in English.
