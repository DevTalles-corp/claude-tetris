'use strict';

// Menú de pausa. Se carga antes de game.js; usa globals de game.js solo en tiempo de ejecución.
let startLevel = 1; // elegido en el menú (próxima partida)
let gameStartLevel = 1; // nivel base de la partida en curso

const pauseMenu = document.getElementById('pause-menu');
const pauseMain = document.getElementById('pause-main');
const pauseControls = document.getElementById('pause-controls');
const pauseLevelSel = document.getElementById('pause-start-level');
let pauseOpen = false;
let pauseIgnoreUntil = 0;

for (let i = 1; i <= 10; i++) pauseLevelSel.add(new Option(i, i));

function showPauseView(controls) {
  pauseMain.classList.toggle('hidden', controls);
  pauseControls.classList.toggle('hidden', !controls);
  (controls ? document.getElementById('pause-back') : document.getElementById('pause-resume')).focus();
}

function openPauseMenu() {
  if (pauseOpen || gameOver || paused) return;
  togglePause(); // pausa el bucle (muestra #overlay)
  overlay.classList.add('hidden');
  pauseOpen = true;
  pauseLevelSel.value = startLevel;
  pauseMenu.classList.remove('hidden');
  showPauseView(false);
}

function closePauseMenu() {
  pauseOpen = false;
  pauseMenu.classList.add('hidden');
  if (document.activeElement) document.activeElement.blur();
  pauseIgnoreUntil = performance.now() + 200; // ignora teclas colándose al volver
}

function resumeGame() {
  if (!pauseOpen) return;
  closePauseMenu();
  togglePause(); // reanuda
  overlay.classList.add('hidden');
}

function restartFromMenu() {
  closePauseMenu();
  init();
}

document.getElementById('pause-resume').addEventListener('click', resumeGame);
document.getElementById('pause-restart').addEventListener('click', restartFromMenu);
document.getElementById('pause-controls-btn').addEventListener('click', () => showPauseView(true));
document.getElementById('pause-back').addEventListener('click', () => showPauseView(false));
pauseLevelSel.addEventListener('change', () => { startLevel = parseInt(pauseLevelSel.value, 10) || 1; });

// Captura (registrado antes que el de game.js): bloquea el input del juego con el menú abierto.
document.addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (pauseOpen) {
      if (e.code === 'Escape' && !pauseControls.classList.contains('hidden')) showPauseView(false);
      else resumeGame();
    } else if (!gameOver && !paused) {
      openPauseMenu();
    }
    return;
  }
  if (pauseOpen || performance.now() < pauseIgnoreUntil) {
    e.stopImmediatePropagation();
    if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) e.preventDefault();
  }
}, true);
