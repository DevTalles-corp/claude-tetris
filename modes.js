'use strict';

// Modos de juego. Cada modo puede definir:
// setup(), onTick(dt), isWin(), isLose(), rotateDir(level), hud(), invisible
const SPRINT_LINES = 40;
const SPRINT_TIME = 120000;
const GARBAGE_EVERY = 10000;

let garbageTimer = GARBAGE_EVERY;

function fmtTime(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function pushGarbageRow() {
  if (board[0].some(v => v !== 0)) { endGame(false); return; }
  board.shift();
  const hole = Math.floor(Math.random() * COLS);
  board.push(Array.from({ length: COLS }, (_, c) => (c === hole ? 0 : GARBAGE)));
  // Si la fila que sube choca con la pieza activa, se sube la pieza.
  let guard = 3;
  while (guard-- > 0 && collide(current.shape, current.x, current.y)) current.y--;
  if (collide(current.shape, current.x, current.y)) endGame(false);
}

const MODES = {
  classic: {
    name: 'Clásico',
    desc: 'Sin límites: consigue la mayor puntuación.',
  },
  sprint: {
    name: 'Sprint 40',
    desc: `Limpia ${SPRINT_LINES} líneas en ${SPRINT_TIME / 60000} minutos.`,
    isWin: () => lines >= SPRINT_LINES,
    isLose: () => elapsed >= SPRINT_TIME,
    hud: () => `${fmtTime(SPRINT_TIME - elapsed)} · ${Math.min(lines, SPRINT_LINES)}/${SPRINT_LINES}`,
  },
  garbage: {
    name: 'Basura',
    desc: 'Cada 10 s sube una fila con un hueco desde abajo.',
    setup() { garbageTimer = GARBAGE_EVERY; },
    onTick(dt) {
      garbageTimer -= dt;
      if (garbageTimer <= 0) {
        garbageTimer += GARBAGE_EVERY;
        pushGarbageRow();
      }
    },
    hud: () => `Basura en ${Math.ceil(garbageTimer / 1000)}s`,
  },
  fixed: {
    name: 'Bloques fijos',
    desc: 'Tablero con bloques indestructibles pre-colocados.',
    setup() {
      for (let r = 14; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
          if ((c * 7 + r * 3) % 5 === 0) board[r][c] = FIXED;
    },
  },
  invisible: {
    name: 'Invisible',
    desc: 'Los bloques asentados desaparecen tras 1 s.',
    invisible: true,
    hud: () => 'Memoriza el tablero',
  },
  reverse: {
    name: 'Rotación inversa',
    desc: 'A partir del nivel 5 la rotación se invierte.',
    rotateDir: lvl => (lvl >= 5 ? -1 : 1),
    hud: () => (level >= 5 ? 'Rotación INVERSA' : 'Inversa desde nivel 5'),
  },
};

const MODE_IDS = Object.keys(MODES);

function bestKey(id) { return `tetris-best-${id}`; }

function loadBest(id) {
  try { return JSON.parse(localStorage.getItem(bestKey(id))) || {}; } catch (e) { return {}; }
}

function saveBest(id, won) {
  const best = loadBest(id);
  let newRecord = false;
  if (score > (best.score || 0)) { best.score = score; newRecord = true; }
  if (id === 'sprint' && won && (!best.time || elapsed < best.time)) { best.time = elapsed; newRecord = true; }
  try { localStorage.setItem(bestKey(id), JSON.stringify(best)); } catch (e) { /* sin almacenamiento */ }
  return { best, newRecord };
}
