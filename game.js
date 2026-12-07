'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#90caf9', // J - pale blue
  '#ffb74d', // L - orange
  '#f06292', // + (pentominó) - rosa
  '#a1887f', // U (pentominó) - marrón
  '#7986cb', // Y (pentominó) - índigo
  '#d4e157', // single 1×1 (recompensa) - lima
  '#78909c', // 3×3 hueca (reto) - gris azulado
  '#ef5350', // power-up Bomba
  '#fdd835', // power-up Rayo
  '#ab47bc', // power-up Tinte
  '#26a69a', // power-up Gravedad
  '#4fc3f7', // power-up Congelar
  '#ffffff', // comodín (se dibuja con degradado arcoíris)
];

// Power-ups: piezas 1×1 que, al aterrizar, aplican su efecto en lugar de quedarse en el tablero
const BOMB_TYPE = 13;
const RAY_TYPE = 14;
const DYE_TYPE = 15;
const GRAVITY_TYPE = 16;
const FREEZE_TYPE = 17;
const WILD_TYPE = 18; // celda comodín creada por el Tinte (solo existe en el tablero)
const POWERUP_TYPES = [BOMB_TYPE, RAY_TYPE, DYE_TYPE, GRAVITY_TYPE, FREEZE_TYPE];
const POWERUP_INFO = {
  [BOMB_TYPE]:    { name: 'Bomba',    icon: '💣' },
  [RAY_TYPE]:     { name: 'Rayo',     icon: '⚡' },
  [DYE_TYPE]:     { name: 'Tinte',    icon: '🎨' },
  [GRAVITY_TYPE]: { name: 'Gravedad', icon: '⬇' },
  [FREEZE_TYPE]:  { name: 'Congelar', icon: '❄' },
};
const POWERUP_EVERY = 5;      // aparece un power-up cada 5 líneas eliminadas
const FREEZE_MS = 5000;       // duración del Congelar
const POWERUP_BLOCK_SCORE = 10; // puntos (× nivel) por bloque destruido con Bomba o Rayo

// Tipos de pieza (índice en COLORS y PIECES)
const STANDARD_TYPES = 7;          // 1–7: I, O, T, S, Z, J, L
const PENTOMINO_TYPES = [8, 9, 10]; // +, U, Y
const SINGLE_TYPE = 11;
const HOLLOW_TYPE = 12;

// Probabilidades de que salga una pieza especial en lugar de una estándar
const PENTOMINO_CHANCE = 0.08;
const HOLLOW_CHANCE = 0.03;

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
  [[0,8,0],[8,8,8],[0,8,0]],                  // + (pentominó)
  [[9,0,9],[9,9,9],[0,0,0]],                  // U (pentominó)
  [[0,10,0,0],[10,10,10,10],[0,0,0,0],[0,0,0,0]], // Y (pentominó)
  [[11]],                                     // single 1×1
  [[12,12,12],[12,0,12],[12,12,12]],          // 3×3 hueca
  [[13]], [[14]], [[15]], [[16]], [[17]],     // power-ups (1×1)
];

const LINE_SCORES = [0, 100, 300, 500, 800];

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const themeToggle = document.getElementById('theme-toggle');
const powerupEl = document.getElementById('powerup');

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let singleReward; // true tras un Tetris: la siguiente pieza generada será un single 1×1
let powerupPending;  // true cuando se alcanzó el umbral de líneas y falta generar el power-up
let nextPowerupAt;   // total de líneas con el que se gana el siguiente power-up
let freezeMs;        // tiempo restante de Congelar (la gravedad no actúa mientras sea > 0)
let powerupMsg, powerupMsgMs; // aviso temporal en el panel tras activar un power-up

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

let gridColor, shineColor;

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  gridColor = cssVar('--grid');
  shineColor = cssVar('--block-shine');
  const isLight = theme === 'light';
  themeToggle.textContent = isLight ? 'Modo oscuro' : 'Modo claro';
  themeToggle.setAttribute('aria-pressed', String(isLight));
}

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomType() {
  const roll = Math.random();
  if (roll < HOLLOW_CHANCE) return HOLLOW_TYPE;
  if (roll < HOLLOW_CHANCE + PENTOMINO_CHANCE)
    return PENTOMINO_TYPES[Math.floor(Math.random() * PENTOMINO_TYPES.length)];
  return Math.floor(Math.random() * STANDARD_TYPES) + 1;
}

function randomPiece() {
  return makePiece(randomType());
}

