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
  '#7986cb', // J - indigo
  '#ffb74d', // L - orange
  '#eceff1', // 8 - comodín (WILDCARD, ver powerups.js)
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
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
const toastEl = document.getElementById('powerup-toast');
const freezeIndicatorEl = document.getElementById('freeze-indicator');
const freezeBarEl = document.getElementById('freeze-bar');
const freezeTimeEl = document.getElementById('freeze-time');

const DEBUG = new URLSearchParams(location.search).has('debug');

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
// estado de power-ups
let linesSinceRoll, piecesSincePowerUp, pendingPowerUp, freezeRemaining, activeEffects, toastTimer;

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * 7) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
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

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    rollPowerUp(cleared);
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
  const powerUpId = current.powerUp;
  const origin = powerUpId ? pieceCenterCell(current) : null;
  merge();
  if (powerUpId) activatePowerUp(powerUpId, origin);
  clearLines();
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  piecesSincePowerUp++;
  attachPendingPowerUp();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

/* ===================== Power-ups ===================== */

// Cada POWERUP_CONFIG.linesPerRoll líneas se tira el dado una vez.
function rollPowerUp(clearedLines) {
  linesSinceRoll += clearedLines;
  while (linesSinceRoll >= POWERUP_CONFIG.linesPerRoll) {
    linesSinceRoll -= POWERUP_CONFIG.linesPerRoll;
    if (pendingPowerUp || specialPiecesInPlay() >= POWERUP_CONFIG.maxPending) continue;
    if (piecesSincePowerUp < POWERUP_CONFIG.cooldownPieces) continue;
    if (Math.random() < POWERUP_CONFIG.spawnChance) {
      pendingPowerUp = pickWeightedPowerUp();
    }
  }
}

function specialPiecesInPlay() {
  return (current && current.powerUp ? 1 : 0) + (next && next.powerUp ? 1 : 0);
}

// El power-up pendiente se adhiere a la pieza NEXT para que el jugador lo vea venir.
function attachPendingPowerUp() {
  if (!pendingPowerUp || next.powerUp) return;
  next.powerUp = pendingPowerUp;
  pendingPowerUp = null;
}

// Bloque ocupado de la pieza más cercano a su centroide (coordenadas de tablero).
function shapeCenterCell(shape) {
  const cells = [];
  shape.forEach((row, r) => row.forEach((v, c) => { if (v) cells.push({ r, c }); }));
  const cr = cells.reduce((s, p) => s + p.r, 0) / cells.length;
  const cc = cells.reduce((s, p) => s + p.c, 0) / cells.length;
  let best = cells[0], bestDist = Infinity;
  for (const p of cells) {
    const d = (p.r - cr) ** 2 + (p.c - cc) ** 2;
    if (d < bestDist) { best = p; bestDist = d; }
  }
  return best;
}

function pieceCenterCell(piece) {
  const cell = shapeCenterCell(piece.shape);
  return { r: piece.y + cell.r, c: piece.x + cell.c };
}

function startFreeze(ms) {
  freezeRemaining = ms; // reinicia, no acumula
  updateFreezeIndicator();
}

function activatePowerUp(id, origin) {
  const def = getPowerUp(id);
  if (!def) return;
  const data = def.apply({
    board, origin, rows: ROWS, cols: COLS, rng: Math.random, startFreeze,
  });
  score += def.bonus * level;
  piecesSincePowerUp = 0;
  if (def.render) {
    activeEffects.push({
      def, data, elapsed: 0,
      hidden: def.hiddenCells ? new Set(def.hiddenCells(data)) : null,
    });
  }
  showToast(def);
  updateHUD();
}

function updateEffects(dt) {
  for (const fx of activeEffects) fx.elapsed += dt;
  activeEffects = activeEffects.filter(fx => fx.elapsed < fx.def.duration);
}

function isCellHiddenByEffect(r, c) {
  const key = `${r},${c}`;
  return activeEffects.some(fx => fx.hidden && fx.hidden.has(key));
}

function drawEffects() {
  const helpers = {
    block: BLOCK,
    colorOf: i => COLORS[i] || '#fff',
    drawCell: (c, r, color) => drawBlock(ctx, c, r, color, BLOCK),
  };
  for (const fx of activeEffects) {
    ctx.save();
    fx.def.render(ctx, Math.min(1, fx.elapsed / fx.def.duration), fx.data, helpers);
    ctx.restore();
  }
}

