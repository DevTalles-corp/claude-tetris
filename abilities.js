'use strict';

// Habilidades cargables: la barra de energía se llena al limpiar líneas.
const ENERGY_MAX = 100;

const ABILITIES = [
  {
    name: 'Ver 5 siguientes',
    desc: 'Muestra la cola durante 30 s',
    use() { addTimer('peek', 30000); return true; },
  },
  {
    name: 'Intercambiar pieza',
    desc: 'Cambia la pieza actual por otra',
    use() {
      const types = [1, 2, 3, 4, 5, 6, 7].filter(t => t !== current.type);
      const p = makePiece({ type: types[Math.floor(Math.random() * types.length)] });
      if (collide(p.shape, p.x, p.y)) return false;
      current = p;
      return true;
    },
  },
  {
    name: 'Ralentizar',
    desc: 'Caída ×2.5 más lenta durante 10 s',
    use() { addTimer('slow', 10000); return true; },
  },
  {
    name: 'Deshacer',
    desc: 'Revierte la última colocación',
    use() { return undoLast(); },
  },
  {
    name: 'Hold extra',
    desc: 'Permite reservar otra vez este turno',
    use() { holdLocked = false; return true; },
  },
];

function renderAbilities() {
  abilityList.innerHTML = '';
  ABILITIES.forEach((a, i) => {
    const btn = document.createElement('button');
    btn.className = 'choice';
    btn.innerHTML = `<kbd>${i + 1}</kbd><span><b>${a.name}</b><small>${a.desc}</small></span>`;
    btn.addEventListener('click', () => useAbility(i));
    abilityList.appendChild(btn);
  });
}

function useAbility(i) {
  const ability = ABILITIES[i];
  if (!ability || !abilityOpen) return;
  if (!ability.use()) { sfx.play('error'); return; }
  energy = 0;
  abilityOpen = false;
  sfx.play('ability');
  hideOverlay();
  updateHUD();
  drawPreviews();
  resume();
}

function openAbilityMenu() {
  if (!running || paused || gameOver || abilityOpen || energy < ENERGY_MAX) return;
  abilityOpen = true;
  cancelAnimationFrame(animId);
  showOverlay('ability');
}

function closeAbilityMenu() {
  if (!abilityOpen) return;
  abilityOpen = false;
  hideOverlay();
  resume();
}
