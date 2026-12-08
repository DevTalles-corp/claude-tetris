'use strict';

/* =====================================================================
 * Sistema de Power-ups
 * ---------------------------------------------------------------------
 * Registro central de power-ups. Cada power-up es una definición
 * autocontenida (lógica + animación). Para añadir uno nuevo basta con
 * llamar a registerPowerUp({...}); game.js no necesita cambios.
 *
 * Contrato de una definición:
 *   id, name, icon, color, description   → identidad y UI
 *   weight      → peso relativo en la selección aleatoria
 *   bonus       → puntos base (se multiplican por el nivel)
 *   duration    → duración de la animación en ms
 *   apply(api)  → modifica el tablero; devuelve datos para la animación
 *                 api = { board, origin:{r,c}, rows, cols, rng, startFreeze(ms) }
 *   render(ctx, progress, data, helpers) → dibuja la animación (progress 0..1)
 *                 helpers = { block, colorOf(index), drawCell(col, row, colorIndex) }
 *   hiddenCells(data) (opcional) → claves "r,c" que el tablero no debe dibujar
 *                 mientras dura la animación (p. ej. bloques en caída)
 * ===================================================================== */

const POWERUP_CONFIG = {
  linesPerRoll: 2,        // cada N líneas eliminadas se hace una tirada
  spawnChance: 0.45,      // probabilidad de éxito de cada tirada
  cooldownPieces: 4,      // piezas mínimas entre la activación de un power-up y el siguiente
  maxPending: 1,          // nunca más de una pieza especial a la vez
  freezeDurationMs: 5000, // duración de CONGELAR
};

const WILDCARD = 8; // índice de color del bloque comodín

const POWERUP_REGISTRY = {};

function registerPowerUp(def) {
  if (!def || !def.id || typeof def.apply !== 'function') {
    throw new Error('registerPowerUp: definición inválida');
  }
  POWERUP_REGISTRY[def.id] = { weight: 1, bonus: 0, duration: 600, render: null, ...def };
}

function getPowerUp(id) {
  return POWERUP_REGISTRY[id] || null;
}

function pickWeightedPowerUp(rng = Math.random) {
  const defs = Object.values(POWERUP_REGISTRY).filter(d => d.weight > 0);
  const total = defs.reduce((sum, d) => sum + d.weight, 0);
  if (!total) return null;
  let roll = rng() * total;
  for (const def of defs) {
    roll -= def.weight;
    if (roll < 0) return def.id;
  }
  return defs[defs.length - 1].id;
}

/* ---------- Helpers compartidos ---------- */

// Vacía las celdas indicadas y devuelve las que realmente estaban ocupadas.
function clearCells(board, cells) {
  const destroyed = [];
  for (const { r, c } of cells) {
    if (r < 0 || r >= board.length || c < 0 || c >= board[r].length) continue;
    if (board[r][c]) {
      destroyed.push({ r, c, color: board[r][c] });
      board[r][c] = 0;
    }
  }
  return destroyed;
}

function cellCenter(r, c, block) {
  return { x: c * block + block / 2, y: r * block + block / 2 };
}

const WILDCARD_GRADIENT_STOPS = ['#ff6b6b', '#ffd54f', '#81c784', '#4dd0e1', '#ba68c8'];

