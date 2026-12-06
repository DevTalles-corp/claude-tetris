'use strict';

// Tabla de récords local (localStorage). Script global, se carga antes de game.js.
const RECORDS_KEY = 'tetris-records';
const RECORDS_MAX = 5;
const RECORDS_DEFAULT_NAME = 'JUGADOR';

function loadRecords() {
  const data = { top: [], bestCombo: 0, maxLines: 0 };
  try {
    const raw = JSON.parse(localStorage.getItem(RECORDS_KEY));
    if (raw && typeof raw === 'object') {
      if (Array.isArray(raw.top)) {
        data.top = raw.top
          .filter(e => e && typeof e.score === 'number' && isFinite(e.score))
          .map(e => ({ name: String(e.name || RECORDS_DEFAULT_NAME).slice(0, 12), score: e.score }))
          .sort((a, b) => b.score - a.score)
          .slice(0, RECORDS_MAX);
      }
      if (Number.isFinite(raw.bestCombo)) data.bestCombo = raw.bestCombo;
      if (Number.isFinite(raw.maxLines)) data.maxLines = raw.maxLines;
    }
  } catch (e) { /* localStorage no disponible o JSON corrupto */ }
  return data;
}

function saveRecords(data) {
  try { localStorage.setItem(RECORDS_KEY, JSON.stringify(data)); } catch (e) {}
}

// Posición (0-based) que ocuparía la puntuación en el top, o -1 si no entra.
function recordPosition(top, score) {
  if (!(score > 0)) return -1;
  const pos = top.filter(e => e.score >= score).length;
  return pos < RECORDS_MAX ? pos : -1;
}

function renderRecordsList(ol, entries, highlight) {
  ol.textContent = '';
  for (let i = 0; i < RECORDS_MAX; i++) {
    const li = document.createElement('li');
    const e = entries[i];
    const name = document.createElement('span');
    const sc = document.createElement('span');
    name.className = 'rec-name';
    sc.className = 'rec-score';
    name.textContent = e ? e.name : '—';
    sc.textContent = e ? e.score.toLocaleString() : '';
    if (i === highlight) li.className = 'current';
    li.append(name, sc);
    ol.appendChild(li);
  }
}

function renderRecordsStats(el, data) {
  el.textContent = `Mejor combo: ${data.bestCombo} · Líneas máx: ${data.maxLines}`;
}

function renderStartRecords() {
  const data = loadRecords();
  renderRecordsList(document.getElementById('records-list-start'), data.top, -1);
  renderRecordsStats(document.getElementById('records-stats-start'), data);
}

function resetRecords() {
  if (!confirm('¿Borrar todos los récords?')) return;
  try { localStorage.removeItem(RECORDS_KEY); } catch (e) {}
  renderStartRecords();
}

// ---- Game over ----
const recordsBlock = document.getElementById('records-block');
const nameForm = document.getElementById('name-form');
const nameInput = document.getElementById('name-input');
let pendingScore = null;

function hideRecordsBlock() {
  recordsBlock.classList.add('hidden');
  nameForm.classList.add('hidden');
  pendingScore = null;
}

// Actualiza stats y muestra la tabla; pide nombre si la puntuación entra en el top.
function showGameOverRecords(finalScore, finalLines, finalCombo) {
  const data = loadRecords();
  data.bestCombo = Math.max(data.bestCombo, finalCombo);
  data.maxLines = Math.max(data.maxLines, finalLines);
  saveRecords(data);
  renderRecordsStats(document.getElementById('records-stats-go'), data);

  const list = document.getElementById('records-list-go');
  const pos = recordPosition(data.top, finalScore);
  recordsBlock.classList.remove('hidden');
  if (pos >= 0) {
    pendingScore = finalScore;
    const preview = data.top.slice();
    preview.splice(pos, 0, { name: 'TÚ', score: finalScore });
    renderRecordsList(list, preview, pos);
    nameInput.value = RECORDS_DEFAULT_NAME;
    nameForm.classList.remove('hidden');
    nameInput.focus();
    nameInput.select();
  } else {
    pendingScore = null;
    nameForm.classList.add('hidden');
    renderRecordsList(list, data.top, -1);
  }
}

nameForm.addEventListener('submit', e => {
  e.preventDefault();
  if (pendingScore === null) return;
  const data = loadRecords();
  const name = nameInput.value.trim().slice(0, 12) || RECORDS_DEFAULT_NAME;
  const pos = recordPosition(data.top, pendingScore);
  if (pos >= 0) {
    data.top.splice(pos, 0, { name, score: pendingScore });
    data.top = data.top.slice(0, RECORDS_MAX);
    saveRecords(data);
  }
  pendingScore = null;
  nameForm.classList.add('hidden');
  renderRecordsList(document.getElementById('records-list-go'), data.top, pos);
  document.getElementById('restart-btn').focus();
});

document.getElementById('reset-records-btn').addEventListener('click', resetRecords);
