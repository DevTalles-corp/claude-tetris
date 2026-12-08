# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Vanilla JavaScript Tetris on HTML5 Canvas. No dependencies, no `package.json`, no build step, no linter, and no test suite. The README is written in Spanish; the UI copy is a mix of English labels (SCORE, LINES) and Spanish text (`Reiniciar`, `pausa`).

## Running

- Open `index.html` directly, or serve the directory: `python3 -m http.server 8000` and visit `http://localhost:8000`.
- There are no test or lint commands. Verify changes by playing the game in a browser.
- CI: `.github/workflows/claude.yml` runs Claude Code on `@claude` mentions in issues/PRs, and `claude-code-review.yml` reviews PRs. There is no other CI.

## Architecture

Three files: `index.html` (DOM + two canvases), `style.css`, and `game.js`, which holds all logic and is loaded as a classic (non-module) script at the end of `<body>`.

`game.js` keeps all game state in module-level `let` variables (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, ...), declared in one line near the top. `init()` resets all of it and is also the restart button handler.

- `loop(ts)` is the `requestAnimationFrame` loop. It accumulates elapsed time and drops the piece one row when `dropAccum >= dropInterval`, then calls `draw()`.
- `board` is a `ROWS x COLS` matrix of `0` or a color index `1-7` into `COLORS`. `PIECES` and `COLORS` are index-aligned.
- Landing a piece goes through `lockPiece()`, which calls `merge()`, `clearLines()`, then `spawn()`. A spawn that collides immediately triggers `endGame()`.
- `clearLines()` owns scoring, the level-up (every 10 lines) and the `dropInterval` formula, so speed and score tuning all live there.
- `tryRotate()` does rotation with simple wall kicks (offsets `0, -1, 1, -2, 2`). `rotateCW()` is transpose plus row reverse.
- Piece shapes store their color index in each filled cell (not `1`), so `merge()` copies shape values straight into `board`. `PIECES[0]`/`COLORS[0]` are placeholders; `randomPiece()` picks `1-7`.
- Pause and game over work by `cancelAnimationFrame(animId)`; `loop()` itself never checks `paused` or `gameOver`, and resuming calls `loop()` directly. Any new stop/resume path must manage `animId` the same way.

## Gotchas

- Canvas size is hard-coded in `index.html` (`#board` is 300x600, `#next-canvas` is 120x120). If you change `COLS`, `ROWS` or `BLOCK` in `game.js`, update the `width`/`height` attributes to `COLS*BLOCK` x `ROWS*BLOCK`.
- `endGame()` is called from inside `loop()` (via `lockPiece()` -> `spawn()`), but `loop()` re-schedules itself with `requestAnimationFrame` afterwards, so the loop keeps running after game over. Keep this in mind when touching game-over or loop logic.
- Input is handled with `e.code` (`KeyP`, `KeyX`, `ArrowUp`, `Space`, ...), so key bindings are layout-independent.
