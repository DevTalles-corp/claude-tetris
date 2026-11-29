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

const T_TYPE = 3;

const LINE_SCORES = [0, 100, 300, 500, 800];
const TSPIN_SCORES = [400, 800, 1200, 1600];   // T-spin sin líneas, single, double, triple
const PC_SCORES = [0, 800, 1200, 1800, 2000];  // bonus extra por Perfect Clear
const B2B_FACTOR = 1.5;                         // Tetris / T-spin consecutivos
const LINE_NAMES = ['', 'SINGLE', 'DOUBLE', 'TRIPLE', 'TETRIS'];

const BANNER_MS = 1400;
const FLASH_MS = 300;
const PARTICLE_MS = 900;
const WILD_MS = 500;

// ---- Power-ups ----
const POWERUP_EVERY = 5;        // cada N líneas la siguiente pieza trae un power-up
const FREEZE_MS = 5000;
const POWER_BLOCK_POINTS = 10;  // × nivel por cada bloque destruido (Bomba / Tinte)
const POWERS = ['bomb', 'ray', 'tint', 'gravity', 'freeze'];
const POWER_INFO = {
  bomb:    { name: 'BOMBA',     icon: '💣', color: '#ff7043' },
  ray:     { name: 'RAYO',      icon: '⚡', color: '#fff176' },
  tint:    { name: 'TINTE',     icon: '🎨', color: '#f06292' },
  gravity: { name: 'GRAVEDAD',  icon: '🌀', color: '#9575cd' },
  freeze:  { name: 'CONGELAR',  icon: '❄', color: '#81d4fa' },
};

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const comboEl = document.getElementById('combo');
const b2bEl = document.getElementById('b2b');
const powerEl = document.getElementById('power-info');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const themeBtn = document.getElementById('theme-btn');
const THEME_KEY = 'tetris-theme';
let gridColor = '#22222e';

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
// Combo / bonus
let combo, b2b, lastRotate;
// Power-ups
let powerPending, freezeMs;
// Efectos visuales
let banner, flashes, particles, shake, wildFx;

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
      lastRotate = true;
      return;
    }
  }
}

// ---- T-spin (regla de las 3 esquinas) ----
function cellBlocked(x, y) {
  if (x < 0 || x >= COLS || y >= ROWS) return true; // paredes y suelo cuentan
  if (y < 0) return false;
  return board[y][x] !== 0;
}