function showToast(def) {
  toastEl.style.setProperty('--pu-color', def.color);
  toastEl.querySelector('.toast-icon').textContent = def.icon;
  toastEl.querySelector('.toast-name').textContent = def.name;
  toastEl.querySelector('.toast-desc').textContent = `${def.description} · +${def.bonus * level}`;
  toastEl.classList.remove('show');
  void toastEl.offsetWidth; // reinicia la animación CSS
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800);
}

function hideToast() {
  clearTimeout(toastTimer);
  toastEl.classList.remove('show');
}

function updateFreezeIndicator() {
  const active = freezeRemaining > 0 && !gameOver;
  freezeIndicatorEl.classList.toggle('hidden', !active);
  canvas.classList.toggle('frozen', active);
  if (!active) return;
  freezeBarEl.style.width = `${(freezeRemaining / POWERUP_CONFIG.freezeDurationMs) * 100}%`;
  freezeTimeEl.textContent = `${(freezeRemaining / 1000).toFixed(1)}s`;
}

// Contorno pulsante del color del power-up + icono en el bloque central.
function drawPowerUpDecor(context, shape, ox, oy, size, powerUpId, alpha) {
  const def = getPowerUp(powerUpId);
  if (!def) return;
  const pulse = 0.55 + 0.45 * Math.sin(performance.now() / 160);
  context.save();
  context.globalAlpha = (alpha ?? 1) * pulse;
  context.strokeStyle = def.color;
  context.lineWidth = 2;
  context.shadowColor = def.color;
  context.shadowBlur = 10;
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      if (shape[r][c])
        context.strokeRect((ox + c) * size + 2, (oy + r) * size + 2, size - 4, size - 4);
  context.restore();
  if (alpha !== undefined && alpha < 1) return; // el fantasma no lleva icono
  const center = shapeCenterCell(shape);
  context.save();
  context.font = `${Math.floor(size * 0.62)}px system-ui, "Segoe UI Emoji", sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(def.icon, (ox + center.c) * size + size / 2, (oy + center.r) * size + size / 2 + 1);
  context.restore();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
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
  if (colorIndex === WILDCARD) drawWildcardDetail(context, x, y, size);
  context.globalAlpha = 1;
}

// Comodín: degradado arcoíris + rombo central, distinto de cualquier pieza.
function drawWildcardDetail(context, x, y, size) {
  const px = x * size, py = y * size;
  const grad = context.createLinearGradient(px, py, px + size, py + size);
  WILDCARD_GRADIENT_STOPS.forEach((col, i) => grad.addColorStop(i / (WILDCARD_GRADIENT_STOPS.length - 1), col));
  context.fillStyle = grad;
  context.fillRect(px + 3, py + 3, size - 6, size - 6);
  context.fillStyle = 'rgba(255,255,255,0.9)';
  context.beginPath();
  context.moveTo(px + size / 2, py + size * 0.25);
  context.lineTo(px + size * 0.75, py + size / 2);
  context.lineTo(px + size / 2, py + size * 0.75);
  context.lineTo(px + size * 0.25, py + size / 2);
  context.closePath();
  context.fill();
}

function drawGrid() {
  ctx.strokeStyle = '#22222e';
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
      if (!isCellHiddenByEffect(r, c))
        drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);
  if (current.powerUp) drawPowerUpDecor(ctx, current.shape, current.x, gy, BLOCK, current.powerUp, 0.35);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
  if (current.powerUp) drawPowerUpDecor(ctx, current.shape, current.x, current.y, BLOCK, current.powerUp);

  drawEffects();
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
  if (next.powerUp) drawPowerUpDecor(nextCtx, shape, offX, offY, NB, next.powerUp);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  freezeRemaining = 0;
  updateFreezeIndicator();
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
  const dt = ts - lastTime;
  lastTime = ts;
  if (freezeRemaining > 0) {
    // CONGELAR: la gravedad no avanza; el jugador sigue controlando la pieza
    freezeRemaining = Math.max(0, freezeRemaining - dt);
    updateFreezeIndicator();
  } else {
    dropAccum += dt;
  }
  updateEffects(dt);
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  draw();
  animId = requestAnimationFrame(loop);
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
  linesSinceRoll = 0;
  piecesSincePowerUp = POWERUP_CONFIG.cooldownPieces;
  pendingPowerUp = null;
  freezeRemaining = 0;
  activeEffects = [];
  hideToast();
  updateFreezeIndicator();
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
  if (DEBUG && /^Digit[1-9]$/.test(e.code)) {
    // modo debug (?debug=1): 1..N asigna un power-up a la pieza actual
    const ids = Object.keys(POWERUP_REGISTRY);
    const id = ids[Number(e.code.slice(5)) - 1];
    if (id) current.powerUp = id;
    return;
  }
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

init();
