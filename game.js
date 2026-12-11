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

function themeColor(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;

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
    updateHUD();
  }
  trackCombo(cleared); // ---- Records ----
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
  merge();
  clearLines();
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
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

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const color = COLORS[colorIndex];
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  // highlight
  context.fillStyle = themeColor('--block-shine');
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = themeColor('--grid');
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
  onGameOverRecords(); // ---- Records ----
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
  dropAccum += dt;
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
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  resetRecordsRun(); // ---- Records ----
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (!started || isTyping(e)) return; // ---- Records ---- (inicio / escribiendo nombre)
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

restartBtn.addEventListener('click', () => { restartBtn.blur(); commitPendingRecord(); init(); });

// ---- Records ----
const RECORDS_KEY = 'tetris.records';
const MAX_TOP = 5;
const MAX_NAME = 12;
const startScreen = document.getElementById('start-screen');
const startRecords = document.getElementById('start-records');
const playBtn = document.getElementById('play-btn');
const resetRecordsBtn = document.getElementById('reset-records-btn');
const overlayRecords = document.getElementById('overlay-records');
const recordForm = document.getElementById('record-form');
const recordMsg = document.getElementById('record-msg');
const nameInput = document.getElementById('name-input');
const saveNameBtn = document.getElementById('save-name-btn');

let started = false;
let combo = 0;
let comboRun = 0;
let runRecorded = false;
let pendingRank = -1; // posición en el top si la puntuación actual entra y aún no se guardó

function emptyRecords() {
  return { top: [], bestCombo: 0, maxLines: 0 };
}

function nonNegInt(v) {
  return Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
}

function loadRecords() {
  try {
    const raw = localStorage.getItem(RECORDS_KEY);
    if (!raw) return emptyRecords();
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return emptyRecords();
    const top = (Array.isArray(data.top) ? data.top : [])
      .filter(e => e && typeof e === 'object' && Number.isFinite(e.score))
      .map(e => ({
        name: String(e.name == null ? '' : e.name).slice(0, MAX_NAME) || 'Anónimo',
        score: nonNegInt(e.score),
        lines: nonNegInt(e.lines),
        date: typeof e.date === 'string' ? e.date : '',
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_TOP);
    return { top, bestCombo: nonNegInt(data.bestCombo), maxLines: nonNegInt(data.maxLines) };
  } catch (e) {
    return emptyRecords();
  }
}

function saveRecords(rec) {
  try { localStorage.setItem(RECORDS_KEY, JSON.stringify(rec)); } catch (e) {}
}

// Renderiza Top 5 + estadísticas en `container`; highlightIndex resalta una fila (-1 = ninguna).
function renderRecords(container, highlightIndex) {
  const rec = loadRecords();
  container.textContent = '';
  const title = document.createElement('p');
  title.className = 'rec-title';
  title.textContent = 'TOP 5';
  container.appendChild(title);
  const list = document.createElement('ol');
  list.className = 'rec-list';
  for (let i = 0; i < MAX_TOP; i++) {
    const li = document.createElement('li');
    const e = rec.top[i];
    if (i === highlightIndex && e) li.classList.add('highlight');
    if (e) {
      const n = document.createElement('span');
      n.className = 'rec-name';
      n.textContent = e.name;
      const sc = document.createElement('span');
      sc.className = 'rec-score';
      sc.textContent = e.score.toLocaleString();
      li.append(n, sc);
    } else {
      li.classList.add('empty');
      li.textContent = '—';
    }
    list.appendChild(li);
  }
  container.appendChild(list);
  const stats = document.createElement('p');
  stats.className = 'rec-stats';
  stats.textContent = `Mejor combo: ${rec.bestCombo} · Líneas máx.: ${rec.maxLines}`;
  container.appendChild(stats);
}

function isTyping(e) {
  const t = e.target;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
}

function trackCombo(cleared) {
  if (cleared) { combo++; if (combo > comboRun) comboRun = combo; }
  else combo = 0;
}

function resetRecordsRun() {
  combo = 0;
  comboRun = 0;
  pendingRank = -1;
  runRecorded = false;
  started = true;
  overlayRecords.classList.add('hidden');
  recordForm.classList.add('hidden');
}

function onGameOverRecords() {
  if (runRecorded) return; // endGame puede invocarse varias veces (el loop sigue activo tras game over)
  runRecorded = true;
  const rec = loadRecords();
  rec.bestCombo = Math.max(rec.bestCombo, comboRun);
  rec.maxLines = Math.max(rec.maxLines, lines);
  saveRecords(rec);
  pendingRank = -1;
  if (score > 0 && (rec.top.length < MAX_TOP || score > rec.top[rec.top.length - 1].score)) {
    pendingRank = rec.top.findIndex(e => score > e.score);
    if (pendingRank === -1) pendingRank = rec.top.length;
  }
  renderRecords(overlayRecords, -1);
  overlayRecords.classList.remove('hidden');
  if (pendingRank >= 0) {
    recordMsg.textContent = `¡Nuevo récord! Puesto #${pendingRank + 1}. Escribe tu nombre:`;
    nameInput.value = '';
    recordForm.classList.remove('hidden');
    setTimeout(() => nameInput.focus(), 0);
  } else {
    recordForm.classList.add('hidden');
  }
}

// Guarda la puntuación pendiente con el nombre escrito; devuelve el índice final o -1.
function commitPendingRecord() {
  if (pendingRank < 0) return -1;
  pendingRank = -1;
  const rec = loadRecords();
  const name = nameInput.value.trim().slice(0, MAX_NAME) || 'Anónimo';
  const entry = { name, score, lines, date: new Date().toISOString() };
  const idx = rec.top.findIndex(e => score > e.score);
  const at = idx === -1 ? rec.top.length : idx;
  rec.top.splice(at, 0, entry);
  rec.top = rec.top.slice(0, MAX_TOP);
  saveRecords(rec);
  return at < MAX_TOP ? at : -1;
}

function confirmName() {
  const at = commitPendingRecord();
  if (at < 0) return;
  recordForm.classList.add('hidden');
  renderRecords(overlayRecords, at);
  saveNameBtn.blur(); // no enfocar Reiniciar: un Space pendiente lo activaría
}

saveNameBtn.addEventListener('click', confirmName);
nameInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); confirmName(); }
});

