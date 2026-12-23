'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;
const NEXT_BLOCK = 26; // celda de la vista previa: cuadrícula 4×4 centrada en el canvas de 120×120
const BOARD_W = COLS * BLOCK;
const BOARD_H = ROWS * BLOCK;
const FONT = '"Segoe UI Variable Display", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif';

const COLORS = [
  null,
  '#22d3ee', // I - cian
  '#fbd024', // O - amarillo
  '#b45cf5', // T - violeta
  '#3ddc84', // S - verde
  '#ff4560', // Z - rojo
  '#4a7dff', // J - azul
  '#ff9a3c', // L - naranja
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
const LINE_TITLES = ['', 'LÍNEA', 'DOBLE', 'TRIPLE', '¡TETRIS!'];

const BEST_KEY = 'tetris-best';

// Torneo: cada ronda es una partida por jugador, siempre en este orden
const PLAYERS = ['Alfredo', 'Jorge', 'Daniel'];
const ROUNDS = 3;
const TOTAL_GAMES = PLAYERS.length * ROUNDS;
const TOURNEY_KEY = 'tetris-tournament';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const boardFrame = document.getElementById('board-frame');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const levelBar = document.getElementById('level-bar');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const overlayBadge = document.getElementById('overlay-badge');
const overlayHint = document.getElementById('overlay-hint');
const restartBtn = document.getElementById('restart-btn');
const resumeBtn = document.getElementById('resume-btn');
const themeBtn = document.getElementById('theme-toggle');
const newBtn = document.getElementById('new-btn');
const roundInfoEl = document.getElementById('round-info');
const standingsEl = document.getElementById('standings-list');

const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Los colores de las piezas también están disponibles en CSS (--c1 … --c7)
COLORS.forEach((c, i) => { if (c) document.documentElement.style.setProperty(`--c${i}`, c); });

// ---- Estado del juego (init() lo reinicia todo salvo `best` y `results`, que persisten) ----
let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let waiting;        // true mientras el turno está preparado pero sin empezar
let confirmNew;     // "Nuevo torneo" a medias pide un segundo clic
// Puntuaciones de las partidas terminadas, en orden de juego: de aquí se deduce todo el torneo
let results = loadResults();
let best = loadBest();
let startBest = best;

// ---- Estado visual (también se reinicia en init() mediante resetFx()) ----
let fx;                 // partículas, destellos, estelas, popups…
let rowShift;           // filas (en celdas) que aún les faltan por "caer" tras limpiar líneas
let view = { x: 0, y: 0 }; // posición suavizada de la pieza activa
let dangerOn = false;

// ---- Resolución del canvas y tema (los fija fitCanvas / applyTheme) ----
let pxRatio = 1;
let nextRatio = 1;
let bgLayer = null;
const theme = {
  light: false, grid: '', cellAlt: '', boardTop: '', boardBottom: '',
  glow: 0.5, flash: '255,255,255', accent: '#7dd3fc', danger: '#ff4d6d',
};

// ============================================================
//  Utilidades
// ============================================================

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function eachCell(shape, fn) {
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      if (shape[r][c]) fn(r, c, shape[r][c]);
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Mezcla dos colores hex; t = 0 → a, t = 1 → b
function mix(a, b, t) {
  const ca = hexToRgb(a), cb = hexToRgb(b);
  return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).join(',')})`;
}

function alpha(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function loadBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { return 0; }
}

function saveBest() {
  try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) { /* sin almacenamiento */ }
}

// ============================================================
//  Torneo
// ============================================================

function loadResults() {
  try {
    const data = JSON.parse(localStorage.getItem(TOURNEY_KEY));
    if (Array.isArray(data) && data.length <= TOTAL_GAMES && data.every(n => Number.isInteger(n) && n >= 0)) {
      return data;
    }
  } catch (e) { /* sin almacenamiento o datos corruptos */ }
  return [];
}

function saveResults() {
  try { localStorage.setItem(TOURNEY_KEY, JSON.stringify(results)); } catch (e) { /* sin almacenamiento */ }
}

function tournamentOver() {
  return results.length >= TOTAL_GAMES;
}

// Jugador y ronda (desde 1) de la partida número `game` (desde 0)
function turnOf(game) {
  return { player: game % PLAYERS.length, round: Math.floor(game / PLAYERS.length) + 1 };
}

function roundLabel(round) {
  return round === ROUNDS ? 'Ronda final' : `Ronda ${round} de ${ROUNDS}`;
}

// Clasificación ordenada; incluye en directo los puntos de la partida en curso.
// Los empates comparten puesto; place = 0 significa "todavía sin puntos".
function standings() {
  const live = !waiting && !gameOver;
  const turn = turnOf(results.length);
  const rows = PLAYERS.map((name, id) => {
    const rounds = Array.from({ length: ROUNDS }, (_, r) => results[r * PLAYERS.length + id] ?? null);
    if (live && id === turn.player) rounds[turn.round - 1] = score;
    const total = rounds.reduce((sum, v) => sum + (v || 0), 0);
    return { id, name, rounds, total, place: 0 };
  });
  rows.sort((a, b) => b.total - a.total || a.id - b.id);
  for (const row of rows) {
    if (row.total || tournamentOver()) row.place = 1 + rows.filter(o => o.total > row.total).length;
  }
  return rows;
}

const playerRows = PLAYERS.map(name => {
  const li = document.createElement('li');
  const add = (parent, className, text = '') => {
    const el = document.createElement('span');
    el.className = className;
    el.textContent = text;
    parent.appendChild(el);
    return el;
  };
  const place = add(li, 'place');
  add(li, 'name', name);
  const total = add(li, 'total');
  const list = add(li, 'rounds');
  const rounds = Array.from({ length: ROUNDS }, (_, r) => {
    const cell = add(list, 'round');
    add(cell, 'round-name', `R${r + 1}`);
    return add(cell, 'round-score');
  });
  return { li, place, total, rounds };
});

let standingsKey = '';

function renderStandings() {
  const rows = standings();
  const over = tournamentOver();
  // tras un Game Over se sigue mostrando la ronda recién jugada hasta que empiece la siguiente
  const turn = turnOf(Math.min(results.length, TOTAL_GAMES - 1));
  const key = JSON.stringify([rows, results.length]);
  if (key === standingsKey) return;
  standingsKey = key;

  roundInfoEl.textContent = over ? 'Torneo terminado' : roundLabel(turn.round);
  for (const row of rows) {
    const el = playerRows[row.id];
    el.li.className = 'player';
    el.li.classList.toggle('leader', row.place === 1);
    el.li.classList.toggle('turn', !over && row.id === turn.player);
    el.li.classList.toggle('champion', over && row.place === 1);
    el.place.textContent = row.place ? `${row.place}.º` : '–';
    el.total.textContent = row.total.toLocaleString();
    row.rounds.forEach((v, r) => { el.rounds[r].textContent = v === null ? '–' : v.toLocaleString(); });
    standingsEl.appendChild(el.li); // reordena según la clasificación
  }
}

// ============================================================
//  Lógica del juego
// ============================================================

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

// Devuelve cuántas líneas se han eliminado
function clearLines() {
  const full = [];
  for (let r = 0; r < ROWS; r++) {
    if (board[r].every(v => v !== 0)) full.push(r);
  }
  const cleared = full.length;
  if (!cleared) return 0;

  const gain = (LINE_SCORES[cleared] || 0) * level;
  fxLineClear(full, gain); // lee las filas antes de eliminarlas

  // Las filas supervivientes bajan; rowShift anima visualmente ese descenso
  const newBoard = Array.from({ length: cleared }, () => new Array(COLS).fill(0));
  const shifts = new Array(ROWS).fill(0);
  for (let r = 0; r < ROWS; r++) {
    if (full.includes(r)) continue;
    shifts[newBoard.length] = rowShift[r] + (newBoard.length - r);
    newBoard.push(board[r]);
  }
  board = newBoard;
  rowShift = shifts;

  const prevLevel = level;
  lines += cleared;
  score += gain;
  level = Math.floor(lines / 10) + 1;
  dropInterval = Math.max(100, 1000 - (level - 1) * 90);
  if (level > prevLevel) fxLevelUp();
  updateHUD();
  return cleared;
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const from = current.y;
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  fxHardDrop(from);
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
  if (!clearLines()) fxLock();
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  view = { x: current.x, y: current.y };
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
  pop(nextCanvas);
}

// ============================================================
//  Sprites de bloque (se pintan una vez y se reutilizan)
// ============================================================

const spriteCache = new Map();

function getSprite(colorIndex, size, ratio) {
  const key = `${colorIndex}:${size}:${ratio}`;
  let sprite = spriteCache.get(key);
  if (!sprite) {
    sprite = makeSprite(colorIndex, size, ratio);
    spriteCache.set(key, sprite);
  }
  return sprite;
}

function makeSprite(colorIndex, size, ratio) {
  const base = COLORS[colorIndex];
  const inset = 1;                  // hueco entre bloques contiguos
  const w = size - inset * 2;
  const rad = size * 0.17;
  const bev = size * 0.15;          // grosor del bisel
  const pad = Math.round(size * 0.5);

  // ---- Cuerpo con bisel ----
  const body = document.createElement('canvas');
  body.width = body.height = Math.round(size * ratio);
  const g = body.getContext('2d');
  g.scale(ratio, ratio);

  rr(g, inset, inset, w, w, rad);
  const grad = g.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, mix(base, '#ffffff', 0.5));
  grad.addColorStop(0.45, base);
  grad.addColorStop(1, mix(base, '#000000', 0.42));
  g.fillStyle = grad;
  g.fill();

  g.save();
  g.clip();
  const x0 = inset, y0 = inset, x1 = inset + w, y1 = inset + w;
  const facet = (color, pts) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.fill();
  };
  facet('rgba(255,255,255,0.42)', [[x0, y0], [x1, y0], [x1 - bev, y0 + bev], [x0 + bev, y0 + bev]]); // arriba
  facet('rgba(255,255,255,0.20)', [[x0, y0], [x0 + bev, y0 + bev], [x0 + bev, y1 - bev], [x0, y1]]); // izquierda
  facet('rgba(0,0,0,0.20)',       [[x1, y0], [x1, y1], [x1 - bev, y1 - bev], [x1 - bev, y0 + bev]]); // derecha
  facet('rgba(0,0,0,0.36)',       [[x0, y1], [x0 + bev, y1 - bev], [x1 - bev, y1 - bev], [x1, y1]]); // abajo
  g.restore();

  // cara interior
  rr(g, inset + bev, inset + bev, w - bev * 2, w - bev * 2, rad * 0.55);
  const face = g.createLinearGradient(0, inset + bev, 0, inset + w - bev);
  face.addColorStop(0, mix(base, '#ffffff', 0.24));
  face.addColorStop(1, mix(base, '#000000', 0.10));
  g.fillStyle = face;
  g.fill();

  // brillo especular
  g.fillStyle = 'rgba(255,255,255,0.55)';
  rr(g, inset + bev + 1.5, inset + bev + 1.5, w * 0.30, w * 0.09, 1.5);
  g.fill();

  // ---- Halo de color (se pinta en una pasada aparte, bajo todos los cuerpos) ----
  const glow = document.createElement('canvas');
  glow.width = glow.height = Math.round((size + pad * 2) * ratio);
  const h = glow.getContext('2d');
  h.scale(ratio, ratio);
  h.shadowColor = alpha(base, Math.min(1, theme.glow * 1.5));
  h.shadowBlur = size * 0.55 * ratio; // shadowBlur no se ve afectado por la transformación
  h.fillStyle = base;
  rr(h, pad + inset + 2, pad + inset + 2, w - 4, w - 4, rad);
  h.fill();

  return { body, glow, pad };
}

function drawBlock(context, x, y, colorIndex, size) {
  if (!colorIndex) return;
  const sprite = getSprite(colorIndex, size, context === nextCtx ? nextRatio : pxRatio);
  context.drawImage(sprite.body, x * size, y * size, size, size);
}

function drawGlow(context, x, y, colorIndex, size) {
  if (!colorIndex) return;
  const sprite = getSprite(colorIndex, size, context === nextCtx ? nextRatio : pxRatio);
  const full = size + sprite.pad * 2;
  context.drawImage(sprite.glow, x * size - sprite.pad, y * size - sprite.pad, full, full);
}

// ============================================================
//  Fondo del tablero (cuadrícula, damero y viñeta; se pinta una vez)
// ============================================================

function buildBoardBg() {
  bgLayer = document.createElement('canvas');
  bgLayer.width = canvas.width;
  bgLayer.height = canvas.height;
  const g = bgLayer.getContext('2d');
  g.scale(pxRatio, pxRatio);

  const grad = g.createLinearGradient(0, 0, 0, BOARD_H);
  grad.addColorStop(0, theme.boardTop);
  grad.addColorStop(1, theme.boardBottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, BOARD_W, BOARD_H);

  g.fillStyle = theme.cellAlt;
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      if ((r + c) % 2) g.fillRect(c * BLOCK, r * BLOCK, BLOCK, BLOCK);

  g.fillStyle = theme.grid;
  for (let c = 1; c < COLS; c++) g.fillRect(c * BLOCK - 0.5, 0, 1, BOARD_H);
  for (let r = 1; r < ROWS; r++) g.fillRect(0, r * BLOCK - 0.5, BOARD_W, 1);

  const vig = g.createRadialGradient(BOARD_W / 2, BOARD_H / 2, BOARD_H * 0.25, BOARD_W / 2, BOARD_H / 2, BOARD_H * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, theme.light ? 'rgba(90,100,190,0.10)' : 'rgba(0,0,0,0.38)');
  g.fillStyle = vig;
  g.fillRect(0, 0, BOARD_W, BOARD_H);
}

// Ajusta la resolución interna al tamaño real en pantalla (nítido en pantallas HiDPI)
// Las celdas siempre miden un número entero de píxeles de dispositivo.
function fitCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas.clientWidth || BOARD_W;
  const n = clamp(Math.round(dpr * cssW / COLS), 12, BLOCK * 3);
  pxRatio = n / BLOCK;
  if (canvas.width !== COLS * n || canvas.height !== ROWS * n) {
    canvas.width = COLS * n;
    canvas.height = ROWS * n;
  }
  ctx.setTransform(pxRatio, 0, 0, pxRatio, 0, 0);

  nextRatio = Math.max(1, Math.round(NEXT_BLOCK * dpr) / NEXT_BLOCK);
  const m = Math.round(120 * nextRatio);
  if (nextCanvas.width !== m) nextCanvas.width = nextCanvas.height = m;
  nextCtx.setTransform(nextRatio, 0, 0, nextRatio, 0, 0);

  spriteCache.clear();
  buildBoardBg();
}

// ============================================================
//  Efectos visuales
// ============================================================

function resetFx() {
  fx = { time: 0, shake: 0, particles: [], flashes: [], locks: [], trails: [], popups: [], rings: [] };
  rowShift = new Array(ROWS).fill(0);
  dangerOn = false;
  boardFrame.classList.remove('danger');
  boardFrame.style.transform = '';
}

function burst(x, y, colorIndex, count, power, upward) {
  if (reduceMotion || fx.particles.length > 360) return;
  for (let i = 0; i < count; i++) {
    const a = upward ? -Math.random() * Math.PI : Math.random() * Math.PI * 2;
    const speed = (0.2 + Math.random() * 0.8) * power;
    fx.particles.push({
      x, y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - (upward ? 0.05 : 0.08),
      life: 0,
      max: 450 + Math.random() * 550,
      size: 2 + Math.random() * 3.5,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.02,
      color: colorIndex,
    });
  }
}

function fxLock() {
  const cells = [];
  eachCell(current.shape, (r, c) => cells.push({ x: current.x + c, y: current.y + r }));
  fx.locks.push({ cells, age: 0, dur: 240 });
}

function fxHardDrop(fromY) {
  const dist = current.y - fromY;
  if (dist <= 0) return;
  const cols = {};
  eachCell(current.shape, (r, c) => {
    const col = cols[c] || (cols[c] = { top: r, bottom: r });
    col.top = Math.min(col.top, r);
    col.bottom = Math.max(col.bottom, r);
  });
  for (const key of Object.keys(cols)) {
    const c = Number(key);
    const { top, bottom } = cols[c];
    fx.trails.push({ x: current.x + c, y0: fromY + top, y1: current.y + top, type: current.type, age: 0, dur: 320 });
    burst((current.x + c + 0.5) * BLOCK, (current.y + bottom + 1) * BLOCK, current.type, 3, 0.2, true);
  }
  fx.shake = Math.max(fx.shake, Math.min(1.5 + dist * 0.3, 6));
}

function fxLineClear(rows, gain) {
  const n = rows.length;
  for (const r of rows) {
    fx.flashes.push({ row: r, age: 0, dur: 480 });
    for (let c = 0; c < COLS; c++) {
      burst((c + 0.5) * BLOCK, (r + 0.5) * BLOCK, board[r][c], n >= 3 ? 3 : 2, 0.34, false);
    }
  }
  // el texto flota un poco por encima de las filas eliminadas para no tapar la pila
  const midY = ((rows[0] + rows[n - 1] + 1) / 2) * BLOCK;
  fx.popups.push({
    text: LINE_TITLES[n],
    sub: `+${gain.toLocaleString()}`,
    x: BOARD_W / 2,
    y: clamp(midY - BLOCK * 2, 90, BOARD_H - 150),
    age: 0,
    dur: 1300,
    size: n === 4 ? 36 : 28,
    color: n === 4 ? '#ffe066' : '#ffffff',
  });
  fx.shake = Math.max(fx.shake, 2 + n * 1.5);
}

function fxLevelUp() {
  fx.rings.push({ age: 0, dur: 850 });
  fx.popups.push({
    text: `NIVEL ${level}`,
    sub: '',
    x: BOARD_W / 2,
    y: BOARD_H * 0.3,
    age: -350, // empieza con retraso para no pisar el texto de las líneas
    dur: 1500,
    size: 30,
    color: theme.accent,
  });
}

function ageList(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    list[i].age += dt;
    if (list[i].age >= list[i].dur) list.splice(i, 1);
  }
}

function updateFx(dt) {
  fx.time += dt;

  for (let i = fx.particles.length - 1; i >= 0; i--) {
    const p = fx.particles[i];
    p.life += dt;
    if (p.life >= p.max) {
      fx.particles[i] = fx.particles[fx.particles.length - 1];
      fx.particles.pop();
      continue;
    }
    p.vy += 0.0007 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
  }
  ageList(fx.flashes, dt);
  ageList(fx.locks, dt);
  ageList(fx.trails, dt);
  ageList(fx.popups, dt);
  ageList(fx.rings, dt);

  fx.shake *= Math.exp(-dt * 0.014);

  for (let r = 0; r < ROWS; r++) {
    if (!rowShift[r]) continue;
    rowShift[r] *= Math.exp(-dt * 0.011);
    if (rowShift[r] < 0.01) rowShift[r] = 0;
  }

  // La pieza activa se desliza hacia su posición lógica (la colisión usa siempre current.x/y)
  const k = reduceMotion ? 1 : 1 - Math.exp(-dt * 0.05);
  view.x += (current.x - view.x) * k;
  view.y += (current.y - view.y) * k;
  if (Math.abs(current.x - view.x) < 0.01) view.x = current.x;
  if (Math.abs(current.y - view.y) < 0.01) view.y = current.y;
}

// ============================================================
//  Dibujo
// ============================================================

function paintBlocks(glowPass) {
  const paint = glowPass ? drawGlow : drawBlock;
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      if (board[r][c]) paint(ctx, c, r - rowShift[r], board[r][c], BLOCK);
  eachCell(current.shape, (r, c, v) => paint(ctx, view.x + c, view.y + r, v, BLOCK));
}

function drawGhost() {
  const gy = ghostY();
  if (gy - view.y < 0.6) return; // la pieza ya está (casi) apoyada
  const line = 0.7 + 0.2 * Math.sin(fx.time / 260);
  eachCell(current.shape, (r, c, v) => {
    const x = (view.x + c) * BLOCK;
    const y = (gy + r) * BLOCK;
    rr(ctx, x + 2.5, y + 2.5, BLOCK - 5, BLOCK - 5, 5);
    ctx.fillStyle = alpha(COLORS[v], theme.light ? 0.16 : 0.10);
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = alpha(COLORS[v], line);
    ctx.stroke();
  });
}

function drawDanger() {
  const top = board.findIndex(row => row.some(Boolean));
  const on = top !== -1 && top <= 4;
  if (on !== dangerOn) {
    dangerOn = on;
    boardFrame.classList.toggle('danger', on);
  }
  if (!on) return;
  const pulse = 0.55 + 0.45 * Math.sin(fx.time / 170);
  const g = ctx.createLinearGradient(0, 0, 0, BLOCK * 5);
  g.addColorStop(0, alpha(theme.danger, 0.34 * pulse));
  g.addColorStop(1, alpha(theme.danger, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, BOARD_W, BLOCK * 5);
}

const PARTICLE_COLORS = COLORS.map(c => c && mix(c, '#ffffff', 0.3));

function drawFx() {
  const additive = !theme.light;
  const prevOp = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = additive ? 'lighter' : 'source-over';

  // estelas de la caída rápida
  for (const t of fx.trails) {
    const a = 1 - t.age / t.dur;
    const y0 = t.y0 * BLOCK, y1 = t.y1 * BLOCK;
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, alpha(COLORS[t.type], 0));
    g.addColorStop(1, alpha(COLORS[t.type], 0.55 * a * a));
    ctx.fillStyle = g;
    ctx.fillRect(t.x * BLOCK + 3, y0, BLOCK - 6, y1 - y0);
  }

  // destello al fijar una pieza
  for (const l of fx.locks) {
    const a = 1 - l.age / l.dur;
    ctx.fillStyle = `rgba(255,255,255,${0.7 * a * a})`;
    for (const cell of l.cells) {
      rr(ctx, cell.x * BLOCK + 1, cell.y * BLOCK + 1, BLOCK - 2, BLOCK - 2, 5);
      ctx.fill();
    }
  }

  // barrido de las líneas eliminadas
  for (const f of fx.flashes) {
    const t = f.age / f.dur;
    const a = 1 - t;
    const h = BLOCK * (1 + t * 1.1);
    const y = f.row * BLOCK + BLOCK / 2 - h / 2;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, `rgba(${theme.flash},0)`);
    g.addColorStop(0.5, `rgba(${theme.flash},${a * 0.5})`);
    g.addColorStop(1, `rgba(${theme.flash},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, y, BOARD_W, h);
  }

  // onda al subir de nivel
  for (const ring of fx.rings) {
    const t = ring.age / ring.dur;
    ctx.strokeStyle = alpha(theme.accent, 0.8 * (1 - t));
    ctx.lineWidth = 8 * (1 - t) + 1;
    ctx.beginPath();
    ctx.arc(BOARD_W / 2, BOARD_H / 2, 30 + t * 280, 0, Math.PI * 2);
    ctx.stroke();
  }

  // partículas
  for (const p of fx.particles) {
    const t = p.life / p.max;
    ctx.globalAlpha = Math.min(1, (1 - t) * 1.4);
    ctx.fillStyle = additive ? PARTICLE_COLORS[p.color] : COLORS[p.color];
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    const s = p.size * (1 - t * 0.5);
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = prevOp;

  // textos flotantes
  for (const p of fx.popups) {
    if (p.age < 0) continue;
    const t = p.age / p.dur;
    const ease = Math.min(1, p.age / 160);
    const scale = ease < 1
      ? 0.4 + 0.8 * (1 - Math.pow(1 - ease, 3))
      : 1.2 - 0.2 * Math.min(1, (p.age - 160) / 200);
    ctx.save();
    ctx.translate(p.x, p.y - t * 26);
    ctx.scale(scale, scale);
    ctx.globalAlpha = t > 0.65 ? 1 - (t - 0.65) / 0.35 : 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(6,6,24,0.8)';
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 18 * pxRatio;
    ctx.fillStyle = p.color;
    ctx.font = `900 ${p.size}px ${FONT}`;
    ctx.strokeText(p.text, 0, 0);
    ctx.fillText(p.text, 0, 0);
    if (p.sub) {
      ctx.shadowBlur = 0;
      ctx.font = `800 ${Math.round(p.size * 0.62)}px ${FONT}`;
      ctx.lineWidth = 5;
      ctx.strokeText(p.sub, 0, p.size * 0.85);
      ctx.fillText(p.sub, 0, p.size * 0.85);
    }
    ctx.restore();
  }
}