function makePiece(type) {
  const shape = PIECES[type].map(row => [...row]);
  const piece = { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
  if (type === RAY_TYPE) piece.dir = 'row'; // el Rayo limpia su fila ('row') o su columna ('col')
  return piece;
}

function randomPowerup() {
  return makePiece(POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)]);
}

function isPowerup(type) {
  return POWERUP_TYPES.includes(type);
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  if (current.type === RAY_TYPE) {
    // Rotar el Rayo alterna entre limpiar fila o columna
    current.dir = current.dir === 'row' ? 'col' : 'row';
    return;
  }
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

// Una fila se completa si sus huecos se pueden cubrir con sus comodines:
// cada comodín cuenta como un bloque que rellena un hueco de su misma fila.
function rowComplete(row) {
  let empty = 0, wild = 0;
  for (const v of row) {
    if (!v) empty++;
    else if (v === WILD_TYPE) wild++;
  }
  return empty <= wild;
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (rowComplete(board[r])) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    if (cleared >= 4) singleReward = true;
    while (lines >= nextPowerupAt) {
      powerupPending = true;
      nextPowerupAt += POWERUP_EVERY;
    }
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    updateHUD();
  }
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  if (isPowerup(current.type)) applyPowerup();
  else merge();
  clearLines();
  spawn();
}

// Celdas que afecta un power-up si aterriza en (x, y); sirve para aplicarlo y para la vista previa.
function powerupArea(piece, x, y) {
  const cells = [];
  if (piece.type === BOMB_TYPE) {
    for (let r = y - 1; r <= y + 1; r++)
      for (let c = x - 1; c <= x + 1; c++)
        if (r >= 0 && r < ROWS && c >= 0 && c < COLS) cells.push([r, c]);
  } else if (piece.type === RAY_TYPE) {
    if (piece.dir === 'row') for (let c = 0; c < COLS; c++) cells.push([y, c]);
    else for (let r = 0; r < ROWS; r++) cells.push([r, x]);
  }
  return cells;
}

function applyPowerup() {
  const { type, x, y } = current;
  const info = POWERUP_INFO[type];
  let detail = '';
  let destroyed = 0;

  switch (type) {
    case BOMB_TYPE:
      for (const [r, c] of powerupArea(current, x, y))
        if (board[r][c]) { board[r][c] = 0; destroyed++; }
      break;

    case RAY_TYPE:
      if (current.dir === 'row') {
        // La fila desaparece y lo de arriba baja, como al completar una línea
        destroyed = board[y].filter(v => v).length;
        board.splice(y, 1);
        board.unshift(new Array(COLS).fill(0));
      } else {
        for (let r = 0; r < ROWS; r++)
          if (board[r][x]) { board[r][x] = 0; destroyed++; }
      }
      break;

    case DYE_TYPE: {
      // Toma el color del bloque sobre el que cae; si cae al suelo, el color más abundante
      let target = y + 1 < ROWS ? board[y + 1][x] : 0;
      if (!target || target === WILD_TYPE) target = mostCommonColor();
      let converted = 0;
      if (target) {
        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++)
            if (board[r][c] === target) { board[r][c] = WILD_TYPE; converted++; }
      }
      detail = ` (${converted})`;
      break;
    }

    case GRAVITY_TYPE:
      compactBoard();
      break;

    case FREEZE_TYPE:
      freezeMs = FREEZE_MS;
      dropAccum = 0;
      break;
  }

  if (destroyed) {
    score += destroyed * POWERUP_BLOCK_SCORE * level;
    detail = ` (${destroyed})`;
  }
  powerupMsg = `${info.icon} ${info.name}${detail}`;
  powerupMsgMs = 2000;
  updateHUD();
}

function mostCommonColor() {
  const counts = {};
  let best = 0, bestCount = 0;
  for (const row of board)
    for (const v of row) {
      if (!v || v === WILD_TYPE) continue;
      counts[v] = (counts[v] || 0) + 1;
      if (counts[v] > bestCount) { bestCount = counts[v]; best = v; }
    }
  return best;
}

// Hace caer cada bloque hasta abajo de su columna, eliminando los huecos
function compactBoard() {
  for (let c = 0; c < COLS; c++) {
    const blocks = [];
    for (let r = ROWS - 1; r >= 0; r--) if (board[r][c]) blocks.push(board[r][c]);
    for (let r = ROWS - 1, i = 0; r >= 0; r--, i++) board[r][c] = blocks[i] || 0;
  }
}

