# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Tetris en JavaScript vanilla + HTML5 Canvas. Sin dependencias, sin build, sin tests, sin linter. README.md en español.

## Ejecutar

- Abrir `index.html` directo en el navegador, o servidor local: `python3 -m http.server 8000`.

## Arquitectura

Tres archivos, todo el juego en `game.js` (script clásico, no módulo, `'use strict'`):

- `index.html`: define los IDs que `game.js` busca con `getElementById` (`board`, `next-canvas`, `score`, `lines`, `level`, `overlay`, `overlay-title`, `overlay-score`, `restart-btn`). Renombrar un ID rompe el juego.
- `game.js`: estado global mutable (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`...) declarado con `let` y reiniciado en `init()`.
  - Piezas: matrices con índice de color (1–7) en `PIECES`, que indexa también `COLORS`. 0 = vacío. Nuevo tipo de pieza = añadir a ambos arrays y ajustar `randomPiece` (usa `Math.random()*7`).
  - Flujo: `loop` (requestAnimationFrame) acumula `dropAccum` y baja la pieza al superar `dropInterval`; si colisiona → `lockPiece` → `merge` → `clearLines` → `spawn`. `spawn` llama a `endGame` si la nueva pieza colisiona.
  - `clearLines` calcula puntaje (`LINE_SCORES * level`), nivel (cada 10 líneas) y `dropInterval` (`max(100, 1000 - (level-1)*90)`).
  - Rotación: `rotateCW` + wall kicks simples `[0,-1,1,-2,2]` en `tryRotate` (no SRS).
  - Pausa/game over reutilizan el mismo `#overlay` (título y puntaje cambian por texto); pausar cancela el rAF y reanudar relanza `loop`.
- `style.css`: estilos; el overlay se oculta con la clase `hidden`.

Texto de UI mezcla inglés (etiquetas HUD) y español (overlay, controles).
