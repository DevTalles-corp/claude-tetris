'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const LINE_SCORES = [0, 100, 300, 500, 800];
const TSPIN_SCORES = [400, 800, 1200, 1600]; // 0, 1, 2, 3 líneas
const POWER_EVERY = 8; // líneas entre power-ups
const DEBUG = new URLSearchParams(location.search).has('debug');

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const holdCanvas = document.getElementById('hold-canvas');
const holdCtx = holdCanvas.getContext('2d');
const peekCanvas = document.getElementById('peek-canvas');
const peekCtx = peekCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const comboEl = document.getElementById('combo');
const energyFill = document.getElementById('energy-fill');
const energyText = document.getElementById('energy-text');
const timerSection = document.getElementById('timer-section');
const timerEl = document.getElementById('timer');
const statusEl = document.getElementById('status');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const modeList = document.getElementById('mode-list');
const abilityList = document.getElementById('ability-list');
const restartBtn = document.getElementById('restart-btn');
const menuBtn = document.getElementById('menu-btn');

let board, current, queue, holdToken, holdLocked;
let score, lines, level, combo, b2b, energy, nextPowerAt, snapshot, lastAction;
let paused, gameOver, running, abilityOpen;
let lastTime, dropAccum, dropInterval, animId, elapsed, revealUntil;
let mode, modeId = 'classic';
const timers = {};

// ---------- Utilidades ----------
const themeBtn = document.getElementById('theme-toggle');
let gridColor = '#22222e';
let blockShine = 'rgba(255,255,255,0.12)';

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function addTimer(name, ms) { timers[name] = ms; }

function tickTimers(dt) {
  for (const k of Object.keys(timers)) {
    timers[k] -= dt;
    if (timers[k] <= 0) delete timers[k];
  }
}

function effectiveDropInterval() {
  return dropInterval * (timers.slow ? 2.5 : 1);
}

function setLevelFromLines() {
  level = Math.floor(lines / 10) + 1;
  dropInterval = Math.max(100, 1000 - (level - 1) * 90);
}

// ---------- Colisión y rotación ----------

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

function rotateCCW(shape) {
  return rotateCW(rotateCW(rotateCW(shape)));
}

function tryRotate() {
  const dir = mode.rotateDir ? mode.rotateDir(level) : 1;
  const rotated = dir < 0 ? rotateCCW(current.shape) : rotateCW(current.shape);
  // Pares [dx, dy]: primero kicks horizontales, luego los mismos desplazados hacia arriba
  // (dy negativo) para casos con bloques apilados junto a la pared.
  const kicks = [
    [0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0],
    [0, -1], [-1, -1], [1, -1], [-2, -1], [2, -1],
    [0, -2], [-1, -2], [1, -2], [-2, -2], [2, -2],
  ];
  for (const [dx, dy] of kicks) {
    if (!collide(rotated, current.x + dx, current.y + dy)) {
      current.shape = rotated;
      current.x += dx;
      current.y += dy;
      lastAction = 'rotate';
      return;
    }
  }
}

function move(dx) {
  if (!collide(current.shape, current.x + dx, current.y)) {
    current.x += dx;
    lastAction = 'move';
  }
}

// ---------- Bloqueo de piezas ----------

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c]) {
        const by = current.y + r;
        if (by >= 0) board[by][current.x + c] = current.shape[r][c];
      }
}

// T-spin de 3 esquinas: se evalúa antes de fusionar la pieza.
function detectTSpin() {
  if (current.type !== 3 || current.power || lastAction !== 'rotate') return false;
  const corners = [[0, 0], [2, 0], [0, 2], [2, 2]];
  let filled = 0;
  for (const [cx, cy] of corners) {
    const x = current.x + cx, y = current.y + cy;
    if (x < 0 || x >= COLS || y >= ROWS || (y >= 0 && board[y][x])) filled++;
  }
  return filled >= 3;
}

