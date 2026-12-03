// Emberfall Colony — ui.js
// The panels around the map: the resource bar, the day and season readout,
// the build menu that opens over the map, job assignments, the inspector
// and the colony's event log.

import { BUILDINGS, BUILD_ORDER, JOBS, JOB_ORDER, RESOURCE_DEFS, RESOURCE_ORDER, OBJECTIVES } from './config.js';
import { canAfford, costText, storageCap, popRoom, seasonName, tileAt } from './world.js';
import { timeLabel, dayPhase } from './economy.js';
import { reassignJob } from './colonists.js';

export function createUI(state) {
  const $ = (id) => document.getElementById(id);
  const ui = {
    buildOpen: true,
    refresh,
    toggleBuildMenu,
    flash,
  };

  buildMenu();
  buildJobs();
  refresh();
  return ui;

  function toggleBuildMenu() {
    ui.buildOpen = !ui.buildOpen;
    $('build-panel').classList.toggle('hidden', !ui.buildOpen);
    refresh();
  }

  function flash(text) {
    const el = $('flash');
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(flash._t);
    flash._t = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  function buildMenu() {
    const grid = $('build-grid');
    grid.innerHTML = '';
    for (const type of BUILD_ORDER) {
      const def = BUILDINGS[type];
      const card = document.createElement('button');
      card.className = 'build-card';
      card.dataset.type = type;
      card.innerHTML = `<span class="b-icon">${def.icon}</span>
        <span class="b-name">${def.label}</span>
        <span class="b-cost">${costText(type)}</span>
        <span class="b-desc">${def.desc}</span>`;
      card.addEventListener('click', () => {
        state.buildChoice = state.buildChoice === type ? null : type;
        state.selected = null;
        refresh();
      });
      grid.appendChild(card);
    }
  }

  function buildJobs() {
    const box = $('jobs-list');
    box.innerHTML = '';
    for (const job of JOB_ORDER) {
      const row = document.createElement('div');
      row.className = 'job-row';
      row.innerHTML = `<span class="job-icon">${JOBS[job].icon}</span>
        <span class="job-name">${JOBS[job].label}</span>
        <span class="job-count" id="job-count-${job}">0</span>`;
      box.appendChild(row);
    }
  }

  function refresh() {
    // --- top bar: resources with counts, population, storage
    const res = $('resources');
    res.innerHTML = RESOURCE_ORDER.map((r) => {
      const def = RESOURCE_DEFS[r];
      return `<span class="res-chip" title="${def.label}">${def.icon} <b id="res-${r}">${state.resources[r]}</b></span>`;
    }).join('')
      + `<span class="res-chip" title="Population / room">👥 <b>${state.colonists.length}/${popRoom(state)}</b></span>`
      + `<span class="res-chip" title="Storage cap">📦 <b>${storageCap(state)}</b></span>`;
    // --- day / season readout
    $('date-readout').textContent =
      `Day ${state.day} · ${seasonName(state)} · ${dayPhase(state)} ${timeLabel(state)}`;
    $('season-badge').textContent = seasonName(state);
    $('season-badge').className = `season ${seasonName(state).toLowerCase()}`;
    // --- speed buttons
    for (const [btn, val] of [['btn-pause', 0], ['btn-speed1', 1], ['btn-speed2', 2], ['btn-speed3', 3]]) {
      const el = $(btn);
      const active = val === 0 ? state.paused : (!state.paused && state.speed === val);
      el.classList.toggle('active', active);
    }
    // --- build menu state
    document.querySelectorAll('.build-card').forEach((card) => {
      const type = card.dataset.type;
      card.classList.toggle('selected', state.buildChoice === type);
      card.classList.toggle('unaffordable', !canAfford(state, type));
    });
    $('build-hint').textContent = state.buildChoice
      ? `Placing ${BUILDINGS[state.buildChoice].label} — click a tile on the map. Right-click to cancel.`
      : 'Pick a building, then click the map to place it.';
    // --- job counts
    for (const job of JOB_ORDER) {
      const el = $(`job-count-${job}`);
      if (el) el.textContent = state.colonists.filter((c) => c.job === job).length;
    }
    refreshInspector();
    refreshObjectives();
    refreshLog();
    // --- end banners
    $('banner').classList.toggle('hidden', !state.gameOver && !state.victory);
    if (state.gameOver) {
      $('banner-title').textContent = 'Emberfall has fallen';
      $('banner-text').textContent = `The colony lasted ${state.day - 1} days. Gather more food, build sooner, keep them fed.`;
    } else if (state.victory) {
      $('banner-title').textContent = '🏆 A thriving colony!';
      $('banner-text').textContent = state.victoryReason;
    }
  }

  function refreshInspector() {
    const box = $('inspector');
    const s = state.selected;
    if (!s) {
      box.innerHTML = `<h3>Inspector</h3><p class="muted">Click a colonist, a building or a tile to inspect it.</p>
        <p class="muted">Your settlers chop wood, mine stone, farm grain and cook meals. Keep them fed, housed and warm through Winter.</p>`;
      return;
    }
    if (s.kind === 'colonist') {
      const c = state.colonists.find((x) => x.id === s.id);
      if (!c) { state.selected = null; refreshInspector(); return; }
      const jobOpts = JOB_ORDER.map((j) =>
        `<option value="${j}" ${c.job === j ? 'selected' : ''}>${JOBS[j].icon} ${JOBS[j].label}</option>`).join('');
      box.innerHTML = `<h3>${c.name} <span class="muted">· ${JOBS[c.job].label}</span></h3>
        <p>${c.name} is ${c.state === 'work' ? JOBS[c.job].verb : c.state === 'rest' ? 'resting' : c.state === 'eat' ? 'eating' : c.state === 'walk' ? 'on the move' : 'taking a breath'}.</p>
        ${bar('Hunger', c.hunger)}${bar('Energy', c.energy)}${bar('Health', c.health)}
        <p class="muted">Carrying: ${c.carry ? `${c.carryN}× ${c.carry}` : 'nothing'}</p>
        <label>Assign job:
          <select id="job-select">${jobOpts}</select>
        </label>`;
      $('job-select').addEventListener('change', (e) => {
        reassignJob(state, c.id, e.target.value);
        refresh();
      });
      return;
    }
    if (s.kind === 'building') {
      const b = state.buildings.find((x) => x.id === s.id);
      if (!b) { state.selected = null; refreshInspector(); return; }
      const def = BUILDINGS[b.type];
      const workers = state.colonists.filter((c) => c.workTarget?.ref === b).map((c) => c.name);
      box.innerHTML = `<h3>${def.icon} ${def.label}</h3>
        <p>${def.desc}</p>
        <p>${b.built ? '✅ Standing proud.' : `🚧 Under construction — ${Math.round(b.progress * 100)}% built.`}</p>
        ${def.workers ? `<p>Workers here: ${workers.join(', ') || 'none yet'}</p>` : ''}
        ${!b.built ? '<p class="muted">Builders raise it — assign more Builders in the Jobs list by clicking a colonist.</p>' : ''}`;
      return;
    }
    const t = tileAt(state, s.tx, s.ty);
    box.innerHTML = `<h3>Tile ${s.tx}, ${s.ty}</h3><p>${tileText(t)}</p>`;
  }

  function tileText(t) {
    if (!t) return 'Beyond the valley.';
    switch (t.terrain) {
      case 'forest': return 'Old forest. Woodcutters can fell these trees for wood.';
      case 'rock': return 'Solid rock. Miners can break it for stone.';
      case 'water': return 'A clear pond. Too wet to build on, good for the soul.';
      case 'berries': return 'Berry bushes. Sweet, and free.';
      case 'flowers': return 'Wildflowers. The bees approve.';
      default: return 'Open meadow. Good ground for a building.';
    }
  }

  function bar(label, v) {
    const cls = v < 30 ? 'low' : '';
    return `<div class="need"><span>${label}</span><div class="need-bar"><div class="need-fill ${cls}" style="width:${Math.round(v)}%"></div></div><b>${Math.round(v)}</b></div>`;
  }

  function refreshObjectives() {
    const box = $('objectives');
    box.innerHTML = '<h3>Objectives</h3>' + OBJECTIVES.map((o) => {
      const done = o.done(state);
      return `<div class="objective ${done ? 'done' : ''}">${done ? '✅' : '☐'} ${o.text}</div>`;
    }).join('');
  }

  function refreshLog() {
    const box = $('event-log');
    box.innerHTML = state.log.slice(0, 12).map((e) =>
      `<div class="log-line"><span class="log-day">D${e.day} ${e.season.slice(0, 3)}</span> ${e.text}</div>`).join('');
  }
}
