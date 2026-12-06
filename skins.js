'use strict';

// Skins visuales. Cada skin = { nombre, colors, drawBlock, background, grid }.
// colors: índice 1–7 (mismo orden que PIECES). background/grid: color CSS o null (usa el tema).

function rectRedondeado(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

const SKINS = {
  retro: {
    nombre: 'Retro',
    colors: [null, '#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#90caf9', '#ffb74d'],
    background: null,
    grid: null,
    drawBlock(context, x, y, colorIndex, size, alpha) {
      context.globalAlpha = alpha ?? 1;
      context.fillStyle = this.colors[colorIndex];
      context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
      context.fillStyle = 'rgba(255,255,255,0.12)';
      context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
      context.globalAlpha = 1;
    },
  },

  neon: {
    nombre: 'Neon',
    colors: [null, '#00f0ff', '#fff200', '#d400ff', '#39ff14', '#ff1744', '#2979ff', '#ff9100'],
    background: '#000000',
    grid: '#16162a',
    drawBlock(context, x, y, colorIndex, size, alpha) {
      const color = this.colors[colorIndex];
      const px = x * size + 3, py = y * size + 3, s = size - 6;
      context.globalAlpha = alpha ?? 1;
      context.shadowColor = color;
      context.shadowBlur = 12;
      context.fillStyle = color + '40'; // relleno translúcido
      context.fillRect(px, py, s, s);
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.strokeRect(px, py, s, s);
      context.shadowBlur = 0;
      context.shadowColor = 'transparent';
      context.globalAlpha = 1;
    },
  },

  pastel: {
    nombre: 'Pastel',
    colors: [null, '#a8e6ef', '#fff3b0', '#d9b8f0', '#b8e8c0', '#f7b6b6', '#b5d3f5', '#fcd5a5'],
    background: null,
    grid: null,
    drawBlock(context, x, y, colorIndex, size, alpha) {
      const px = x * size + 2, py = y * size + 2, s = size - 4;
      context.globalAlpha = alpha ?? 1;
      rectRedondeado(context, px, py, s, s, 8);
      context.fillStyle = this.colors[colorIndex];
      context.fill();
      context.strokeStyle = 'rgba(255,255,255,0.7)';
      context.lineWidth = 1.5;
      context.stroke();
      // brillo suave
      rectRedondeado(context, px + 4, py + 3, s - 8, 5, 2.5);
      context.fillStyle = 'rgba(255,255,255,0.45)';
      context.fill();
      context.globalAlpha = 1;
    },
  },

  pixel: {
    nombre: 'Pixel art',
    colors: [null, '#2bb5c8', '#f2b705', '#9c3fb8', '#43a047', '#d32f2f', '#4f86d6', '#ef8a00'],
    background: null,
    grid: null,
    drawBlock(context, x, y, colorIndex, size, alpha) {
      const ox = x * size + 1, oy = y * size + 1, s = size - 2;
      const p = Math.floor(s / 7) || 1; // "píxel" de la textura
      context.globalAlpha = alpha ?? 1;
      context.fillStyle = this.colors[colorIndex];
      context.fillRect(ox, oy, s, s);
      // borde claro arriba/izquierda, oscuro abajo/derecha
      context.fillStyle = 'rgba(255,255,255,0.45)';
      context.fillRect(ox, oy, s, p);
      context.fillRect(ox, oy, p, s);
      context.fillStyle = 'rgba(0,0,0,0.35)';
      context.fillRect(ox, oy + s - p, s, p);
      context.fillRect(ox + s - p, oy, p, s);
      // patrón de tablero de ajedrez en el interior
      context.fillStyle = 'rgba(0,0,0,0.14)';
      for (let i = 1; i < 6; i++)
        for (let j = 1; j < 6; j++)
          if ((i + j) % 2 === 0) context.fillRect(ox + i * p, oy + j * p, p, p);
      // destello de píxel
      context.fillStyle = 'rgba(255,255,255,0.8)';
      context.fillRect(ox + 2 * p, oy + 2 * p, p, p);
      context.globalAlpha = 1;
    },
  },
};

const skinSelect = document.getElementById('skin-select');
let skinActual = SKINS.retro;

function aplicarSkin(clave, redibujar) {
  if (!SKINS[clave]) clave = 'retro';
  skinActual = SKINS[clave];
  document.documentElement.dataset.skin = clave;
  for (const cv of [canvas, nextCanvas])
    cv.style.background = skinActual.background || '';
  skinSelect.value = clave;
  try { localStorage.setItem('skin', clave); } catch (e) {}
  if (redibujar) { draw(); drawNext(); }
}

skinSelect.addEventListener('change', () => {
  aplicarSkin(skinSelect.value, true);
  skinSelect.blur(); // evita que flechas/Space manipulen el select
});
