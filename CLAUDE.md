# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Tetris en JavaScript vanilla + HTML5 Canvas. Sin dependencias, sin `package.json`, sin build, sin linter ni tests. La documentación y los textos de la interfaz están en español; mantener ese idioma en README, comentarios y mensajes al usuario.

## Ejecutar

Abrir `index.html` en el navegador, o servirlo estáticamente (recomendado):

```bash
python -m http.server 8000   # luego http://localhost:8000
```

No hay suite de tests: los cambios se verifican jugando en el navegador (mover, rotar junto a la pared, soft/hard drop, limpiar líneas, pausa con `P`, game over y reinicio).

## Arquitectura

Tres archivos: `index.html` (DOM y dos canvas), `style.css` (tema oscuro, overlay) y `game.js` (toda la lógica, un único script en modo `'use strict'` sin módulos).

Puntos de `game.js` que conviene conocer antes de tocarlo:

- **Estado global mutable**: `board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, `animId`… se declaran juntos con `let` y `init()` los reinicia todos. Cualquier estado nuevo debe inicializarse en `init()`, que también es el handler del botón de reinicio.
- **Un mismo índice (1–7) identifica el tipo de pieza, su color y el valor de sus celdas**: `PIECES[n]` contiene el valor `n` en sus celdas, `COLORS[n]` es su color y `board` guarda ese valor al fijar la pieza. El índice 0 es `null` en ambos arrays y significa "vacío". Al añadir o reordenar piezas hay que mantener alineados `PIECES` y `COLORS`, y actualizar el `* 7` de `randomPiece()`.
- **Rotación**: `rotateCW` (transponer + invertir) sobre matrices cuadradas; `tryRotate` prueba los desplazamientos `[0, -1, 1, -2, 2]`. No es SRS.
- **Bucle de juego**: `loop()` con `requestAnimationFrame` acumula `dropAccum` y hace caer la pieza cuando supera `dropInterval`. La pausa y el game over detienen el bucle con `cancelAnimationFrame(animId)`; `togglePause` lo reanuda llamando a `loop()` directamente.
- **Ciclo de una pieza**: `lockPiece()` → `merge()` → `clearLines()` (también recalcula `level` y `dropInterval`) → `spawn()`. Si la pieza nueva colisiona al aparecer, `spawn()` llama a `endGame()`.
- **Dimensiones acopladas**: el `<canvas id="board">` de `index.html` debe medir `COLS × BLOCK` por `ROWS × BLOCK` (300×600). `#next-canvas` (120×120) supone una vista previa de 4×4 celdas de 30 px, fijada en `drawNext()`.
- **Dos copias de los controles**: la lista de controles de `index.html` y la tabla del README deben coincidir con el `switch` del listener `keydown`.