playBtn.addEventListener('click', () => {
  playBtn.blur();
  startScreen.classList.add('hidden');
  init();
});

resetRecordsBtn.addEventListener('click', () => {
  resetRecordsBtn.blur();
  if (!confirm('¿Resetear todos los records?')) return;
  try { localStorage.removeItem(RECORDS_KEY); } catch (e) {}
  renderRecords(startRecords, -1);
});

// Pantalla de inicio: dibuja un tablero vacío y espera a que se pulse Jugar.
function showStart() {
  started = false;
  board = createBoard();
  current = randomPiece();
  next = randomPiece();
  draw();
  drawNext();
  renderRecords(startRecords, -1);
  startScreen.classList.remove('hidden');
}

// ---- Tema claro / oscuro ----
const themeToggle = document.getElementById('theme-toggle');
const themeIcon = document.getElementById('theme-icon');
const themeText = document.getElementById('theme-text');

function applyTheme(theme) {
  const light = theme === 'light';
  if (light) document.documentElement.dataset.theme = 'light';
  else delete document.documentElement.dataset.theme;
  themeToggle.setAttribute('aria-pressed', String(light));
  themeToggle.setAttribute('aria-label', light ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro');
  themeIcon.textContent = light ? '🌙' : '☀️';
  themeText.textContent = light ? 'Modo oscuro' : 'Modo claro';
  // repintar al instante (también en pausa o game over)
  if (board && current && next) { draw(); drawNext(); }
}

themeToggle.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  try { localStorage.setItem('theme', theme); } catch (e) {}
  applyTheme(theme);
  themeToggle.blur(); // evita que Space/Enter vuelvan a activar el botón durante el juego
});

applyTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
showStart(); // ---- Records ---- (antes: init(); ahora el juego arranca con el botón Jugar)
