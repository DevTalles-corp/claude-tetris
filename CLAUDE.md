# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Tetris en JS vanilla + HTML5 Canvas. Sin deps, sin build, sin tests, sin linter, sin `package.json`. README en español; UI y comentarios en español.

## Ejecutar

Abrir `index.html` directo, o servidor estático: `python3 -m http.server 8000` → `http://localhost:8000`.

## Arquitectura

Todo en `game.js` (script global, `'use strict'`, sin módulos), cargado por `index.html`. IDs del DOM (`board`, `next-canvas`, `score`, `lines`, `level`, `overlay`, `overlay-title`, `overlay-score`, `restart-btn`) se consultan al inicio de `game.js`; renombrarlos en HTML rompe el JS.

- Estado en variables globales `let` (`board`, `current`, `next`, `score`, ...), reseteadas en `init()` (también es el handler de reinicio).
- Tablero: matriz `ROWS×COLS`, 0 = vacío, 1–7 = índice en `COLORS`/`PIECES` (el mismo número está en las celdas de la forma de la pieza).
- Loop `requestAnimationFrame` (`loop`) acumula `dropAccum` vs `dropInterval`. `animId` se cancela en pausa/game over/init.
- Flujo de pieza: `lockPiece` = `merge` → `clearLines` → `spawn`. `spawn` llama `endGame` si la nueva pieza colisiona.
- `clearLines` también sube nivel y recalcula `dropInterval` (`max(100, 1000-(level-1)*90)`).
- Rotación: `rotateCW` + kicks horizontales `[0,-1,1,-2,2]` en `tryRotate` (no SRS).

## Gotchas

- Tamaño del canvas está duplicado: `BLOCK`/`COLS`/`ROWS` en `game.js` y `width`/`height` del `<canvas id="board">` (300×600) en `index.html`. Cambiar uno exige cambiar el otro.
- `next-canvas` 120×120 con celdas de 30px (`NB` en `drawNext`), cuadrícula 4×4.
- Pieza spawnea en `y: 0`; `collide` permite `ny < 0`.
