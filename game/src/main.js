// Emberfall Colony — main.js
// Boot and the game loop: read the URL (?shot= for staged screenshots,
// ?seed= for a different valley, ?selftest=1 for a headless smoke test),
// wire canvas, input and UI together, then tick the colony.

import { DAY_SECONDS } from './config.js';
import { newColony, placeBuilding, placementError, canAfford, findPath } from './world.js';
import { updateColonist } from './colonists.js';
import { advanceClock } from './economy.js';
import { render } from './render.js';
import { attachInput } from './input.js';
import { createUI } from './ui.js';
import { applyShotPreset } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261203);

const state = newColony(seed);
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const ui = createUI(state);
attachInput(state, canvas, ui);

// Speed controls.
document.getElementById('btn-pause').addEventListener('click', () => { state.paused = !state.paused; ui.refresh(); });
document.getElementById('btn-speed1').addEventListener('click', () => { state.paused = false; state.speed = 1; ui.refresh(); });
document.getElementById('btn-speed2').addEventListener('click', () => { state.paused = false; state.speed = 2; ui.refresh(); });
document.getElementById('btn-speed3').addEventListener('click', () => { state.paused = false; state.speed = 3; ui.refresh(); });
document.getElementById('btn-build').addEventListener('click', () => ui.toggleBuildMenu());
document.getElementById('btn-restart').addEventListener('click', () => location.reload());

// Staged screenshot? Settle the colony into its moment and hold still.
const shot = params.get('shot');
if (shot) applyShotPreset(state, ui, shot);

// Paint once immediately so a headless screenshot never catches a blank frame.
render(ctx, state);
ui.refresh();

// Expose the live state for debugging and for the self-test.
window.__game = { state, ui };

let last = performance.now();
let uiTimer = 0;
function frame(now) {
  const dtReal = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!state.paused && !state.gameOver && !state.victory) {
    const dt = dtReal * state.speed;
    advanceClock(state, dt);
    for (const c of [...state.colonists]) updateColonist(state, c, dt);
  }
  render(ctx, state);
  uiTimer += dtReal;
  if (uiTimer > 0.25) { uiTimer = 0; ui.refresh(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// --- headless self-test (?selftest=1) ---------------------------------------
// Drives the real game code (placement, pathfinding, work cycles, the day
// clock, eating, events) and reports PASS/FAIL into #selftest and the title.
if (params.get('selftest') === '1') {
  setTimeout(runSelfTest, 300);
}

function runSelfTest() {
  const results = [];
  const check = (name, ok, detail = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
  try {
    const s = newColony(42);
    check('colony starts with 6 colonists', s.colonists.length === 6, `got ${s.colonists.length}`);
    check('resources seeded', s.resources.wood === 30 && s.resources.meals === 8);
    // Placement rules.
    check('hut placement valid on meadow', placementError(s, 'hut', 14, 10) === null, placementError(s, 'hut', 14, 10) || 'ok');
    check('water placement refused', placementError(s, 'hut', 4, 3) !== null);
    check('overlap refused', placementError(s, 'hut', 11, 8) !== null);
    // Build a lumber camp and let the colony work for ~3 game days.
    if (canAfford(s, 'lumber')) {
      const b = placeBuilding(s, 'lumber', 16, 9);
      b.built = true;
      const woodBefore = s.resources.wood;
      for (let step = 0; step < DAY_SECONDS * 3 * 10; step++) {
        advanceClock(s, 0.1);
        for (const c of [...s.colonists]) updateColonist(s, c, 0.1);
      }
      check('days advanced', s.day >= 3, `day ${s.day}`);
      check('woodcutters produced wood', s.resources.wood > woodBefore || s.stats.woodChopped > 0,
        `wood ${woodBefore}->${s.resources.wood}, chopped ${s.stats.woodChopped}`);
      check('colonists survived', s.colonists.length > 0, `${s.colonists.length} alive`);
      check('no crash, log alive', s.log.length > 0);
    } else {
      check('afford lumber camp', false, 'could not afford');
    }
    // Pathfinding: a colonist can route from the camp to the far meadow.
    const s2 = newColony(7);
    const c = s2.colonists[0];
    const path = findPath(s2, c.tx, c.ty, 20, 14);
    check('path found around buildings', Array.isArray(path) && path.length > 5, `${path ? path.length : 'null'} steps`);
    const blocked = findPath(s2, c.tx, c.ty, 4, 3); // into the pond
    check('pond is unwalkable', blocked === null, blocked === null ? 'no route' : `${blocked.length} steps`);
  } catch (err) {
    results.push(`FAIL exception: ${err.message}`);
  }
  const passed = results.filter((r) => r.startsWith('PASS')).length;
  const text = `SELFTEST ${passed}/${results.length}\n${results.join('\n')}`;
  const el = document.getElementById('selftest');
  el.textContent = text;
  el.classList.remove('hidden');
  document.title = `SELFTEST ${passed}/${results.length}`;
}