function applyShake() {
  const s = reduceMotion ? 0 : fx.shake;
  boardFrame.style.transform = s > 0.15
    ? `translate(${((Math.random() - 0.5) * s * 2).toFixed(2)}px, ${((Math.random() - 0.5) * s * 2).toFixed(2)}px)`
    : '';
}

function draw() {
  ctx.clearRect(0, 0, BOARD_W, BOARD_H);
  ctx.drawImage(bgLayer, 0, 0, BOARD_W, BOARD_H);
  drawDanger();

  paintBlocks(true);   // halos bajo todos los bloques…
  drawGhost();
  paintBlocks(false);  // …y después los cuerpos
  drawFx();
  applyShake();
}

function drawNext() {
  nextCtx.clearRect(0, 0, 120, 120);
  const shape = next.shape;

  // caja envolvente para centrar la pieza en la cuadrícula 4×4
  let minR = 9, maxR = -1, minC = 9, maxC = -1;
  eachCell(shape, (r, c) => {
    minR = Math.min(minR, r); maxR = Math.max(maxR, r);
    minC = Math.min(minC, c); maxC = Math.max(maxC, c);
  });
  const offX = (4 - (maxC - minC + 1)) / 2 - minC;
  const offY = (4 - (maxR - minR + 1)) / 2 - minR;
  const margin = (120 - 4 * NEXT_BLOCK) / 2;

  nextCtx.save();
  nextCtx.translate(margin, margin);
  eachCell(shape, (r, c, v) => drawGlow(nextCtx, offX + c, offY + r, v, NEXT_BLOCK));
  eachCell(shape, (r, c, v) => drawBlock(nextCtx, offX + c, offY + r, v, NEXT_BLOCK));
  nextCtx.restore();
}

