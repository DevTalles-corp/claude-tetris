# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

A classic Tetris implementation in vanilla JavaScript using the HTML5 Canvas API. No build process, no package manager, no external dependencies — just three files (`index.html`, `style.css`, `game.js`).

## Running the game

There is no build/install/test step. Either open `index.html` directly in a browser, or serve the directory with any static file server, e.g.:

```bash
npx serve .
# or
python3 -m http.server 8000
```

Then open the served URL. Opening `index.html` directly (`file://`) also works since there are no modules or fetch calls requiring a server.

There are no linting or test commands configured in this repo.

## Architecture

All game logic lives in `game.js` (single file, no modules). It follows a straightforward procedural structure built around global state and two `<canvas>` elements:

- **Board model**: `board` is a `ROWS × COLS` matrix (20×10) where each cell is `0` (empty) or an integer 1–7 identifying the piece color (indexes into `COLORS`).
- **Pieces**: `PIECES` defines the 7 tetrominoes as small square matrices. Rotation (`rotateCW`) is a matrix transpose + row reverse, not a lookup table.
- **Collision** (`collide`): checks a shape against board bounds and already-locked cells.
- **Wall kicks** (`tryRotate`): after rotating, tries offsets `[0, -1, 1, -2, 2]` columns until one doesn't collide, else the rotation is discarded.
- **Game loop** (`loop`): driven by `requestAnimationFrame`; accumulates elapsed time in `dropAccum` and advances the piece one row once `dropInterval` is exceeded, otherwise calls `lockPiece()`.
- **Line clearing** (`clearLines`): scans bottom-to-top, splices full rows out and unshifts empty rows at the top; awards score via `LINE_SCORES` multiplied by `level`, and recomputes `level`/`dropInterval`.
- **Ghost piece**: `ghostY()` projects the current piece straight down to its landing row; `draw()` renders it at `globalAlpha = 0.2`.
- **Rendering**: `draw()` redraws the whole board every frame onto `#board`; `drawNext()` renders the next-piece preview onto the separate `#next-canvas`. There is no dirty-rect optimization.
- **Input**: a single `keydown` listener dispatches on `e.code` (arrows, `Space`, `KeyX`, `KeyP`) and is gated by `paused`/`gameOver` state.
- **Game over / pause**: both reuse the same `#overlay` DOM element, swapping its title/score text (`endGame`, `togglePause`).

State (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, timing vars) is held in module-level `let` variables reset by `init()`; the restart button calls `init()` directly.

### Tunable constants (top of `game.js`)

- `COLS` / `ROWS` — board dimensions (10×20). If changed, the `<canvas id="board">` `width`/`height` in `index.html` must be updated to match (`COLS × BLOCK`, `ROWS × BLOCK`).
- `BLOCK` — pixel size per cell (30).
- `COLORS` — per-piece color palette.
- `LINE_SCORES` — points for 1/2/3/4 simultaneous line clears, multiplied by `level`.
- `dropInterval` — initial fall speed in ms (1000); speeds up per level as `max(100, 1000 - (level-1)*90)`.
