'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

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
const themeBtn = document.getElementById('theme-toggle');
const themeBtnText = document.getElementById('theme-toggle-text');
const pauseMenu = document.getElementById('pause-menu');
const pauseMain = document.getElementById('pause-main');
const pauseControls = document.getElementById('pause-controls');
const startLevelEl = document.getElementById('start-level-value');
const startScreen = document.getElementById('start-screen');
const startRecordsEl = document.getElementById('start-records');
const playBtn = document.getElementById('play-btn');
const overlayRecordsEl = document.getElementById('overlay-records');
const newRecordMsg = document.getElementById('new-record-msg');
const nameForm = document.getElementById('name-form');
const nameInput = document.getElementById('player-name');
const resetBtns = document.querySelectorAll('.reset-records-btn');

const THEME_KEY = 'tetris-theme';
let theme = 'dark';
const START_LEVEL_KEY = 'tetris-start-level';
const MAX_START_LEVEL = 10;
let startLevel = 1;
// teclas pulsadas durante la pausa: se ignoran en el juego hasta soltarlas
const heldKeys = new Set();
const RECORDS_KEY = 'tetris-records';
const NAME_KEY = 'tetris-last-name';
const MAX_RECORDS = 5;
const MAX_NAME = 12;
let records;
let pendingEntry = null; // partida que entra al top y espera nombre

const skinSelect = document.getElementById('skin-select');
const SKIN_KEY = 'tetris-skin';
let skin = 'retro';

// colors: índice = tipo de pieza (alineado con PIECES; 0 = null)
const RETRO_COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#90caf9', // J - azul pálido
  '#ffb74d', // L - orange
];
const DEFAULT_GRID = { dark: '#22222e', light: '#e1e3ee' };

// block(context, px, py, size, color): dibuja una celda en píxeles
const SKINS = {
  retro: { colors: RETRO_COLORS, grid: DEFAULT_GRID, block: drawRetroBlock },
  neon: {
    colors: [null, '#00f0ff', '#fff200', '#ff00ff', '#39ff14', '#ff073a', '#4d6bff', '#ff9f00'],
    grid: { dark: '#12121c', light: '#12121c' }, // tablero negro en ambos temas
    block: drawNeonBlock,
  },
  pastel: {
    colors: [null, '#a8e6ef', '#fff1a8', '#d7b8f3', '#b9e4c9', '#f7b7b7', '#b8d4f5', '#fcd5a5'],
    grid: DEFAULT_GRID,
    block: drawPastelBlock,
  },
  pixel: { colors: RETRO_COLORS, grid: DEFAULT_GRID, block: drawPixelBlock },
};

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId, combo, maxCombo;

function intervalForLevel(l) {
  return Math.max(100, 1000 - (l - 1) * 90);
}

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
  combo = cleared ? combo + 1 : 0;
  maxCombo = Math.max(maxCombo, combo);
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = Math.max(level, Math.floor(lines / 10) + 1);
    dropInterval = intervalForLevel(level);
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

function drawRetroBlock(context, px, py, size, color) {
  context.fillStyle = color;
  context.fillRect(px + 1, py + 1, size - 2, size - 2);
  // highlight
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(px + 1, py + 1, size - 2, 4);
}

function drawNeonBlock(context, px, py, size, color) {
  const alpha = context.globalAlpha;
  context.shadowColor = color;
  context.shadowBlur = 12;
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.strokeRect(px + 3, py + 3, size - 6, size - 6);
  context.shadowBlur = 0;
  context.globalAlpha = alpha * 0.25;
  context.fillStyle = color;
  context.fillRect(px + 3, py + 3, size - 6, size - 6);
  context.globalAlpha = alpha;
}

function roundRectPath(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

function drawPastelBlock(context, px, py, size, color) {
  roundRectPath(context, px + 1, py + 1, size - 2, size - 2, size * 0.25);
  context.fillStyle = color;
  context.fill();
  roundRectPath(context, px + 3, py + 3, size - 6, size - 6, size * 0.18);
  context.strokeStyle = 'rgba(255,255,255,0.6)';
  context.lineWidth = 1.5;
  context.stroke();
}

function drawPixelBlock(context, px, py, size, color) {
  const u = size / 6; // "píxel" de la textura
  context.fillStyle = color;
  context.fillRect(px, py, size, size);
  // bisel: claro arriba/izquierda, oscuro abajo/derecha
  context.fillStyle = 'rgba(255,255,255,0.45)';
  context.fillRect(px, py, size, u);
  context.fillRect(px, py + u, u, size - u);
  context.fillStyle = 'rgba(0,0,0,0.35)';
  context.fillRect(px + u, py + size - u, size - u, u);
  context.fillRect(px + size - u, py + u, u, size - 2 * u);
  // dither interior
  context.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 1; i < 5; i++)
    for (let j = 1; j < 5; j++)
      if ((i + j) % 2 === 0) context.fillRect(px + i * u, py + j * u, u, u);
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const { colors, block } = SKINS[skin];
  context.globalAlpha = alpha ?? 1;
  block(context, x * size, y * size, size, colors[colorIndex]);
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = SKINS[skin].grid[theme];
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

function setTheme(t, persist = true) {
  theme = t === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  themeBtnText.textContent = theme === 'light' ? 'Modo oscuro' : 'Modo claro';
  themeBtn.setAttribute('aria-pressed', String(theme === 'light'));
  if (persist) {
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* almacenamiento no disponible */ }
  }
  redraw();
}

