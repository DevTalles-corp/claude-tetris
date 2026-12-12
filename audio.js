'use strict';

// Efectos de sonido sintetizados con WebAudio (sin assets). Tecla M para silenciar.
const sfx = {
  ctx: null,
  muted: false,

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      this.ctx = null;
    }
  },

  tone(freq, dur, type = 'square', vol = 0.04, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur);
  },

  play(name, n = 0) {
    switch (name) {
      case 'lock':    this.tone(110, 0.08, 'triangle', 0.06); break;
      case 'hold':    this.tone(330, 0.07); this.tone(440, 0.07, 'square', 0.04, 0.06); break;
      case 'clear':   this.tone(440, 0.1); this.tone(554, 0.1, 'square', 0.04, 0.08); break;
      case 'tetris':  [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.15, 'square', 0.05, i * 0.07)); break;
      case 'combo':   this.tone(500 + 70 * n, 0.12, 'sawtooth', 0.04); break;
      case 'power':   [200, 400, 800].forEach((f, i) => this.tone(f, 0.12, 'sawtooth', 0.05, i * 0.05)); break;
      case 'ability': [392, 523, 659].forEach((f, i) => this.tone(f, 0.1, 'triangle', 0.06, i * 0.06)); break;
      case 'error':   this.tone(120, 0.15, 'sawtooth', 0.05); break;
      case 'over':    [300, 220, 160].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.06, i * 0.15)); break;
    }
  },
};