/* ---------- A. BOMBA ---------- */
registerPowerUp({
  id: 'bomb',
  name: 'BOMBA',
  icon: '💣',
  color: '#ff7043',
  description: 'Destruye un área de 3×3',
  weight: 3,
  bonus: 150,
  duration: 650,
  apply({ board, origin, rows, cols }) {
    const cells = [];
    for (let r = Math.max(0, origin.r - 1); r <= Math.min(rows - 1, origin.r + 1); r++)
      for (let c = Math.max(0, origin.c - 1); c <= Math.min(cols - 1, origin.c + 1); c++)
        cells.push({ r, c });
    const destroyed = clearCells(board, cells);
    // partículas precalculadas para que la animación sea determinista por frame
    const particles = destroyed.flatMap(cell =>
      Array.from({ length: 6 }, () => ({
        r: cell.r, c: cell.c, color: cell.color,
        angle: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 1.4,
      }))
    );
    return { origin, area: cells, destroyed, particles };
  },
  render(ctx, p, data, { block, colorOf }) {
    const { x, y } = cellCenter(data.origin.r, data.origin.c, block);
    // destello del área 3×3
    ctx.fillStyle = `rgba(255,180,80,${0.55 * (1 - p)})`;
    for (const { r, c } of data.area) ctx.fillRect(c * block, r * block, block, block);
    // onda expansiva
    ctx.strokeStyle = `rgba(255,112,67,${1 - p})`;
    ctx.lineWidth = 4 * (1 - p) + 1;
    ctx.beginPath();
    ctx.arc(x, y, block * (0.3 + p * 2.4), 0, Math.PI * 2);
    ctx.stroke();
    // partículas
    for (const part of data.particles) {
      const start = cellCenter(part.r, part.c, block);
      const dist = p * block * 2 * part.speed;
      const size = Math.max(1, (block / 4) * (1 - p));
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = colorOf(part.color);
      ctx.fillRect(start.x + Math.cos(part.angle) * dist - size / 2,
                   start.y + Math.sin(part.angle) * dist - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  },
});

/* ---------- B. RAYO ---------- */
registerPowerUp({
  id: 'lightning',
  name: 'RAYO',
  icon: '⚡',
  color: '#fff176',
  description: 'Limpia una fila o columna completa',
  weight: 3,
  bonus: 200,
  duration: 700,
  apply({ board, origin, rows, cols, rng = Math.random }) {
    const orientation = rng() < 0.5 ? 'row' : 'col';
    const cells = orientation === 'row'
      ? Array.from({ length: cols }, (_, c) => ({ r: origin.r, c }))
      : Array.from({ length: rows }, (_, r) => ({ r, c: origin.c }));
    const destroyed = clearCells(board, cells);
    return { orientation, index: orientation === 'row' ? origin.r : origin.c, destroyed, rows, cols };
  },
  render(ctx, p, data, { block, colorOf }) {
    const flicker = Math.random() * 0.4 + 0.6;
    const alpha = (1 - p) * flicker;
    const isRow = data.orientation === 'row';
    const length = (isRow ? data.cols : data.rows) * block;
    const center = data.index * block + block / 2;
    // franja iluminada
    ctx.fillStyle = `rgba(255,241,118,${0.35 * alpha})`;
    if (isRow) ctx.fillRect(0, data.index * block, length, block);
    else ctx.fillRect(data.index * block, 0, block, length);
    // haz en zigzag (dos pasadas: halo y núcleo)
    const segments = 14;
    const points = [];
    for (let i = 0; i <= segments; i++) {
      const along = (length / segments) * i;
      const jitter = (Math.random() - 0.5) * block * 0.7;
      points.push(isRow ? [along, center + jitter] : [center + jitter, along]);
    }
    for (const [width, color] of [[6, `rgba(255,241,118,${alpha * 0.5})`], [2, `rgba(255,255,255,${alpha})`]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
    }
  },
});

/* ---------- C. TINTE ---------- */
registerPowerUp({
  id: 'tint',
  name: 'TINTE',
  icon: '🎨',
  color: '#ce93d8',
  description: 'Un color se convierte en comodín',
  weight: 2,
  bonus: 150,
  duration: 800,
  apply({ board, rng = Math.random }) {
    const present = new Set();
    for (const row of board)
      for (const v of row)
        if (v && v !== WILDCARD) present.add(v);
    if (!present.size) return { color: null, cells: [] };
    const palette = [...present];
    const color = palette[Math.floor(rng() * palette.length)];
    const cells = [];
    for (let r = 0; r < board.length; r++)
      for (let c = 0; c < board[r].length; c++)
        if (board[r][c] === color) {
          board[r][c] = WILDCARD;
          cells.push({ r, c });
        }
    return { color, cells };
  },
  render(ctx, p, data, { block, colorOf }) {
    // el color original se desvanece revelando el comodín, con un destello arcoíris
    for (const { r, c } of data.cells) {
      ctx.globalAlpha = Math.max(0, 1 - p * 1.6);
      ctx.fillStyle = colorOf(data.color);
      ctx.fillRect(c * block + 1, r * block + 1, block - 2, block - 2);
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
      ctx.strokeStyle = WILDCARD_GRADIENT_STOPS[Math.floor(p * 10 + r + c) % WILDCARD_GRADIENT_STOPS.length];
      ctx.lineWidth = 3;
      ctx.strokeRect(c * block + 2, r * block + 2, block - 4, block - 4);
    }
    ctx.globalAlpha = 1;
  },
});

/* ---------- D. GRAVEDAD ---------- */
registerPowerUp({
  id: 'gravity',
  name: 'GRAVEDAD',
  icon: '🌍',
  color: '#66bb6a',
  description: 'Compacta los huecos del tablero',
  weight: 2,
  bonus: 250,
  duration: 450,
  apply({ board, rows, cols }) {
    const moves = [];
    for (let c = 0; c < cols; c++) {
      let write = rows - 1; // siguiente fila libre desde abajo
      for (let r = rows - 1; r >= 0; r--) {
        const v = board[r][c];
        if (!v) continue;
        if (write !== r) {
          board[write][c] = v;
          board[r][c] = 0;
          moves.push({ c, fromR: r, toR: write, color: v });
        }
        write--;
      }
    }
    return { moves };
  },
  // celdas destino que game.js no debe dibujar mientras caen
  hiddenCells(data) {
    return data.moves.map(m => `${m.toR},${m.c}`);
  },
  render(ctx, p, data, { drawCell }) {
    const eased = p * p; // aceleración tipo caída
    for (const m of data.moves) {
      const y = m.fromR + (m.toR - m.fromR) * eased;
      drawCell(m.c, y, m.color);
    }
  },
});

/* ---------- E. CONGELAR ---------- */
registerPowerUp({
  id: 'freeze',
  name: 'CONGELAR',
  icon: '❄️',
  color: '#4fc3f7',
  description: 'Detiene la caída durante 5 s',
  weight: 2,
  bonus: 100,
  duration: 700,
  apply({ startFreeze, rows, cols }) {
    startFreeze(POWERUP_CONFIG.freezeDurationMs);
    return { rows, cols };
  },
  render(ctx, p, data, { block, colorOf }) {
    const w = data.cols * block, h = data.rows * block;
    ctx.fillStyle = `rgba(79,195,247,${0.3 * (1 - p)})`;
    ctx.fillRect(0, 0, w, h);
    // cristales de escarcha desde los bordes
    ctx.strokeStyle = `rgba(225,245,254,${1 - p})`;
    ctx.lineWidth = 2;
    const reach = block * 2.5 * Math.min(1, p * 2);
    for (let i = 0; i < 12; i++) {
      const x = (w / 11) * i;
      for (const [y0, dir] of [[0, 1], [h, -1]]) {
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.lineTo(x, y0 + dir * reach);
        ctx.moveTo(x - reach / 4, y0 + dir * reach * 0.5);
        ctx.lineTo(x, y0 + dir * reach * 0.7);
        ctx.lineTo(x + reach / 4, y0 + dir * reach * 0.5);
        ctx.stroke();
      }
    }
  },
});

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    POWERUP_CONFIG, WILDCARD, POWERUP_REGISTRY, registerPowerUp, getPowerUp,
    pickWeightedPowerUp, clearCells,
  };
}