function spawn() {
  current = next;
  if (singleReward) {
    // Recompensa por Tetris: aparece en la vista previa sin quitar la pieza ya anunciada.
    next = makePiece(SINGLE_TYPE);
    singleReward = false;
  } else if (powerupPending) {
    // Si coincide con la recompensa del single, el power-up sale justo después.
    next = randomPowerup();
    powerupPending = false;
  } else {
    next = randomPiece();
  }
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function powerupStatus() {
  if (freezeMs > 0) return `❄ ${(freezeMs / 1000).toFixed(1)}s`;
  if (powerupMsgMs > 0) return powerupMsg;
  if (powerupPending || isPowerup(next.type)) return '¡En camino!';
  const left = nextPowerupAt - lines;
  return `En ${left} línea${left === 1 ? '' : 's'}`;
}

function updatePowerupHUD() {
  const text = powerupStatus();
  if (powerupEl.textContent !== text) powerupEl.textContent = text;
}

function drawBlock(context, x, y, colorIndex, size, alpha, dir) {
  if (!colorIndex) return;
  const px = x * size + 1, py = y * size + 1, s = size - 2;
  context.globalAlpha = alpha ?? 1;
  if (colorIndex === WILD_TYPE) {
    const g = context.createLinearGradient(px, py, px + s, py + s);
    ['#ef5350', '#fdd835', '#66bb6a', '#42a5f5', '#ab47bc'].forEach((col, i, arr) =>
      g.addColorStop(i / (arr.length - 1), col));
    context.fillStyle = g;
  } else {
    context.fillStyle = COLORS[colorIndex];
  }
  context.fillRect(px, py, s, s);
  // highlight
  context.fillStyle = shineColor;
  context.fillRect(px, py, s, 4);

  // Power-ups y comodines llevan un icono encima
  const info = POWERUP_INFO[colorIndex];
  if (info || colorIndex === WILD_TYPE) {
    const cx = px + s / 2, cy = py + s / 2;
    if (colorIndex === RAY_TYPE) {
      // Barra que indica si el Rayo limpiará fila (horizontal) o columna (vertical)
      context.fillStyle = 'rgba(0, 0, 0, 0.35)';
      if (dir === 'col') context.fillRect(cx - 2, py, 4, s);
      else context.fillRect(px, cy - 2, s, 4);
    }
    context.fillStyle = '#1a1a25';
    context.font = `${Math.floor(size * 0.6)}px sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(info ? info.icon : '★', cx, cy + 1);
  }
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();

  // Zona que destruirá la Bomba o el Rayo si cae donde indica la sombra
  const area = powerupArea(current, current.x, gy);
  if (area.length) {
    ctx.fillStyle = COLORS[current.type];
    ctx.globalAlpha = 0.15;
    for (const [r, c] of area) ctx.fillRect(c * BLOCK, r * BLOCK, BLOCK, BLOCK);
    ctx.globalAlpha = 1;
  }

  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2, current.dir);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK, 1, current.dir);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB, 1, next.dir);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    overlayTitle.textContent = 'PAUSA';
    overlayScore.textContent = '';
    overlay.classList.remove('hidden');
  }
}

function loop(ts) {
  if (gameOver || paused) return;
  const dt = ts - lastTime;
  lastTime = ts;
  if (powerupMsgMs > 0) powerupMsgMs -= dt;
  if (freezeMs > 0) {
    // Congelar: la pieza no cae sola, pero el jugador puede moverla y soltarla
    freezeMs = Math.max(0, freezeMs - dt);
  } else {
    dropAccum += dt;
  }
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  draw();
  updatePowerupHUD();
  // lockPiece() puede haber terminado la partida (spawn → endGame); no pedir otro frame.
  if (gameOver) return;
  animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  paused = false;
  gameOver = false;
  singleReward = false;
  powerupPending = false;
  nextPowerupAt = POWERUP_EVERY;
  freezeMs = 0;
  powerupMsg = '';
  powerupMsgMs = 0;
  dropInterval = 1000;
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP') { togglePause(); return; }
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);

themeToggle.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  applyTheme(theme);
  try { localStorage.setItem('theme', theme); } catch (e) { /* ignorar */ }
  themeToggle.blur(); // evita que Space reactive el botón
  draw();
  drawNext();
});

let savedTheme = 'dark';
try { if (localStorage.getItem('theme') === 'light') savedTheme = 'light'; } catch (e) { /* ignorar */ }
applyTheme(savedTheme);

init();
