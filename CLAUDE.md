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

`game.js` is a single classic script (not a module) that grabs DOM elements by id at load time and ends by calling `buildBackground()`, `applyTheme('dark')`, `fitCanvas()` and `prepareTurn()`. Game state lives in module-level `let` variables. Per-game state is reset in `resetGame()`, shared by `init()` (start or repeat a turn) and `prepareTurn()` (wait for the next player); new per-game state must be reset there. `best` and `results` persist across games.

- **One color index encodes everything.** Piece type 1–7 is the index into `PIECES` and `COLORS`, and it is also the value stored in the shape matrices and in `board` cells (`0` = empty). Index `0` of both arrays is `null`. A new piece needs matching entries in both, and `randomPiece()` hardcodes the count of 7.
- **All movement goes through `collide(shape, x, y)`**: keyboard moves, rotation kicks, gravity, `ghostY()` and the game-over check in `spawn()`. Cells above the board (`y < 0`) are allowed.
- **Locking is one chain:** `lockPiece()` → `merge()` → `clearLines()` → `spawn()` → possibly `endGame()`. It is reached from gravity in `loop()`, from `softDrop()` and from `hardDrop()`.
- **Two independent render targets:** `draw()` repaints the board every frame; `drawNext()` repaints the preview on spawn, theme change and resize.
- **HUD is not redrawn by the loop.** Code that changes `score`, `lines` or `level` must call `updateHUD()`.
- **Loop control** is done by cancelling and re-requesting `animId`, in `resetGame()` (cancel), `init()`, `togglePause()` (resume calls `loop()` directly) and `endGame()`. `endGame()` can run *inside* `loop()`, so `loop()` only requests another frame `if (!gameOver)`; keep that check when touching it. When the loop stops (pause, game over) the visual effects freeze with it.
- **The overlay is shared** by the pending turn, pause, game over and champion screens; its visibility is the `hidden` class and `showOverlay(mode, …)` sets `overlay.dataset.mode` (`ready` | `pause` | `gameover` | `champion`), which CSS uses to pick colors and which buttons show.
- **Visual effects never touch game logic.** Everything in `fx` (particles, row flashes, lock flashes, drop trails, popups, rings, shake), `rowShift` (rows still sliding down after a clear) and `view` (the active piece's smoothed position) is cosmetic: logic and `ghostY()` always use `current.x/y` and `board`. `updateFx(dt)` runs in `loop()`; `resetFx()` (called from `resetGame()`) clears it all; `endGame()` empties `fx` before its last `draw()`. Cleared rows must be read in `fxLineClear()` *before* `clearLines()` removes them.
- **Blocks are cached sprites.** `getSprite()` pre-renders each color once (body with bevel + a separate glow layer) per size/pixel ratio, and `draw()` paints all glows first and then all bodies. `spriteCache` and `bgLayer` (grid/checker/vignette, `buildBoardBg()`) depend on the theme and canvas resolution, so `applyTheme()` and `fitCanvas()` rebuild them.
- **Tournament:** `results` (finished game scores in play order, `localStorage` key `tetris-tournament`) is the only tournament state; turn, round, standings and champion are derived from it. `endGame()` appends to it once per game. `prepareTurn()` leaves the game `waiting` (no loop, game keys ignored) until `startTurn()`. `updateHUD()` also repaints the standings panel.
- **Persistent state:** `best` (score record) lives in `localStorage` under `tetris-best` and is deliberately *not* reset by `init()`.

## GitHub

`main` is published with GitHub Pages at https://fmossi.github.io/claude-tetris/, so a merge goes live. `.github/workflows/` holds three Claude workflows: `claude.yml` (`@claude` mentions), `claude-code-review.yml` (pull requests) and `claude-issue-triage.yml` (issues). The triage one is deliberately split into a read-only `analyze` job and a `publish` job that writes to the issue without running Claude, because issue text is untrusted; keep that split.

## Coupled values

- `COLS`, `ROWS` and `BLOCK` must match the `width`/`height` of `<canvas id="board">` in `index.html` (`COLS × BLOCK` by `ROWS × BLOCK`) and the `1:2` ratio of `--board-w` in `style.css`. Those attributes are only the logical size: `fitCanvas()` replaces the backing store at runtime with a whole number of device pixels per cell (crisp on HiDPI and when CSS scales the board), and all drawing code stays in logical `BLOCK` units.
- `drawNext()` centers the piece in a 4×4 grid of `NEXT_BLOCK` (26 px) cells inside the 120×120 `next-canvas`. CSS may display that canvas smaller.
- `applyTheme()` reads `--grid`, `--cell-alt`, `--board-top`, `--board-bottom`, `--glow`, `--flash`, `--accent` and `--danger` from CSS to paint the canvas. Keep both themes defining all of them: `--accent` and `--danger` as `#rrggbb` (`alpha()` parses them), `--glow` as a number, `--flash` as a bare `r, g, b` triplet, and the rest as any canvas color. `game.js` also publishes `COLORS` as `--c1`…`--c7` for the title and background pieces.
- The number of `PLAYERS` is mirrored by `repeat(3, …)` on `#standings-list` in `style.css`.
- Controls are listed in the `keydown` handler, the panel in `index.html` and the README table (`Enter` only starts a turn, when waiting or on game over).
- The README documents the scoring, level speed formula and tunable constants; update it when those change.