// ============================================================
//  HUD, overlay y flujo de la partida
// ============================================================

function pop(el) {
  el.classList.remove('pop');
  void el.offsetWidth; // reinicia la animación CSS
  el.classList.add('pop');
}

const shown = { score: -1, best: -1, lines: -1, level: -1 };

function setStat(key, el, value, minDelta) {
  if (shown[key] === value) return;
  const grew = shown[key] >= 0 && value - shown[key] >= minDelta;
  shown[key] = value;
  el.textContent = value.toLocaleString();
  if (grew) pop(el);
}

function updateHUD() {
  if (score > best) best = score;
  setStat('score', scoreEl, score, 20);
  setStat('best', bestEl, best, 20);
  setStat('lines', linesEl, lines, 1);
  setStat('level', levelEl, level, 1);
  levelBar.style.width = `${(lines % 10) * 10}%`;
  renderStandings();
}

function showOverlay(mode, title, scoreText, badge, hint, action = 'Reiniciar') {
  overlay.dataset.mode = mode;
  restartBtn.textContent = action;
  restartBtn.hidden = mode === 'champion';
  // nunca en plena partida (la pausa lo es)
  newBtn.hidden = mode === 'pause' || results.length === 0;
  newBtn.textContent = 'Nuevo torneo';
  confirmNew = false;
  overlayTitle.textContent = title;
  overlayScore.textContent = scoreText;
  overlayBadge.textContent = badge;
  overlayHint.textContent = hint;
  overlay.classList.remove('hidden');
}

