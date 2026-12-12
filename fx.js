'use strict';

// Efectos visuales: textos flotantes, destello de filas limpiadas y sacudida del tablero.
const fx = {
  floaters: [],
  flashes: [],
  shake: 0,

  reset() {
    this.floaters = [];
    this.flashes = [];
    this.shake = 0;
  },

  text(text, y, color = '#ffffff') {
    // Los textos se apilan para que no se solapen.
    const stacked = this.floaters.filter(f => f.life > 0).length;
    this.floaters.push({ text, y: Math.max(40, y) - stacked * 22, life: 1400, max: 1400, color });
  },

  flash(rows) {
    for (const row of rows) this.flashes.push({ row, life: 350, max: 350 });
  },

  shakeFor(ms) {
    this.shake = Math.max(this.shake, ms);
  },

  update(dt) {
    for (const f of this.floaters) f.life -= dt;
    for (const f of this.flashes) f.life -= dt;
    this.floaters = this.floaters.filter(f => f.life > 0);
    this.flashes = this.flashes.filter(f => f.life > 0);
    this.shake = Math.max(0, this.shake - dt);
  },

  offset() {
    if (this.shake <= 0) return [0, 0];
    const m = Math.min(6, this.shake / 40);
    return [(Math.random() - 0.5) * 2 * m, (Math.random() - 0.5) * 2 * m];
  },

  drawFlashes(ctx) {
    for (const f of this.flashes) {
      ctx.globalAlpha = (f.life / f.max) * 0.85;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, f.row * BLOCK, COLS * BLOCK, BLOCK);
    }
    ctx.globalAlpha = 1;
  },

  drawTexts(ctx) {
    ctx.textAlign = 'center';
    ctx.font = '800 20px system-ui, sans-serif';
    for (const f of this.floaters) {
      const t = 1 - f.life / f.max;
      ctx.globalAlpha = Math.min(1, f.life / 400);
      ctx.fillStyle = '#000000';
      ctx.fillText(f.text, (COLS * BLOCK) / 2 + 1, f.y - t * 40 + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, (COLS * BLOCK) / 2, f.y - t * 40);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'start';
  },
};
