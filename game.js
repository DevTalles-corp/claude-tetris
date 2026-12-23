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
  '#90caf9', // J - azul pálido
  '#ffb74d', // L - orange
  '#9e9e9e', // Tuerca - gris metálico
  '#aed581', // + - lima
  '#4db6ac', // U - verde azulado
  '#7986cb', // Y - índigo
  '#f48fb1', // Single - rosa
  '#cfd8dc', // Comodín - plata
  '#ff8a65', // Bomba
  '#5e35b1', // Rayo
  '#ec407a', // Tinte
  '#8d6e63', // Gravedad
  '#29b6f6', // Congelar
];

const STANDARD_TYPES = [1, 2, 3, 4, 5, 6, 7, 8];
const PENTOMINO_TYPES = [9, 10, 11];
const PENTOMINO_CHANCE = 0.1; // probabilidad de que la siguiente pieza sea un pentominó
const SINGLE = 12;            // 1×1: solo como recompensa tras un Tetris
const TETRIS_LINES = 4;

// Índices sin entrada en PIECES: randomPiece() nunca los genera
const WILD = 13;
const POWERUPS = {
  14: { id: 'bomb', name: 'Bomba', icon: '💣' },
  15: { id: 'bolt', name: 'Rayo', icon: '⚡' },
  16: { id: 'dye', name: 'Tinte', icon: '🎨' },
  17: { id: 'gravity', name: 'Gravedad', icon: '⬇️' },
  18: { id: 'freeze', name: 'Congelar', icon: '❄️' },
};
const POWERUP_EVERY = 5;   // líneas entre piezas especiales
const FREEZE_MS = 5000;
const FLASH_MS = 250;
const CELL_SCORE = 10;     // por bloque destruido con Bomba o Rayo

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
  [[8,8,8],[8,0,8],[8,8,8]],                  // Tuerca (agujero en el centro)
  [[0,9,0],[9,9,9],[0,9,0]],                  // +
  [[10,0,10],[10,10,10],[0,0,0]],             // U
  [[0,0,0,0],[11,11,11,11],[0,11,0,0],[0,0,0,0]], // Y
  [[12]],                                      // Single
];

const LINE_SCORES = [0, 100, 300, 500, 800];
const EXTRA_LINE_SCORE = 200; // por cada línea a partir de la quinta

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

let gridColor = '#22222e';

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let powerupPending, singlePending, freezeLeft, effects;

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function createPiece(type) {
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function randomPiece() {
  const pool = Math.random() < PENTOMINO_CHANCE ? PENTOMINO_TYPES : STANDARD_TYPES;
  return createPiece(pool[Math.floor(Math.random() * pool.length)]);
}

function randomPowerup() {
  const types = Object.keys(POWERUPS);
  const type = Number(types[Math.floor(Math.random() * types.length)]);
  return { type, shape: [[type]], x: Math.floor(COLS / 2), y: 0 };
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

// Cada comodín de una fila compensa un hueco
function isRowComplete(row) {
  let holes = 0, wilds = 0;
  for (const v of row) {
    if (!v) holes++;
    else if (v === WILD) wilds++;
  }
  return holes < row.length && holes <= wilds;
}

function removeRow(r) {
  board.splice(r, 1);
  board.unshift(new Array(COLS).fill(0));
}

function lineScore(cleared) {
  const max = LINE_SCORES.length - 1;
  if (cleared <= max) return LINE_SCORES[cleared];
  return LINE_SCORES[max] + (cleared - max) * EXTRA_LINE_SCORE;
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (isRowComplete(board[r])) {
      removeRow(r);
      cleared++;
      r++;
    }
  }
  if (cleared) {
    const before = lines;
    lines += cleared;
    score += lineScore(cleared) * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    if (Math.floor(lines / POWERUP_EVERY) > Math.floor(before / POWERUP_EVERY)) {
      powerupPending = true;
    }
    if (cleared >= TETRIS_LINES) singlePending = true;
    updateHUD();
  }
}

// ---- Power-ups ----

function flash(cells) {
  effects.push({ cells, left: FLASH_MS });
}

function destroyCells(cells) {
  let destroyed = 0;
  for (const [x, y] of cells) {
    if (board[y][x]) destroyed++;
    board[y][x] = 0;
  }
  score += destroyed * CELL_SCORE * level;
  flash(cells);
}

function useBomb(x, y) {
  const cells = [];
  for (let r = Math.max(0, y - 1); r <= Math.min(ROWS - 1, y + 1); r++)
    for (let c = Math.max(0, x - 1); c <= Math.min(COLS - 1, x + 1); c++)
      cells.push([c, r]);
  destroyCells(cells);
}

function useBolt(x, y) {
  const cells = [];
  for (let r = 0; r < ROWS; r++) cells.push([x, r]);
  for (let c = 0; c < COLS; c++) if (c !== x) cells.push([c, y]);
  destroyCells(cells);
  removeRow(y); // lo de arriba baja como con una línea, pero no cuenta como tal
}

function mostCommonColor() {
  const counts = new Array(WILD).fill(0);
  for (const row of board)
    for (const v of row)
      if (v && v !== WILD) counts[v]++;
  const best = Math.max(...counts);
  return best ? counts.indexOf(best) : 0;
}

function useDye(x, y) {
  let target = y + 1 < ROWS ? board[y + 1][x] : 0;
  if (!target || target === WILD) target = mostCommonColor();
  if (!target) return;
  const cells = [];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      if (board[r][c] === target) {
        board[r][c] = WILD;
        cells.push([c, r]);
      }
  flash(cells);
}

function useGravity() {
  const cells = [];
  for (let c = 0; c < COLS; c++) {
    let write = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      const v = board[r][c];
      if (!v) continue;
      if (write !== r) {
        board[write][c] = v;
        board[r][c] = 0;
        cells.push([c, write]);
      }
      write--;
    }
  }
  flash(cells);
}