function endGame() {
  if (gameOver) return; // cada partida puntúa una sola vez
  const { player } = turnOf(results.length);
  gameOver = true;
  results.push(score);
  saveResults();
  cancelAnimationFrame(animId);
  // el bucle se detiene: los efectos en curso quedarían congelados a medias
  fx.particles.length = fx.flashes.length = fx.locks.length = 0;
  fx.trails.length = fx.popups.length = fx.rings.length = 0;
  fx.shake = 0;
  updateHUD(); // antes de saveBest(): incluye los puntos del último hard drop
  saveBest();
  draw(); // última imagen del tablero detrás del overlay
  const badge = startBest > 0 && score > startBest ? '★ ¡Nuevo récord! ★' : '';

  if (tournamentOver()) {
    showChampion(badge, `Última partida: ${PLAYERS[player]}, ${score.toLocaleString()}`);
    return;
  }
  const total = standings().find(row => row.id === player).total;
  const upcoming = turnOf(results.length);
  const name = PLAYERS[upcoming.player];
  showOverlay(
    'gameover',
    'GAME OVER',
    `${PLAYERS[player]}: ${score.toLocaleString()} · Total ${total.toLocaleString()}`,
    badge,
    `Sigue ${name} (${roundLabel(upcoming.round).toLowerCase()}). Pulsa Enter`,
    `Turno de ${name}`
  );
}