// Devuelve cuántas celdas se destruyeron.
function applyPowerUp(piece) {
  const px = piece.x, py = piece.y;
  let destroyed = 0;
  const wipe = (r, c) => {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;
    const v = board[r][c];
    if (v && v !== FIXED) { board[r][c] = 0; destroyed++; }
  };
  switch (piece.power) {
    case 'bomb':
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) wipe(py + dy, px + dx);
      break;
    case 'ray':
      for (let c = 0; c < COLS; c++) wipe(py, c);
      for (let r = 0; r < ROWS; r++) wipe(r, px);
      break;
    case 'tint': {
      const target = py + 1 < ROWS ? board[py + 1][px] : 0;
      if (target >= 1 && target <= 12) {
        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++)
            if (board[r][c] === target) { board[r][c] = WILD; destroyed++; }
      }
      break;
    }
    case 'gravity':
      applyGravity();
      break;
    case 'freeze':
      addTimer('freeze', 5000);
      break;
  }
  fx.text(POWER_NAMES[POWERS.indexOf(piece.power)], py * BLOCK, COLORS[POWER_BASE + POWERS.indexOf(piece.power)]);
  if (piece.power === 'bomb' || piece.power === 'ray') fx.shakeFor(250);
  sfx.play('power');
  return piece.power === 'tint' ? 0 : destroyed;
}

// Cada bloque cae hasta apoyarse; los bloques fijos no se mueven.
function applyGravity() {
  for (let c = 0; c < COLS; c++) {
    for (let r = ROWS - 2; r >= 0; r--) {
      const v = board[r][c];
      if (!v || v === FIXED) continue;
      let nr = r;
      while (nr + 1 < ROWS && board[nr + 1][c] === 0) nr++;
      if (nr !== r) { board[nr][c] = v; board[r][c] = 0; }
    }
  }
}

function clearLines() {
  const rows = [];
  for (let r = 0; r < ROWS; r++) if (board[r].every(v => v !== 0)) rows.push(r);
  let wild = 0;
  if (rows.length) {
    // Los comodines en filas adyacentes a una línea limpiada también se destruyen.
    const adjacent = new Set();
    for (const r of rows)
      for (const a of [r - 1, r + 1])
        if (a >= 0 && a < ROWS && !rows.includes(a)) adjacent.add(a);
    for (const a of adjacent)
      for (let c = 0; c < COLS; c++)
        if (board[a][c] === WILD) { board[a][c] = 0; wild++; }
    board = board.filter((_, i) => !rows.includes(i));
    while (board.length < ROWS) board.unshift(new Array(COLS).fill(0));
  }
  return { count: rows.length, rows, wild };
}

// Puntuación centralizada. Devuelve las etiquetas a mostrar.
function scoreLock(res, tspin, destroyed) {
  const tags = [];
  let gained = destroyed * 50 + res.wild * 20;

  if (res.count > 0 || tspin) {
    let base = tspin ? TSPIN_SCORES[Math.min(res.count, 3)] : LINE_SCORES[res.count];
    if (tspin) tags.push(res.count ? `T-SPIN ${['', 'SINGLE', 'DOUBLE', 'TRIPLE'][Math.min(res.count, 3)]}` : 'T-SPIN');
    else if (res.count === 4) tags.push('TETRIS');
    else if (res.count > 0) tags.push(['', 'SINGLE', 'DOUBLE', 'TRIPLE'][res.count]);

    const hard = res.count === 4 || (tspin && res.count > 0);
    let mult = 1;
    if (res.count > 0) {
      mult = Math.min(5, combo + 1);
      if (hard && b2b) { base = Math.floor(base * 1.5); tags.push('B2B'); }
      if (mult > 1) tags.push(`COMBO x${mult}`);
      b2b = hard ? true : false;
    }
    gained += base * level * mult;
  }

  if (res.count > 0) {
    energy = Math.min(ENERGY_MAX, energy + res.count * 10 + combo * 5);
    combo++;
    lines += res.count;
    setLevelFromLines();
    if (res.count === 4) injectToken({ type: 11, power: null }); // recompensa: pieza 1x1
    while (lines >= nextPowerAt) {
      nextPowerAt += POWER_EVERY;
      injectToken(powerToken());
    }
  } else {
    combo = 0;
  }

  if (res.count > 0 && board.every(row => row.every(v => v === 0))) {
    gained += 3000 * level;
    tags.push('PERFECT CLEAR');
  }

  score += gained;
  return tags;
}

