# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Vanilla JS Tetris clone on HTML5 Canvas: `index.html` + `style.css` + `game.js`. No dependencies, no `package.json`, no bundler, no linter, no test suite. The README and in-game UI text are in Spanish; keep user-facing strings in Spanish.

## Running

Open `index.html` directly, or serve the directory statically (preferred):

```bash
python -m http.server 8000   # then http://localhost:8000
npx serve .
```

There is nothing to build or test; verify changes by playing in the browser.

## Architecture (`game.js`)

- Classic script (not a module) with `'use strict'`. All game state lives in module-level `let` globals (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `lastTime`, `dropAccum`, `dropInterval`, `animId`). `init()` resets all of them and is also the restart handler.
- **Board**: `ROWS × COLS` matrix; `0` = empty, `1–12` = piece type (1–7 standard, 8–10 pentominoes +/U/Y, 11 single 1×1, 12 hollow 3×3, 18 wildcard). Types 13–17 are power-ups and never stay on the board, which doubles as the index into `COLORS` and `PIECES` (index 0 of both is `null`). Piece shapes store their type number in filled cells, so merged cells carry their color.
- **Piece generation**: `randomType()` picks hollow (`HOLLOW_CHANCE`), a pentomino (`PENTOMINO_CHANCE`) or a standard piece. A Tetris in `clearLines()` sets `singleReward`; `spawn()` then makes the *new* `next` a single (the already-previewed piece is kept). Every shape must fit the 4×4 preview.
- **Power-ups**: every `POWERUP_EVERY` lines `clearLines()` sets `powerupPending`; `spawn()` queues a random 1×1 power-up into `next` (after a pending single). `lockPiece()` calls `applyPowerup()` instead of `merge()`. Bomb/Ray area comes from `powerupArea()` (also drawn as a preview); Ray has `piece.dir` (`'row'`/`'col'`), toggled by `tryRotate`. Dye turns a color into `WILD_TYPE`; `rowComplete()` lets each wildcard cover one empty cell in its row. Freeze sets `freezeMs`, during which `loop` doesn't accumulate `dropAccum`.
- **Pieces**: `{ type, shape, x, y }` with square-ish matrices; rotation is `rotateCW` (transpose + reverse) and `tryRotate` tries horizontal kicks `[0, -1, 1, -2, 2]`. Only clockwise rotation exists.
- **Collision**: `collide(shape, ox, oy)` is the single source of truth for movement, rotation, ghost projection (`ghostY`), gravity, and game-over detection (spawn collision in `spawn()`). Cells with `y < 0` are allowed.
- **Lock pipeline**: `lockPiece()` → `merge()` → `clearLines()` (updates score/lines/level/`dropInterval`) → `spawn()` (promotes `next`, may call `endGame()`).
- **Loop**: `requestAnimationFrame`-based `loop(ts)` accumulates `dt` into `dropAccum` and applies gravity when it exceeds `dropInterval`, then redraws everything. Pause/game-over stop it via `cancelAnimationFrame(animId)`.
- **Speed/scoring**: level = `floor(lines / 10) + 1`; `dropInterval = max(100, 1000 - (level - 1) * 90)`; line clears use `LINE_SCORES[n] * level`; soft drop +1/row, hard drop +2/cell.

## Gotchas

- Canvas sizes in `index.html` are coupled to constants in `game.js`: `#board` must be `COLS × BLOCK` by `ROWS × BLOCK` (300×600), and `#next-canvas` (120×120) assumes a 4×4 preview grid at 30px (`drawNext`).
- `endGame()` can be reached from inside `loop()` (gravity → `lockPiece` → `spawn`). At that point the `cancelAnimationFrame` in `endGame` is a no-op (the current frame already fired), so `loop` itself checks `gameOver` before re-requesting a frame, and bails out at the top if `gameOver`/`paused`. Keep both guards when changing loop/game-over flow.
- Resuming from pause (`togglePause`) does not re-add the `hidden` class to `#overlay`.

## CI

- `.github/workflows/claude-issue-triage.yml`: on issue opened, or edited (title/body only), Claude reads the issue + code and writes `.triage/triage.json`; a `github-script` step then applies labels (one type, `area: *`, one `priority: *`, only labels that exist in the repo) and upserts a single Spanish diagnosis comment marked `<!-- claude-issue-triage -->`.
- `claude.yml` responds to `@claude` mentions; `claude-code-review.yml` reviews PRs. All use the `CLAUDE_CODE_OAUTH_TOKEN` secret.