function showChampion(badge = '', hint = '') {
  const winners = standings().filter(row => row.place === 1);
  showOverlay(
    'champion',
    winners.length > 1 ? '¡EMPATE!' : '¡CAMPEÓN!',
    `${winners.map(row => row.name).join(' y ')} · ${winners[0].total.toLocaleString()} puntos`,
    badge,
    hint
  );
}

function togglePause() {
  if (gameOver || waiting) return;
  paused = !paused;
  if (!paused) {
    overlay.classList.add('hidden');
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    fx.shake = 0;
    applyShake();
    showOverlay('pause', 'PAUSA', '', '', 'Pulsa P para continuar');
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
  updateFx(Math.min(dt, 50));
  draw();
  // endGame() puede ejecutarse dentro de este mismo frame: no hay que pedir otro
  if (!gameOver) animId = requestAnimationFrame(loop);
}

// Deja el tablero y los marcadores de una partida a cero, sin arrancar el bucle
function resetGame() {
  cancelAnimationFrame(animId);
  board = createBoard();
  resetFx();
  score = 0;
  lines = 0;
  level = 1;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropAccum = 0;
  startBest = best;
  next = randomPiece();
  spawn();
}

// Empieza a jugar el turno actual (también lo repite, si se reinicia desde la pausa)
function init() {
  waiting = false;
  resetGame();
  lastTime = performance.now();
  updateHUD();
  overlay.classList.add('hidden');
  animId = requestAnimationFrame(loop);
}

// Muestra a quién le toca (o el campeón) y espera
function prepareTurn() {
  waiting = true;
  resetGame();
  updateHUD();
  draw();
  if (tournamentOver()) {
    showChampion();
    return;
  }
  const turn = turnOf(results.length);
  showOverlay(
    'ready',
    PLAYERS[turn.player].toUpperCase(),
    `Tu turno · ${roundLabel(turn.round)}`,
    '',
    'Pulsa Enter para empezar',
    'Empezar'
  );
}

function startTurn() {
  if (!tournamentOver()) init();
}

function newTournament() {
  if (!tournamentOver() && !confirmNew) {
    confirmNew = true;
    newBtn.textContent = '¿Borrar puntajes?';
    return;
  }
  results = [];
  saveResults();
  prepareTurn();
}

// ============================================================
//  Entrada
// ============================================================

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP') { togglePause(); return; }
  if (e.code === 'Enter') {
    // con un botón enfocado, Enter ya lo pulsa el navegador
    if ((waiting || gameOver) && !e.repeat && e.target.tagName !== 'BUTTON') startTurn();
    return;
  }
  if (paused || gameOver || waiting) return;
  switch (e.code) {
    case 'ArrowLeft':
      e.preventDefault();
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      e.preventDefault();
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      e.preventDefault();
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      e.preventDefault();
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', () => {
  restartBtn.blur();
  startTurn();
});