// el canvas no se redibuja en pausa/game over: forzar redibujado
function redraw() {
  if (current && next) {
    draw();
    drawNext();
  }
}

function setSkin(name, persist = true) {
  skin = Object.hasOwn(SKINS, name) ? name : 'retro';
  document.documentElement.dataset.skin = skin;
  skinSelect.value = skin;
  if (persist) {
    try { localStorage.setItem(SKIN_KEY, skin); } catch (e) { /* almacenamiento no disponible */ }
  }
  redraw();
}

function cycleSkin() {
  const names = Object.keys(SKINS);
  setSkin(names[(names.indexOf(skin) + 1) % names.length]);
}

function toggleTheme() {
  setTheme(theme === 'dark' ? 'light' : 'dark');
}

function toCount(v) {
  return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
}

function loadRecords() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(RECORDS_KEY)); } catch (e) { /* dato corrupto o sin acceso */ }
  const top = (Array.isArray(data?.top) ? data.top : [])
    .filter(r => r && typeof r.name === 'string' && toCount(r.score))
    .map(r => ({ name: r.name.slice(0, MAX_NAME), score: toCount(r.score), lines: toCount(r.lines) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RECORDS);
  return { top, bestCombo: toCount(data?.bestCombo), bestLines: toCount(data?.bestLines) };
}

function saveRecords() {
  try { localStorage.setItem(RECORDS_KEY, JSON.stringify(records)); } catch (e) { /* almacenamiento no disponible */ }
}

function qualifies(points) {
  if (points <= 0) return false;
  return records.top.length < MAX_RECORDS || points > records.top[records.top.length - 1].score;
}

// devuelve la posición de la entrada en el top (-1 si quedó fuera)
function addRecord(entry) {
  records = loadRecords(); // otra pestaña puede haber guardado
  records.top.push(entry);
  records.top.sort((a, b) => b.score - a.score);
  records.top.splice(MAX_RECORDS);
  saveRecords();
  return records.top.indexOf(entry);
}

function renderRecords(container, highlight = -1) {
  const el = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const row = (cellTag, values, className) => {
    const tr = el('tr', undefined, className);
    values.forEach(v => tr.appendChild(el(cellTag, v)));
    return tr;
  };

  container.replaceChildren(el('p', 'TOP 5', 'label'));
  if (records.top.length) {
    const table = el('table');
    table.appendChild(row('th', ['#', 'Nombre', 'Puntos', 'Líneas']));
    records.top.forEach((r, i) => table.appendChild(
      row('td', [i + 1, r.name, r.score.toLocaleString(), r.lines], i === highlight ? 'highlight' : '')
    ));
    container.appendChild(table);
  } else {
    container.appendChild(el('p', 'Sin records aún', 'records-empty'));
  }
  container.appendChild(el('p', `Mejor combo: ${records.bestCombo} · Líneas máx: ${records.bestLines}`, 'records-best'));
}

function showNameForm(show) {
  newRecordMsg.hidden = !show;
  nameForm.hidden = !show;
}

// guarda la partida pendiente (con el nombre escrito) y la resalta
function submitRecord() {
  if (!pendingEntry) return;
  const name = nameInput.value.trim().slice(0, MAX_NAME) || 'Anónimo';
  try { localStorage.setItem(NAME_KEY, name); } catch (e) { /* ignorar */ }
  const index = addRecord({ ...pendingEntry, name });
  pendingEntry = null;
  showNameForm(false);
  renderRecords(overlayRecordsEl, index);
}

function resetRecords() {
  if (!confirm('¿Borrar todos los records?')) return;
  try { localStorage.removeItem(RECORDS_KEY); } catch (e) { /* ignorar */ }
  records = { top: [], bestCombo: 0, bestLines: 0 };
  renderRecords(startRecordsEl);
  renderRecords(overlayRecordsEl);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()} · Combo: ${maxCombo}`;
  updateHUD();

  records = loadRecords();
  records.bestCombo = Math.max(records.bestCombo, maxCombo);
  records.bestLines = Math.max(records.bestLines, lines);
  saveRecords();

  pendingEntry = qualifies(score) ? { score, lines } : null;
  showNameForm(pendingEntry !== null);
  renderRecords(overlayRecordsEl);
  overlay.classList.remove('hidden');
  if (pendingEntry) {
    try { nameInput.value = localStorage.getItem(NAME_KEY) || ''; } catch (e) { /* ignorar */ }
    // en el siguiente tick: evita que la tecla que terminó la partida escriba en el campo
    setTimeout(() => nameInput.select(), 0);
  }
}

function showPauseView(view) {
  const controls = view === 'controls';
  pauseMain.classList.toggle('hidden', controls);
  pauseControls.classList.toggle('hidden', !controls);
  pauseMenu.querySelector(`[data-action="${controls ? 'back' : 'resume'}"]`).focus();
}

function openPauseMenu() {
  if (!current || gameOver || paused) return;
  paused = true;
  cancelAnimationFrame(animId);
  pauseMenu.classList.remove('hidden');
  showPauseView('main');
}

function closePauseMenu() {
  if (!paused) return;
  document.activeElement?.blur(); // evita que Space/Enter activen un botón oculto
  pauseMenu.classList.add('hidden');
  paused = false;
  lastTime = performance.now();
  loop(lastTime);
}

function setStartLevel(n, persist = true) {
  startLevel = Math.min(MAX_START_LEVEL, Math.max(1, Math.trunc(n) || 1));
  startLevelEl.textContent = startLevel;
  if (persist) {
    try { localStorage.setItem(START_LEVEL_KEY, startLevel); } catch (e) { /* almacenamiento no disponible */ }
  }
}

function moveMenuFocus(step) {
  const buttons = [...pauseMenu.querySelectorAll('button')].filter(b => !b.closest('.menu-list.hidden'));
  const i = buttons.indexOf(document.activeElement);
  const target = i === -1 ? 0 : (i + step + buttons.length) % buttons.length;
  buttons[target].focus();
}

function handlePauseKey(e) {
  switch (e.code) {
    case 'KeyP':
    case 'Escape':
      e.preventDefault();
      if (e.repeat) return;
      if (pauseControls.classList.contains('hidden')) closePauseMenu();
      else showPauseView('main');
      break;
    case 'ArrowUp':
    case 'ArrowDown':
      e.preventDefault();
      moveMenuFocus(e.code === 'ArrowUp' ? -1 : 1);
      break;
    case 'ArrowLeft':
    case 'ArrowRight':
      e.preventDefault();
      if (document.activeElement?.dataset.action?.startsWith('level-'))
        setStartLevel(startLevel + (e.code === 'ArrowLeft' ? -1 : 1));
      break;
  }
}

function loop(ts) {
  if (gameOver || paused) return;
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
  if (gameOver) return;
  animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = startLevel;
  paused = false;
  gameOver = false;
  combo = 0;
  maxCombo = 0;
  dropInterval = intervalForLevel(level);
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  pauseMenu.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.target === nameInput) return; // escribir el nombre no dispara atajos
  if (e.code === 'KeyT') { toggleTheme(); return; }
  if (e.code === 'KeyK') { cycleSkin(); return; }
  if (!current) return; // pantalla de inicio
  if (paused) {
    heldKeys.add(e.code);
    handlePauseKey(e);
    return;
  }
  if (gameOver) return;
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (!e.repeat) openPauseMenu();
    return;
  }
  if (heldKeys.has(e.code)) {
    e.preventDefault();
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

document.addEventListener('keyup', e => heldKeys.delete(e.code));
window.addEventListener('blur', () => heldKeys.clear()); // keyup se pierde sin foco

pauseMenu.addEventListener('click', e => {
  const action = e.target.closest('button')?.dataset.action;
  switch (action) {
    case 'resume': closePauseMenu(); break;
    case 'restart': document.activeElement?.blur(); init(); break;
    case 'controls': showPauseView('controls'); break;
    case 'back': showPauseView('main'); break;
    case 'level-down': setStartLevel(startLevel - 1); break;
    case 'level-up': setStartLevel(startLevel + 1); break;
  }
});

function startGame() {
  submitRecord(); // no perder el record si se reinicia sin pulsar Guardar
  document.activeElement?.blur(); // evita que Space active un botón
  startScreen.classList.add('hidden');
  init();
}

restartBtn.addEventListener('click', startGame);
playBtn.addEventListener('click', startGame);
nameForm.addEventListener('submit', e => {
  e.preventDefault();
  submitRecord();
});
resetBtns.forEach(btn => btn.addEventListener('click', () => {
  btn.blur();
  resetRecords();
}));
themeBtn.addEventListener('click', () => {
  toggleTheme();
  themeBtn.blur(); // evita que Space (caída) active el botón
});

skinSelect.addEventListener('change', () => {
  setSkin(skinSelect.value);
  skinSelect.blur(); // evita que flechas/Space cambien la selección
});

let savedSkin = null;
try { savedSkin = localStorage.getItem(SKIN_KEY); } catch (e) { /* ignorar */ }
setSkin(savedSkin, false);

let savedTheme = null;
try { savedTheme = localStorage.getItem(THEME_KEY); } catch (e) { /* ignorar */ }
setTheme(savedTheme === 'light' ? 'light' : 'dark', false);

let savedLevel = null;
try { savedLevel = localStorage.getItem(START_LEVEL_KEY); } catch (e) { /* ignorar */ }
setStartLevel(Number(savedLevel), false);

records = loadRecords();
renderRecords(startRecordsEl);
