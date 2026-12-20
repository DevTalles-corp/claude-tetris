# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

A classic Tetris implementation in vanilla JavaScript using the HTML5 Canvas API. No build process, no package manager, no external dependencies — just three files (`index.html`, `style.css`, `game.js`).

## Gotchas

- `COLS` / `ROWS` (top of `game.js`) — board dimensions (10×20). If changed, the `<canvas id="board">` `width`/`height` in `index.html` must be updated to match (`COLS × BLOCK`, `ROWS × BLOCK`); nothing enforces this automatically.