newBtn.addEventListener('click', () => {
  newBtn.blur();
  newTournament();
});

resumeBtn.addEventListener('click', () => {
  resumeBtn.blur();
  togglePause();
});

window.addEventListener('pagehide', saveBest);

// ============================================================
//  Tema, decoración y arranque
// ============================================================

function applyTheme(name) {
  document.documentElement.dataset.theme = name;
  const css = getComputedStyle(document.documentElement);
  const get = key => css.getPropertyValue(key).trim();
  theme.light = name === 'light';
  theme.grid = get('--grid');
  theme.cellAlt = get('--cell-alt');
  theme.boardTop = get('--board-top');
  theme.boardBottom = get('--board-bottom');
  theme.glow = parseFloat(get('--glow')) || 0.5;
  theme.flash = get('--flash');
  theme.accent = get('--accent');
  theme.danger = get('--danger');
  themeBtn.textContent = name === 'light' ? '☾ Modo oscuro' : '☀ Modo claro';
  spriteCache.clear(); // el halo depende del tema
  if (canvas.width) buildBoardBg();
  // el bucle no repinta en pausa / game over
  if (current && next) { draw(); drawNext(); }
}

themeBtn.addEventListener('click', () => {
  applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  themeBtn.blur(); // que Space/flechas no activen el botón
});

