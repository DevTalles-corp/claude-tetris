# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Tetris en JavaScript vanilla + HTML5 Canvas. Sin dependencias, sin `package.json`, sin build, sin tests ni linter. El `README.md` (en español) documenta mecánicas, controles y constantes ajustables.

## Ejecutar

```bash
python3 -m http.server 8000   # luego abrir http://localhost:8000
# o directamente: open index.html
```

No hay suite de tests: verificar cambios jugando en el navegador.

## Arquitectura

Tres archivos: `index.html` (DOM + dos `<canvas>`: `#board` y `#next-canvas`), `style.css` y `game.js` (toda la lógica, cargado al final del `<body>`, `'use strict'`, sin módulos).

Puntos de `game.js` que no son obvios a simple vista:

- **Estado global mutable**: `board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, etc. se declaran con un único `let` y se reinicializan en `init()`, que también es el handler del botón de reinicio.
- **Valor de celda = tipo de pieza = índice de color**: las matrices de `PIECES[type]` contienen el propio `type` (1–7) en sus celdas ocupadas, y `merge()` copia esos valores tal cual al `board`. `COLORS[i]` y `PIECES[i]` deben mantenerse alineados por índice (índice 0 = vacío/`null`).
- **Una pieza** es `{ type, shape, x, y }`; `shape` es una matriz cuadrada que se rota con `rotateCW` (transposición + reverso). `tryRotate` aplica wall kicks probando desplazamientos `[0, -1, 1, -2, 2]`.
- **`collide(shape, ox, oy)`** es la única comprobación de colisión; la usan movimiento, rotación, caída, ghost (`ghostY`) y detección de game over en `spawn()`.
- **Ciclo de fijación**: `lockPiece()` → `merge()` → `clearLines()` (actualiza líneas, puntuación, nivel y `dropInterval`) → `spawn()` (si la nueva pieza colisiona al aparecer, `endGame()`).
- **Game loop**: `loop(ts)` con `requestAnimationFrame`, acumula `dropAccum` y baja la pieza al superar `dropInterval`. Pausa/game over cancelan el frame vía `animId`; al reanudar se resetea `lastTime` para evitar un salto de `dt`.
- **Overlay** compartido (`#overlay`) para PAUSA y GAME OVER; se muestra/oculta con la clase `hidden`.

## Restricciones

- Si se cambian `COLS`, `ROWS` o `BLOCK`, ajustar `width`/`height` de `<canvas id="board">` en `index.html` (`COLS × BLOCK` por `ROWS × BLOCK`). El preview usa un tamaño fijo de 4×4 celdas de 30 px (`#next-canvas` de 120×120).
- Mantener el proyecto sin dependencias ni paso de build.
