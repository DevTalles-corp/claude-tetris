'use strict';

// Valores de celda: 1-7 piezas estándar, 8-12 piezas especiales, 13 comodín,
// 14 bloque fijo, 15 basura, 16-20 power-ups.
const WILD = 13;
const FIXED = 14;
const GARBAGE = 15;
const POWER_BASE = 16;

const POWERS = ['bomb', 'ray', 'tint', 'gravity', 'freeze'];
const POWER_ICONS = ['💣', '⚡', '🎨', '⬇', '❄'];
const POWER_NAMES = ['BOMBA', 'RAYO', 'TINTE', 'GRAVEDAD', 'CONGELAR'];

const COLORS = [
  null,
  '#4dd0e1', // 1 I - cyan
  '#ffd54f', // 2 O - yellow
  '#ba68c8', // 3 T - purple
  '#81c784', // 4 S - green
  '#e57373', // 5 Z - red
  '#7986cb', // 6 J - indigo
  '#ffb74d', // 7 L - orange
  '#4db6ac', // 8 + (pentominó)
  '#f06292', // 9 U (pentominó)
  '#aed581', // 10 Y (pentominó)
  '#fff176', // 11 single 1x1
  '#90a4ae', // 12 anillo 3x3
  '#eceff1', // 13 comodín
  '#37474f', // 14 fijo
  '#78909c', // 15 basura
  '#ff5252', // 16 bomba
  '#ffee58', // 17 rayo
  '#ec407a', // 18 tinte
  '#8d6e63', // 19 gravedad
  '#4fc3f7', // 20 congelar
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
  [[0,8,0],[8,8,8],[0,8,0]],                  // +
  [[9,0,9],[9,9,9],[0,0,0]],                  // U
  [[0,10,0,0],[10,10,10,10],[0,0,0,0],[0,0,0,0]], // Y
  [[11]],                                      // single
  [[12,12,12],[12,0,12],[12,12,12]],           // anillo 3x3
];

// Un "token" describe una pieza en la cola: { type, power }.
function makePiece(token) {
  const shape = token.power
    ? [[POWER_BASE + POWERS.indexOf(token.power)]]
    : PIECES[token.type].map(row => [...row]);
  return {
    type: token.type,
    power: token.power || null,
    shape,
    x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2),
    y: 0,
  };
}

function tokenOf(piece) {
  return { type: piece.type, power: piece.power };
}

function powerToken(power) {
  return { type: 0, power: power || POWERS[Math.floor(Math.random() * POWERS.length)] };
}

// ---- Cola con bolsa de 7 ----
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function refillQueue() {
  const bag = shuffle([1, 2, 3, 4, 5, 6, 7]);
  for (const type of bag) {
    let t = type;
    if (level >= 3 && Math.random() < 0.08) t = 8 + Math.floor(Math.random() * 3);
    else if (level >= 5 && Math.random() < 0.02) t = 12;
    queue.push({ type: t, power: null });
  }
}

function ensureQueue(n = 8) {
  while (queue.length < n) refillQueue();
}

// Inserta una pieza especial detrás de la que ya se muestra como "siguiente".
function injectToken(token) {
  ensureQueue();
  queue.splice(1, 0, token);
}