function takeSnapshot() {
  snapshot = {
    board: board.map(r => [...r]),
    score, lines, level, combo, b2b, nextPowerAt, holdLocked,
    queue: queue.map(t => ({ ...t })),
    hold: holdToken && { ...holdToken },
    token: tokenOf(current),
  };
}

function undoLast() {
  if (!snapshot) return false;
  board = snapshot.board.map(r => [...r]);
  ({ score, lines, level, combo, b2b, nextPowerAt, holdLocked } = snapshot);
  queue = snapshot.queue.map(t => ({ ...t }));
  holdToken = snapshot.hold && { ...snapshot.hold };
  setLevelFromLines();
  current = makePiece(snapshot.token);
  lastAction = null;
  dropAccum = 0;
  snapshot = null;
  return true;
}

function lockPiece() {
  takeSnapshot();
  const piece = current;
  const tspin = detectTSpin();
  let destroyed = 0;
  if (piece.power) destroyed = applyPowerUp(piece);
  else merge();

  const res = clearLines();
  const tags = scoreLock(res, tspin, destroyed);

  if (res.count > 0) {
    const midY = (res.rows.reduce((a, b) => a + b, 0) / res.rows.length) * BLOCK;
    fx.flash(res.rows);
    tags.forEach(t => fx.text(t, midY, t.startsWith('PERFECT') ? '#ffd54f' : t === 'TETRIS' ? '#4dd0e1' : '#ffffff'));
    if (res.count === 4 || tags.includes('PERFECT CLEAR')) fx.shakeFor(300);
    sfx.play(res.count === 4 ? 'tetris' : 'clear');
    if (combo > 1) sfx.play('combo', combo - 1);
    revealUntil = performance.now() + 1000;
  } else if (tags.length) {
    tags.forEach(t => fx.text(t, piece.y * BLOCK, '#ba68c8'));
    sfx.play('lock');
  } else if (!piece.power) {
    sfx.play('lock');
  }
  if (!piece.power) revealUntil = performance.now() + 1000;

  updateHUD();
  checkEnd();
  if (!gameOver) spawn();
}

function spawn() {
  ensureQueue();
  current = makePiece(queue.shift());
  ensureQueue();
  holdLocked = false;
  lastAction = null;
  dropAccum = 0;
  if (collide(current.shape, current.x, current.y)) endGame(false);
  drawPreviews();
}

// ---------- Hold ----------

function doHold() {
  if (holdLocked) { sfx.play('error'); return; }
  const incoming = holdToken;
  holdToken = tokenOf(current);
  if (incoming) {
    current = makePiece(incoming);
    lastAction = null;
    dropAccum = 0;
    if (collide(current.shape, current.x, current.y)) endGame(false);
  } else {
    spawn();
  }
  holdLocked = true;
  sfx.play('hold');
  drawPreviews();
}

// ---------- Movimiento ----------

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  if (gy !== current.y) lastAction = 'drop';
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    lastAction = 'move';
    score += 1;
  } else {
    lockPiece();
  }
}

