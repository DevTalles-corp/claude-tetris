# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Tetris en JavaScript vanilla + Canvas 2D. Tres archivos (`index.html`, `style.css`, `game.js`), sin dependencias, sin `package.json`, sin build, sin linter y sin tests. Los textos de UI, comentarios y README están en español: mantén ese idioma.

## Ejecutar

No hay nada que compilar. Abrir `index.html` en el navegador o servirlo en local:

```powershell
start index.html
# o, recomendado:
python -m http.server 8000   # luego http://localhost:8000
```

No hay suite de tests: la verificación es manual, jugando en el navegador.

## Arquitectura (`game.js`)

- **Estado global mutable** en variables de módulo (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, `animId`…). `init()` las reinicia todas y es también el handler del botón "Reiniciar"; cualquier estado nuevo debe inicializarse ahí.
- **Índice de pieza = valor de celda = índice de color.** En `PIECES[type]` las celdas no vacías contienen el propio `type` (1–7), y ese mismo número se guarda en `board` al fijar la pieza y se usa para indexar `COLORS`. Al añadir o cambiar piezas hay que mantener alineados `PIECES`, `COLORS` y el `* 7` de `randomPiece()`.
- **Ciclo de vida de una pieza**: `spawn()` (mueve `next` → `current`; si colisiona al aparecer → `endGame()`) → caída en `loop()` / `softDrop()` / `hardDrop()` → `lockPiece()` = `merge()` + `clearLines()` + `spawn()`.
- **Colisiones**: todo movimiento/rotación pasa por `collide(shape, x, y)`; permite `y < 0` (por encima del tablero). La rotación (`tryRotate`) usa `rotateCW` + kicks horizontales `[0, -1, 1, -2, 2]`, no SRS.
- **Bucle**: `requestAnimationFrame` con acumulador de tiempo contra `dropInterval`. Pausa y game over cancelan el frame con `cancelAnimationFrame(animId)`; al reanudar se llama a `loop()` directamente.
- **Puntuación/nivel**: se recalculan en `clearLines()` (`LINE_SCORES[n] * level`, nivel cada 10 líneas, `dropInterval = max(100, 1000 − (level−1)·90)`). Soft drop suma 1/fila, hard drop 2/celda. `updateHUD()` refresca el DOM.
- **Overlay compartido**: el mismo `#overlay` se usa para PAUSA y GAME OVER (cambiando `#overlay-title`/`#overlay-score`).

## Acoplamientos entre archivos

- El tamaño del `<canvas id="board">` en `index.html` (300×600) debe coincidir con `COLS × BLOCK` y `ROWS × BLOCK` de `game.js`.
- `#next-canvas` (120×120) asume una rejilla de 4×4 con celdas de 30 px (`NB` en `drawNext()`).
- `game.js` obtiene los elementos por id (`board`, `next-canvas`, `score`, `lines`, `level`, `overlay`, `overlay-title`, `overlay-score`, `restart-btn`); renombrar ids en el HTML rompe el juego.
- La lista de controles aparece en `index.html` (panel lateral), en el `keydown` de `game.js` y en la tabla del `README.md`: si cambias controles, actualiza los tres.