let resizeQueued = false;
window.addEventListener('resize', () => {
  if (resizeQueued) return;
  resizeQueued = true;
  requestAnimationFrame(() => {
    resizeQueued = false;
    fitCanvas();
    if (current && next) { draw(); drawNext(); }
  });
});

// Piezas decorativas que caen despacio detrás del juego (solo CSS, sin bucle propio)
function buildBackground() {
  const host = document.getElementById('bg-pieces');
  const rnd = (min, max) => min + Math.random() * (max - min);
  for (let i = 0; i < 14; i++) {
    const type = Math.floor(Math.random() * 7) + 1;
    const dur = rnd(28, 58);
    const el = document.createElement('span');
    el.className = 'bg-piece';
    el.style.cssText =
      `--x:${rnd(0, 96).toFixed(1)}%;--s:${rnd(16, 38).toFixed(0)}px;--c:var(--c${type});` +
      `--o:${rnd(0.07, 0.16).toFixed(2)};--d:${dur.toFixed(1)}s;--delay:-${rnd(0, dur).toFixed(1)}s;` +
      `--dx:${rnd(-90, 90).toFixed(0)}px;--r0:${rnd(-40, 40).toFixed(0)}deg;--r1:${rnd(-200, 200).toFixed(0)}deg;`;
    let first = null;
    const shadows = [];
    eachCell(PIECES[type], (r, c) => {
      if (!first) { first = { r, c }; return; }
      shadows.push(`calc(var(--s) * ${((c - first.c) * 1.12).toFixed(2)}) calc(var(--s) * ${((r - first.r) * 1.12).toFixed(2)}) 0 0 var(--c)`);
    });
    el.style.boxShadow = shadows.join(',');
    host.appendChild(el);
  }
}

buildBackground();
applyTheme('dark');
fitCanvas();
prepareTurn();
