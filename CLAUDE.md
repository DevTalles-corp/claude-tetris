# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Tetris en JS vanilla + Canvas. Sin dependencias, sin build, sin tests, sin linter. README en español; UI en español.

## Ejecutar

- `open index.html` o servidor estático: `python3 -m http.server 8000`.

## Arquitectura

Tres archivos: `index.html` (DOM + canvas `#board` 300x600 y `#next-canvas` 120x120), `style.css`, `game.js` (toda la lógica, script global con `'use strict'`, sin módulos).

`game.js` — estado global mutable (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, etc.) reiniciado por `init()`.

- Tablero: matriz `ROWS×COLS` de índices 0–7; índice → color en `COLORS` y forma en `PIECES` (mismo índice).
- Bucle: `loop(ts)` con `requestAnimationFrame`; acumula `dropAccum` vs `dropInterval` (baja con el nivel: `max(100, 1000 - (level-1)*90)`), luego `draw()`.
- Ciclo de pieza: `lockPiece()` = `merge()` → `clearLines()` (puntuación/nivel/velocidad) → `spawn()` (detecta game over por colisión al aparecer).
- Pausa/game over usan `cancelAnimationFrame(animId)` y reutilizan el mismo `#overlay`; `restart-btn` llama `init()`.
- Rotación: `rotateCW` + wall kicks simples `[0,-1,1,-2,2]` en `tryRotate()`.
- Input: un único listener `keydown` (flechas, X, Space = hard drop, P = pausa).
- Puntuación: soft drop +1/celda, hard drop +2/celda, líneas `LINE_SCORES * level`.
