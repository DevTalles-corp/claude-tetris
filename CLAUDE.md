# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Tetris in vanilla JavaScript with HTML5 Canvas: `index.html`, `style.css`, `game.js`. There is no `package.json`, build step, linter or test suite, and no dependencies. Keep it that way unless asked otherwise.

UI messages, the README and `<html lang>` are in Spanish (the side panel labels are in English).

## Commands

```powershell
start index.html               # open the game directly
python -m http.server 8000     # or serve it at http://localhost:8000 (also: npx serve .)
node --check game.js           # syntax check only, needs Node
```

Behavior changes can only be verified by playing the game in a browser.

## Architecture

`game.js` is a single classic script (not a module) that grabs DOM elements by id at load time and calls `init()` at the end. All game state lives in module-level `let` variables that `init()` resets, so restart is just another `init()` call. New state must be reset there too.

- **One color index encodes everything.** Piece type 1–7 is the index into `PIECES` and `COLORS`, and it is also the value stored in the shape matrices and in `board` cells (`0` = empty). Index `0` of both arrays is `null`. A new piece needs matching entries in both, and `randomPiece()` hardcodes the count of 7.
- **All movement goes through `collide(shape, x, y)`**: keyboard moves, rotation kicks, gravity, `ghostY()` and the game-over check in `spawn()`. Cells above the board (`y < 0`) are allowed.
- **Locking is one chain:** `lockPiece()` → `merge()` → `clearLines()` → `spawn()` → possibly `endGame()`. It is reached from gravity in `loop()`, from `softDrop()` and from `hardDrop()`.
- **Two independent render targets:** `draw()` repaints the board every frame; `drawNext()` repaints the preview only on spawn.
- **HUD is not redrawn by the loop.** Code that changes `score`, `lines` or `level` must call `updateHUD()`.
- **Loop control** is done by cancelling and re-requesting `animId`, in `init()`, `togglePause()` and `endGame()`. `endGame()` can run *inside* `loop()`, which then goes on to request another frame, so check `gameOver`/`paused` when touching this.
- **The overlay is shared** by pause and game over; its visibility is the `hidden` class.

## Coupled values

- `COLS`, `ROWS` and `BLOCK` must match the `width`/`height` of `<canvas id="board">` in `index.html` (`COLS × BLOCK` by `ROWS × BLOCK`).
- `drawNext()` assumes a 4×4 preview with 30 px cells, matching the 120×120 `next-canvas`.
- Controls are listed in the `keydown` handler, the panel in `index.html` and the README table.
- The README documents the scoring, level speed formula and tunable constants; update it when those change.