function isTSpin() {
  if (current.type !== T_TYPE || !lastRotate) return false;
  const { x, y } = current; // la T vive en una matriz 3×3; su centro es (x+1, y+1)
  const corners = [[x, y], [x + 2, y], [x, y + 2], [x + 2, y + 2]];
  return corners.filter(([cx, cy]) => cellBlocked(cx, cy)).length >= 3;
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines(tspin) {
  const fullRows = [];
  for (let r = 0; r < ROWS; r++)
    if (board[r].every(v => v !== 0)) fullRows.push(r);
  const n = fullRows.length;

  if (!n) {
    combo = 0; // una pieza fijada sin limpiar rompe el combo (pero no el B2B)
    if (tspin) {
      const pts = TSPIN_SCORES[0] * level;
      score += pts;
      showBanner([{ text: 'T-SPIN', color: COLORS[T_TYPE], size: 30 }, { text: `+${pts}`, color: '#fff', size: 20 }]);
      sfx.tspin(0);
    }
    updateHUD();
    return;
  }

  spawnClearEffects(fullRows);
  board = board.filter(row => !row.every(v => v !== 0));
  while (board.length < ROWS) board.unshift(new Array(COLS).fill(0));

  combo++;
  const difficult = n === 4 || tspin;
  const b2bBonus = difficult && b2b;
  let base = tspin ? TSPIN_SCORES[n] : LINE_SCORES[n];
  if (b2bBonus) base *= B2B_FACTOR;
  let points = Math.round(base * level * combo);
  const perfect = board.every(row => row.every(v => v === 0));
  if (perfect) points += PC_SCORES[n] * level;
  b2b = difficult; // un clear "fácil" (1–3 líneas sin T-spin) rompe la cadena B2B

  score += points;
  if (Math.floor((lines + n) / POWERUP_EVERY) > Math.floor(lines / POWERUP_EVERY)) powerPending = true;
  lines += n;
  level = Math.floor(lines / 10) + 1;
  dropInterval = Math.max(100, 1000 - (level - 1) * 90);

  // Texto del banner
  const msg = [];
  if (b2bBonus) msg.push({ text: 'BACK-TO-BACK', color: '#ff8a65', size: 18 });
  if (tspin) msg.push({ text: `T-SPIN ${LINE_NAMES[n]}`, color: COLORS[T_TYPE], size: 28 });
  else if (n === 4) msg.push({ text: 'TETRIS', color: COLORS[1], size: 34 });
  else msg.push({ text: LINE_NAMES[n], color: '#e0e0e0', size: 22 });
  if (combo >= 2) msg.push({ text: `COMBO x${combo}`, color: '#ffd54f', size: 22 + Math.min(combo, 8) * 2 });
  if (perfect) msg.push({ text: 'PERFECT CLEAR', color: '#f06292', size: 26 });
  msg.push({ text: `+${points.toLocaleString()}`, color: '#fff', size: 20 });
  showBanner(msg);

  // Sacudida proporcional a la jugada
  if (perfect) startShake(8, 500);
  else if (n === 4 || tspin) startShake(5, 300);
  else if (combo >= 3) startShake(2 + Math.min(combo, 6) * 0.5, 200);

  // Sonido
  if (perfect) sfx.perfect();
  else if (tspin) sfx.tspin(n);
  else if (n === 4) sfx.tetris();
  else sfx.clear(n);
  if (combo >= 2) sfx.combo(combo);
  if (b2bBonus) sfx.b2b();

  updateHUD();
  pulse(comboEl);
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  if (gy > current.y) lastRotate = false;
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    lastRotate = false;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  const tspin = isTSpin(); // comprobar antes de fijar
  merge();
  if (current.power) applyPower(current); // muta el tablero antes de contar líneas
  clearLines(tspin);
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  if (powerPending) {
    next.power = POWERS[Math.floor(Math.random() * POWERS.length)];
    powerPending = false;
  }
  lastRotate = false;
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
  updateHUD();
}

// ---- Power-ups ----
function pieceCells(piece) {
  const cells = [];
  for (let r = 0; r < piece.shape.length; r++)
    for (let c = 0; c < piece.shape[r].length; c++)
      if (piece.shape[r][c]) cells.push({ x: piece.x + c, y: piece.y + r });
  return cells;
}

function pieceCenter(cells) {
  const cx = cells.reduce((s, p) => s + p.x, 0) / cells.length;
  const cy = cells.reduce((s, p) => s + p.y, 0) / cells.length;
  return { cx, cy };
}

// Los bloques de cada columna caen al fondo eliminando huecos
function compactColumns() {
  for (let c = 0; c < COLS; c++) {
    const stack = [];
    for (let r = ROWS - 1; r >= 0; r--) if (board[r][c]) stack.push(board[r][c]);
    for (let r = ROWS - 1, i = 0; r >= 0; r--, i++) board[r][c] = stack[i] || 0;
  }
}

// Borra las celdas indicadas (con partículas) y devuelve cuántos bloques destruyó
function destroyCells(cells) {
  const hit = cells.filter(({ x, y }) => x >= 0 && x < COLS && y >= 0 && y < ROWS && board[y][x]);
  burstCells(hit.map(({ x, y }) => ({ x, y, color: COLORS[board[y][x]] })));
  for (const { x, y } of hit) board[y][x] = 0;
  return hit.length;
}

function applyPower(piece) {
  const info = POWER_INFO[piece.power];
  const cells = pieceCells(piece);
  let destroyed = 0;

  switch (piece.power) {
    case 'bomb': {
      const { cx, cy } = pieceCenter(cells);
      const bx = Math.round(cx), by = Math.round(cy);
      const area = [];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) area.push({ x: bx + dx, y: by + dy });
      destroyed = destroyCells(area);
      startShake(9, 450);
      sfx.bomb();
      break;
    }
    case 'ray': {
      const row = Math.max(...cells.map(p => p.y).filter(y => y >= 0 && y < ROWS));
      if (Number.isFinite(row)) board[row].fill(piece.type); // clearLines la cuenta como línea
      startShake(3, 200);
      sfx.ray();
      break;
    }
    case 'tint': {
      const counts = new Array(COLORS.length).fill(0);
      for (const row of board) for (const v of row) if (v) counts[v]++;
      const color = counts.indexOf(Math.max(...counts));
      const now = performance.now();
      const targets = [];
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
          if (board[r][c] === color) targets.push({ x: c, y: r });
      wildFx = targets.map(p => ({ ...p, born: now }));
      destroyed = destroyCells(targets);
      compactColumns();
      sfx.tint();
      break;
    }
    case 'gravity':
      compactColumns();
      startShake(4, 300);
      sfx.gravity();
      break;
    case 'freeze':
      freezeMs = FREEZE_MS;
      sfx.freeze();
      break;
  }

  const msg = [{ text: `${info.icon} ${info.name}`, color: info.color, size: 28 }];
  if (destroyed) {
    const pts = destroyed * POWER_BLOCK_POINTS * level;
    score += pts;
    msg.push({ text: `+${pts.toLocaleString()}`, color: '#fff', size: 18 });
  }
  showBanner(msg);
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
  comboEl.textContent = combo >= 2 ? `x${combo}` : '—';
  comboEl.classList.toggle('active', combo >= 2);
  b2bEl.classList.toggle('hidden', !b2b);
  if (!next) return;
  let text, active = false;
  if (current && current.power) { const i = POWER_INFO[current.power]; text = `${i.icon} ${i.name}`; active = true; }
  else if (next.power) { const i = POWER_INFO[next.power]; text = `${i.icon} siguiente`; active = true; }
  else { const left = POWERUP_EVERY - (lines % POWERUP_EVERY); text = `en ${left} línea${left === 1 ? '' : 's'}`; }
  powerEl.textContent = text;
  powerEl.classList.toggle('active', active);
}