// ---------- Dibujo ----------

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const px = x * size, py = y * size;
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = COLORS[colorIndex];
  context.fillRect(px + 1, py + 1, size - 2, size - 2);
  context.fillStyle = blockShine;
  context.fillRect(px + 1, py + 1, size - 2, Math.max(2, size / 7));

  if (colorIndex === FIXED) {
    context.strokeStyle = 'rgba(255,255,255,0.25)';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(px + 4, py + 4); context.lineTo(px + size - 4, py + size - 4);
    context.moveTo(px + size - 4, py + 4); context.lineTo(px + 4, py + size - 4);
    context.stroke();
  } else if (colorIndex === WILD) {
    context.fillStyle = 'rgba(122,162,247,0.35)';
    context.fillRect(px + 4, py + 4, size - 8, size - 8);
  } else if (colorIndex >= POWER_BASE) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 150);
    context.strokeStyle = `rgba(255,255,255,${0.4 + 0.6 * pulse})`;
    context.lineWidth = 2;
    context.strokeRect(px + 2, py + 2, size - 4, size - 4);
    context.font = `${Math.floor(size * 0.6)}px system-ui, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#000000';
    context.fillText(POWER_ICONS[colorIndex - POWER_BASE], px + size / 2, py + size / 2 + 1);
    context.textAlign = 'start';
    context.textBaseline = 'alphabetic';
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
  ctx.save();
  const [sx, sy] = fx.offset();
  ctx.translate(sx, sy);
  ctx.clearRect(-8, -8, canvas.width + 16, canvas.height + 16);
  drawGrid();

  if (board) {
    const hidden = mode.invisible && performance.now() > revealUntil && !gameOver;
    if (!hidden)
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
          drawBlock(ctx, c, r, board[r][c], BLOCK);
    fx.drawFlashes(ctx);
  }

  if (current) {
    const gy = ghostY();
    for (let r = 0; r < current.shape.length; r++)
      for (let c = 0; c < current.shape[r].length; c++)
        if (current.shape[r][c])
          drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

    for (let r = 0; r < current.shape.length; r++)
      for (let c = 0; c < current.shape[r].length; c++)
        drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
  }

  fx.drawTexts(ctx);
  ctx.restore();
}

// Dibuja un token centrado en una caja de `box` celdas con origen (ox, oy) en px.
function drawToken(context, token, cell, box, ox, oy) {
  if (!token) return;
  const shape = makePiece(token).shape;
  let minR = 99, maxR = -1, minC = 99, maxC = -1;
  shape.forEach((row, r) => row.forEach((v, c) => {
    if (!v) return;
    minR = Math.min(minR, r); maxR = Math.max(maxR, r);
    minC = Math.min(minC, c); maxC = Math.max(maxC, c);
  }));
  const w = maxC - minC + 1, h = maxR - minR + 1;
  context.save();
  context.translate(ox, oy);
  shape.forEach((row, r) => row.forEach((v, c) => {
    if (v) drawBlock(context, (box - w) / 2 + (c - minC), (box - h) / 2 + (r - minR), v, cell);
  }));
  context.restore();
}

function drawPreviews() {
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  holdCtx.clearRect(0, 0, holdCanvas.width, holdCanvas.height);
  peekCtx.clearRect(0, 0, peekCanvas.width, peekCanvas.height);
  if (!queue) return;
  drawToken(nextCtx, queue[0], 24, 5, 0, 0);
  drawToken(holdCtx, holdToken, 24, 5, 0, 0);
  holdCanvas.classList.toggle('hold-locked', !!holdLocked);
  for (let i = 0; i < 4; i++)
    drawToken(peekCtx, queue[i + 1], 12, 5, (i % 2) * 60, Math.floor(i / 2) * 60);
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
  comboEl.textContent = combo > 0 ? `x${Math.min(5, combo + 1)}` : '—';
  energyFill.style.width = `${(energy / ENERGY_MAX) * 100}%`;
  const ready = energy >= ENERGY_MAX;
  energyFill.classList.toggle('ready', ready);
  energyText.textContent = ready ? 'LISTA · pulsa E' : `${Math.floor(energy)}%`;

  const t = mode.hud ? mode.hud() : '';
  timerSection.classList.toggle('hidden', !t);
  timerEl.textContent = t;

  const st = [];
  if (timers.freeze) st.push(`❄ ${Math.ceil(timers.freeze / 1000)}s`);
  if (timers.slow) st.push(`🐢 ${Math.ceil(timers.slow / 1000)}s`);
  if (timers.peek) st.push(`👁 ${Math.ceil(timers.peek / 1000)}s`);
  statusEl.textContent = st.join('  ');
  peekCanvas.classList.toggle('hidden', !timers.peek);
}

// ---------- Overlay ----------

function showOverlay(kind) {
  overlay.classList.remove('hidden');
  modeList.classList.toggle('hidden', kind !== 'menu');
  abilityList.classList.toggle('hidden', kind !== 'ability');
  restartBtn.classList.toggle('hidden', kind === 'menu' || kind === 'ability');
  menuBtn.classList.toggle('hidden', kind === 'menu' || kind === 'ability');
  overlayScore.textContent = '';
  if (kind === 'menu') overlayTitle.textContent = 'TETRIS';
  if (kind === 'pause') overlayTitle.textContent = 'PAUSA';
  if (kind === 'ability') overlayTitle.textContent = 'HABILIDAD';
}

function hideOverlay() {
  overlay.classList.add('hidden');
}

function renderModeMenu() {
  modeList.innerHTML = '';
  for (const id of MODE_IDS) {
    const m = MODES[id];
    const best = loadBest(id);
    const extra = [];
    if (best.score) extra.push(`Mejor: ${best.score.toLocaleString()}`);
    if (best.time) extra.push(`Sprint: ${fmtTime(best.time)}`);
    const btn = document.createElement('button');
    btn.className = 'choice';
    btn.innerHTML = `<span><b>${m.name}</b><small>${m.desc}${extra.length ? ' · ' + extra.join(' · ') : ''}</small></span>`;
    btn.addEventListener('click', () => init(id));
    modeList.appendChild(btn);
  }
}

function showMenu() {
  running = false;
  cancelAnimationFrame(animId);
  renderModeMenu();
  showOverlay('menu');
}

// ---------- Bucle y estado ----------

function checkEnd() {
  if (gameOver) return;
  if (mode.isWin && mode.isWin()) endGame(true);
  else if (mode.isLose && mode.isLose()) endGame(false);
}

function endGame(won) {
  if (gameOver) return;
  gameOver = true;
  running = false;
  cancelAnimationFrame(animId);
  const { best, newRecord } = saveBest(modeId, won);
  overlayTitle.textContent = won ? '¡OBJETIVO CUMPLIDO!' : 'GAME OVER';
  overlayTitle.classList.toggle('win', won);
  const parts = [`Puntuación: ${score.toLocaleString()}`];
  if (modeId === 'sprint' && won) parts.push(`Tiempo: ${fmtTime(elapsed)}`);
  parts.push(newRecord ? '¡Nuevo récord!' : `Mejor: ${(best.score || 0).toLocaleString()}`);
  showOverlay('over');
  overlayTitle.textContent = won ? '¡OBJETIVO CUMPLIDO!' : 'GAME OVER';
  overlayScore.textContent = parts.join(' · ');
  sfx.play(won ? 'ability' : 'over');
  draw();
}

function togglePause() {
  if (gameOver || !running || abilityOpen) return;
  paused = !paused;
  if (paused) {
    cancelAnimationFrame(animId);
    showOverlay('pause');
  } else {
    hideOverlay();
    resume();
  }
}

function resume() {
  lastTime = performance.now();
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

function loop(ts) {
  const dt = Math.min(ts - lastTime, 100);
  lastTime = ts;
  elapsed += dt;
  tickTimers(dt);
  fx.update(dt);
  if (mode.onTick) mode.onTick(dt);

  if (!gameOver && !timers.freeze) {
    dropAccum += dt;
    if (dropAccum >= effectiveDropInterval()) {
      dropAccum = 0;
      if (!collide(current.shape, current.x, current.y + 1)) {
        current.y++;
        lastAction = 'move';
      } else {
        lockPiece();
      }
    }
  }
  checkEnd();
  updateHUD();
  draw();
  if (running && !paused && !gameOver && !abilityOpen) animId = requestAnimationFrame(loop);
}

function init(id = modeId) {
  modeId = id;
  mode = MODES[id];
  board = createBoard();
  queue = [];
  holdToken = null;
  holdLocked = false;
  score = 0;
  lines = 0;
  combo = 0;
  b2b = false;
  energy = 0;
  nextPowerAt = POWER_EVERY;
  snapshot = null;
  lastAction = null;
  paused = false;
  gameOver = false;
  abilityOpen = false;
  running = true;
  elapsed = 0;
  revealUntil = 0;
  for (const k of Object.keys(timers)) delete timers[k];
  fx.reset();
  overlayTitle.classList.remove('win');
  setLevelFromLines();
  dropAccum = 0;
  if (mode.setup) mode.setup();
  spawn();
  updateHUD();
  hideOverlay();
  resume();
}

// ---------- Entrada ----------

function debugKey(e) {
  const f = /^F([1-8])$/.exec(e.code);
  if (!f) return false;
  e.preventDefault();
  const n = +f[1];
  if (n <= 5) injectToken(powerToken(POWERS[n - 1]));
  else if (n === 6) injectToken({ type: 8 + Math.floor(Math.random() * 3), power: null });
  else if (n === 7) energy = ENERGY_MAX;
  else if (n === 8) {
    // Perfect clear: dos filas casi llenas y una pieza O para cerrar el hueco central.
    board = createBoard();
    for (const r of [18, 19]) for (let c = 0; c < COLS; c++) if (c !== 4 && c !== 5) board[r][c] = 15;
    current = makePiece({ type: 2, power: null });
  }
  drawPreviews();
  updateHUD();
  return true;
}

document.addEventListener('keydown', e => {
  sfx.init();
  if (e.code === 'KeyM') { sfx.muted = !sfx.muted; return; }
  if (!running || gameOver) return;
  if (e.code === 'KeyP') { togglePause(); return; }
  if (abilityOpen) {
    const n = /^Digit([1-5])$/.exec(e.code);
    if (n) useAbility(+n[1] - 1);
    else if (e.code === 'KeyE' || e.code === 'Escape') closeAbilityMenu();
    return;
  }
  if (paused) return;
  if (DEBUG && debugKey(e)) return;
  switch (e.code) {
    case 'ArrowLeft':
      move(-1);
      break;
    case 'ArrowRight':
      move(1);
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
    case 'KeyC':
    case 'ShiftLeft':
    case 'ShiftRight':
      doHold();
      break;
    case 'KeyE':
      openAbilityMenu();
      break;
  }
  if (running && !gameOver) { updateHUD(); drawPreviews(); }
});

restartBtn.addEventListener('click', () => init(modeId));
menuBtn.addEventListener('click', showMenu);

mode = MODES.classic;
renderAbilities();
showMenu();
draw();

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('theme', theme); } catch (e) { /* sin persistencia */ }
  themeBtn.textContent = theme === 'dark' ? '☀️' : '🌙';
  const styles = getComputedStyle(document.documentElement);
  gridColor = styles.getPropertyValue('--grid').trim();
  blockShine = styles.getPropertyValue('--block-shine').trim();
  if (current) { draw(); drawPreviews(); } // repinta aunque esté en pausa
}

themeBtn.addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme === 'dark';
  applyTheme(dark ? 'light' : 'dark');
  themeBtn.blur();
});

let savedTheme = 'dark';
try { savedTheme = localStorage.getItem('theme') === 'light' ? 'light' : 'dark'; } catch (e) {}
applyTheme(savedTheme);

