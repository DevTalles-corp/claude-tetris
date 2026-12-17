# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Juego de bloques que caen en JavaScript vanilla + Canvas 2D. Sin dependencias, sin `package.json`, sin build, sin tests, sin linter. Textos de UI y README en español.

## Ejecutar

```bash
start index.html                # abrir directo (Windows)
python -m http.server 8000      # o servidor estático → http://localhost:8000
```

Verificación = jugar en navegador.

## Arquitectura

- `index.html`: DOM fijo (canvas `#board` 300×600, `#next-canvas` 120×120, HUD `#score/#lines/#level`, `#overlay` reutilizado para PAUSA y GAME OVER). `game.js` obtiene todos los elementos por id al cargar; renombrar ids rompe el JS.
- `game.js`: toda la lógica, estado en variables globales de módulo (`board`, `current`, `next`, `score`, `level`, `paused`, `gameOver`, `dropInterval`, `animId`…). `init()` resetea todo y también es el handler del botón reiniciar.
  - Tablero: matriz `ROWS×COLS`; celda = `0` o índice de color 1–7. Las matrices de `PIECES` usan ese mismo índice como valor, así que el valor de celda = tipo de pieza = índice en `COLORS`.
  - Ciclo: `loop` (rAF) acumula `dropAccum` hasta `dropInterval` → baja pieza o `lockPiece()` (`merge` → `clearLines` → `spawn`). `spawn` con colisión inmediata → `endGame()`.
  - Rotación: `rotateCW` (transpuesta + reverso) con kicks horizontales `[0,-1,1,-2,2]` en `tryRotate`.
  - Puntuación: `LINE_SCORES[n] * level`; soft drop +1/fila, hard drop +2/celda. Nivel = `floor(lines/10)+1`; `dropInterval = max(100, 1000-(level-1)*90)`.
- `style.css`: tema oscuro; overlay se oculta con clase `.hidden`.

## Invariantes / gotchas

- Cambiar `COLS`, `ROWS` o `BLOCK` exige ajustar `width/height` de `#board` en `index.html` (`COLS*BLOCK` × `ROWS*BLOCK`).
- Vista previa asume grilla 4×4 de 30px (`NB` en `drawNext`).
- Pausa/game over cancelan rAF vía `animId`; `loop` no revisa `paused`/`gameOver`. Ojo: `endGame()` llamado desde dentro de `loop` no detiene el ciclo (se re-agenda después), y al reanudar la pausa el overlay no se vuelve a ocultar.