function pulse(el) {
  el.classList.remove('pulse');
  void el.offsetWidth; // forzar reflow para reiniciar la animación
  el.classList.add('pulse');
}

// ---- Efectos visuales ----
function showBanner(msgLines) {
  const now = performance.now();
  // si ya hay un banner de esta misma jugada (p. ej. power-up + líneas), se anexa
  if (banner && now - banner.born < 50) banner.lines.push(...msgLines);
  else banner = { lines: msgLines, born: now };
}

function burstCells(cells) {
  const now = performance.now();
  for (const { x, y, color } of cells) {
    particles.push({
      x: x * BLOCK + BLOCK / 2,
      y: y * BLOCK + BLOCK / 2,
      vx: (Math.random() - 0.5) * 0.5,
      vy: -Math.random() * 0.45 - 0.1,
      color,
      size: 3 + Math.random() * 4,
      born: now,
    });
  }
}

function startShake(mag, ms) {
  shake = { mag, until: performance.now() + ms, ms };
}

function spawnClearEffects(rows) {
  const now = performance.now();
  for (const r of rows) {
    flashes.push({ row: r, born: now });
    burstCells(board[r].map((v, c) => ({ x: c, y: r, color: COLORS[v] })));
  }
}

// Brillo + icono sobre una pieza con power-up.
// live = true en la pieza que cae (pulso animado y destellos); false en la vista previa (brillo fijo).
function drawPowerMark(context, piece, ox, oy, size, now, live) {
  const info = POWER_INFO[piece.power];
  const wave = live ? 0.5 + 0.5 * Math.sin(now / 140) : 1; // 0..1
  const cells = [];
  for (let r = 0; r < piece.shape.length; r++)
    for (let c = 0; c < piece.shape[r].length; c++)
      if (piece.shape[r][c]) cells.push([ox + c, oy + r]);
  const cx = (cells.reduce((s, p) => s + p[0], 0) / cells.length + 0.5) * size;
  const cy = (cells.reduce((s, p) => s + p[1], 0) / cells.length + 0.5) * size;

  context.save();
  context.shadowColor = info.color;

  // velo de color sobre los bloques
  context.fillStyle = info.color;
  context.globalAlpha = 0.18 + 0.22 * wave;
  for (const [x, y] of cells) context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);

  // borde luminoso
  context.strokeStyle = info.color;
  context.lineWidth = 3;
  context.shadowBlur = 12 + 12 * wave;
  context.globalAlpha = 0.75 + 0.25 * wave;
  for (const [x, y] of cells) context.strokeRect(x * size + 2.5, y * size + 2.5, size - 5, size - 5);

  // destellos alrededor de la pieza (solo en la que cae)
  if (live) {
    context.shadowBlur = 8;
    context.fillStyle = '#ffffff';
    const tick = Math.floor(now / 160);
    for (let i = 0; i < 5; i++) {
      const h = Math.sin((tick + i * 7.31) * 12.9898) * 43758.5453; // pseudoaleatorio estable por tick
      const rnd = h - Math.floor(h);
      const [x, y] = cells[Math.floor(rnd * cells.length)];
      const px = (x + ((rnd * 7.7) % 1)) * size;
      const py = (y + ((rnd * 13.3) % 1)) * size;
      const s = 2 + ((rnd * 31) % 1) * 3;
      context.globalAlpha = 0.5 + 0.5 * wave;
      context.fillRect(px - s, py - 0.75, s * 2, 1.5); // estrella de 4 puntas
      context.fillRect(px - 0.75, py - s, 1.5, s * 2);
    }
  }

  // icono con latido
  context.globalAlpha = 1;
  context.shadowBlur = 10;
  context.font = `${Math.round(size * (0.7 + 0.12 * wave))}px system-ui, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(info.icon, cx, cy);
  context.restore();
}

// Contorno de la sombra (ghost) con el color del power-up
function drawPowerGhost(piece, gy) {
  const info = POWER_INFO[piece.power];
  ctx.save();
  ctx.strokeStyle = info.color;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  for (let r = 0; r < piece.shape.length; r++)
    for (let c = 0; c < piece.shape[r].length; c++)
      if (piece.shape[r][c])
        ctx.strokeRect((piece.x + c) * BLOCK + 2.5, (gy + r) * BLOCK + 2.5, BLOCK - 5, BLOCK - 5);
  ctx.restore();
}

function drawEffects(now) {
  // comodines del Tinte: bloques blancos que se desvanecen
  wildFx = wildFx.filter(w => now - w.born < WILD_MS);
  for (const w of wildFx) {
    const t = (now - w.born) / WILD_MS;
    ctx.globalAlpha = 0.9 * (1 - t);
    ctx.fillStyle = `hsl(${(w.x * 36 + w.y * 18 + now / 3) % 360}, 90%, 75%)`;
    ctx.fillRect(w.x * BLOCK + 1, w.y * BLOCK + 1, BLOCK - 2, BLOCK - 2);
  }
  ctx.globalAlpha = 1;

  // congelación activa: velo azul + cuenta atrás
  if (freezeMs > 0) {
    ctx.fillStyle = 'rgba(129, 212, 250, 0.12)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = '800 20px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    const label = `❄ ${(freezeMs / 1000).toFixed(1)}s`;
    ctx.strokeText(label, canvas.width / 2, 10);
    ctx.fillStyle = POWER_INFO.freeze.color;
    ctx.fillText(label, canvas.width / 2, 10);
  }

  // destello de filas eliminadas
  flashes = flashes.filter(f => now - f.born < FLASH_MS);
  for (const f of flashes) {
    ctx.globalAlpha = 0.7 * (1 - (now - f.born) / FLASH_MS);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, f.row * BLOCK, COLS * BLOCK, BLOCK);
  }

  // partículas (posición analítica: x0 + v·t, y0 + v·t + ½·g·t²)
  particles = particles.filter(p => now - p.born < PARTICLE_MS);
  for (const p of particles) {
    const t = now - p.born;
    ctx.globalAlpha = 1 - t / PARTICLE_MS;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x + p.vx * t, p.y + p.vy * t + 0.0008 * t * t, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  // banner de texto
  if (banner) {
    const t = now - banner.born;
    if (t > BANNER_MS) { banner = null; return; }
    const k = t / BANNER_MS;
    const scale = t < 120 ? 0.6 + 0.4 * (t / 120) : 1;
    ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const totalH = banner.lines.reduce((h, l) => h + l.size + 6, 0);
    let y = canvas.height * 0.4 - totalH / 2 - k * 30;
    for (const l of banner.lines) {
      const size = Math.round(l.size * scale);
      y += (l.size + 6) / 2;
      ctx.font = `800 ${size}px system-ui, -apple-system, sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(l.text, canvas.width / 2, y);
      ctx.fillStyle = l.color;
      ctx.fillText(l.text, canvas.width / 2, y);
      y += (l.size + 6) / 2;
    }
    ctx.globalAlpha = 1;
  }
}