function applyPowerup() {
  const { x, y } = current;
  switch (POWERUPS[current.type].id) {
    case 'bomb': useBomb(x, y); break;
    case 'bolt': useBolt(x, y); break;
    case 'dye': useDye(x, y); break;
    case 'gravity': useGravity(); break;
    case 'freeze': freezeLeft = FREEZE_MS; break;
  }
  updateHUD();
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
  // La pieza especial se consume: nunca se fija en el tablero
  if (POWERUPS[current.type]) applyPowerup();
  else merge();
  clearLines();
  spawn();
}

function spawn() {
  current = next;
  // La recompensa del Tetris va primero; un power-up pendiente espera su turno
  if (singlePending) {
    next = createPiece(SINGLE);
    singlePending = false;
  } else if (powerupPending) {
    next = randomPowerup();
    powerupPending = false;
  } else {
    next = randomPiece();
  }
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
  updateHUD();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
  updatePowerupHUD();
}

function updatePowerupHUD() {
  const special = POWERUPS[current?.type] || POWERUPS[next?.type];
  let text;
  if (freezeLeft > 0) {
    text = `❄️ ${Math.ceil(freezeLeft / 1000)} s`;
  } else if (special) {
    text = `${special.icon} ${special.name}`;
  } else {
    const left = POWERUP_EVERY - (lines % POWERUP_EVERY);
    text = `en ${left} ${left === 1 ? 'línea' : 'líneas'}`;
  }
  if (powerupEl.textContent !== text) powerupEl.textContent = text;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const color = COLORS[colorIndex];
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  // highlight
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  const icon = colorIndex === WILD ? '★' : POWERUPS[colorIndex]?.icon;
  if (icon) {
    context.font = `${Math.floor(size * 0.6)}px system-ui, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#37474f';
    context.fillText(icon, x * size + size / 2, y * size + size / 2 + 1);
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
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);

  drawEffects();
}

function drawEffects() {
  for (const effect of effects) {
    ctx.globalAlpha = Math.max(0, effect.left / FLASH_MS) * 0.7;
    ctx.fillStyle = '#ffca28';
    for (const [x, y] of effect.cells) ctx.fillRect(x * BLOCK, y * BLOCK, BLOCK, BLOCK);
  }
  ctx.globalAlpha = 1;
  if (freezeLeft > 0) {
    ctx.fillStyle = 'rgba(41,182,246,0.12)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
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
    overlay.classList.add('hidden');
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
  const dt = ts - lastTime;
  lastTime = ts;
  for (const effect of effects) effect.left -= dt;
  effects = effects.filter(effect => effect.left > 0);
  if (freezeLeft > 0) {
    freezeLeft = Math.max(0, freezeLeft - dt);
    dropAccum = 0;
    updatePowerupHUD();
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
  // endGame() no puede cancelar el frame en curso: hay que salir sin pedir otro
  if (gameOver) return;
  draw();
  animId = requestAnimationFrame(loop);
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('theme', theme); } catch (e) { /* almacenamiento no disponible */ }
  gridColor = getComputedStyle(document.documentElement).getPropertyValue('--grid').trim() || gridColor;
  const light = theme === 'light';
  themeToggle.textContent = light ? 'Modo oscuro' : 'Modo claro';
  themeToggle.setAttribute('aria-pressed', String(light));
  // Con el juego en pausa o terminado el bucle no repinta
  if (current && next) { draw(); drawNext(); }
}

function loadTheme() {
  let saved = null;
  try { saved = localStorage.getItem('theme'); } catch (e) { /* ignorar */ }
  applyTheme(saved === 'light' ? 'light' : 'dark');
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropAccum = 0;
  powerupPending = false;
  singlePending = false;
  freezeLeft = 0;
  effects = [];
  current = null;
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
  applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  themeToggle.blur(); // evita que Space/P actúen sobre el botón enfocado
});

loadTheme();

init();