// ---- Sonido (Web Audio, sintetizado) ----
let audioCtx = null;
let muted = false;

function ensureAudio() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch (e) { audioCtx = null; }
}

function tone(freq, delay, dur, type = 'square', vol = 0.06, freqEnd) {
  if (!audioCtx || muted) return;
  const t0 = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

const semis = (base, s) => base * Math.pow(2, s / 12);

const sfx = {
  clear(n) {
    for (let i = 0; i < n; i++) tone(semis(392, i * 4), i * 0.05, 0.15);
  },
  tetris() {
    [0, 4, 7, 12].forEach((s, i) => tone(semis(523, s), i * 0.07, 0.22));
  },
  tspin(n) {
    tone(300, 0, 0.25, 'sawtooth', 0.05, 900);
    for (let i = 0; i < n; i++) tone(semis(660, i * 5), 0.15 + i * 0.07, 0.18, 'triangle', 0.08);
  },
  combo(c) {
    tone(semis(440, Math.min(c - 1, 12) * 2), 0.12, 0.12, 'triangle', 0.08);
  },
  b2b() {
    tone(1318, 0.25, 0.25, 'sine', 0.07);
    tone(1760, 0.32, 0.3, 'sine', 0.06);
  },
  perfect() {
    [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(semis(523, s), i * 0.08, 0.3, 'triangle', 0.08));
  },
  bomb() {
    tone(160, 0, 0.45, 'sawtooth', 0.09, 40);
    tone(90, 0.02, 0.5, 'square', 0.06, 30);
  },
  ray() {
    tone(2000, 0, 0.25, 'sawtooth', 0.05, 300);
  },
  tint() {
    [0, 3, 7, 10, 14].forEach((s, i) => tone(semis(587, s), i * 0.04, 0.15, 'sine', 0.07));
  },
  gravity() {
    tone(600, 0, 0.4, 'triangle', 0.08, 120);
  },
  freeze() {
    [24, 19, 12].forEach((s, i) => tone(semis(523, s), i * 0.09, 0.35, 'sine', 0.06));
  },
};

// ---- Render ----
function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const color = COLORS[colorIndex];
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  // highlight
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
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
  const now = performance.now();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  if (shake && now < shake.until) {
    const m = shake.mag * ((shake.until - now) / shake.ms);
    ctx.translate((Math.random() - 0.5) * 2 * m, (Math.random() - 0.5) * 2 * m);
  }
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
  if (current.power) drawPowerGhost(current, gy);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
  if (current.power) drawPowerMark(ctx, current, current.x, current.y, BLOCK, now, true);

  drawEffects(now);
  ctx.restore();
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
  if (next.power) drawPowerMark(nextCtx, next, offX, offY, NB, 0, false);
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
  if (freezeMs > 0) {
    freezeMs = Math.max(0, freezeMs - dt); // caída en pausa; soft/hard drop siguen activos
  } else {
    dropAccum += dt;
  }
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
      lastRotate = false;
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
  level = 1;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropAccum = 0;
  combo = 0;
  b2b = false;
  lastRotate = false;
  banner = null;
  flashes = [];
  particles = [];
  shake = null;
  wildFx = [];
  powerPending = false;
  freezeMs = 0;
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
  ensureAudio(); // el navegador exige un gesto del usuario para activar el audio
  if (e.code === 'KeyP') { togglePause(); return; }
  if (e.code === 'KeyM') { muted = !muted; return; }
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) { current.x--; lastRotate = false; }
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) { current.x++; lastRotate = false; }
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

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* sin almacenamiento */ }
  themeBtn.textContent = theme === 'dark' ? '☀ Modo claro' : '🌙 Modo oscuro';
  gridColor = getComputedStyle(document.documentElement).getPropertyValue('--grid').trim() || gridColor;
  if (current) draw(); // repintar si el juego está en pausa o terminado
}

themeBtn.addEventListener('click', () => {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  themeBtn.blur(); // no robar el foco al teclado (Espacio)
});

let savedTheme = null;
try { savedTheme = localStorage.getItem(THEME_KEY); } catch (e) { /* ignorar */ }

init();
applyTheme(savedTheme === 'light' ? 'light' : 'dark');
