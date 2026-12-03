// Emberfall Colony — shots.js
// Screenshot presets: deterministic, pre-built moments of the colony used
// for the entry's screenshots (?shot=cover|build|winter|harvest). Each one
// stages a settlement that shows the game's full checklist — settlement,
// named colonists at work, resources, an open build menu, day and season —
// then pauses the simulation so the frame is stable. The village is kept
// to the left and centre of the map so the build menu floating over the
// right edge never hides it.

import { BUILDINGS } from './config.js';
import { placeBuilding, addColonist, tileCenter, tileAt } from './world.js';
import { workDestination } from './colonists.js';

function settleColonist(state, c, job, tx, ty) {
  c.job = job;
  const p = tileCenter(tx, ty);
  c.x = p.x; c.y = p.y; c.tx = tx; c.ty = ty;
  c.state = 'work'; c.stateT = 1.2;
  c.hunger = 80; c.energy = 85; c.health = 100;
  // Point the colonist at their real work target so the inspector's
  // "Workers here" line and the work icon both tell the truth.
  const dest = workDestination(state, c);
  c.workTarget = dest || { tx, ty, kind: 'haul', ref: null };
}

function growSettlement(state) {
  // A compact, lived-in village on the left and centre of the valley:
  // the landing storehouse (11,8) anchors it, homes and workplaces cluster
  // around it, and the build menu over the right edge hides nothing.
  placeBuilding(state, 'hut', 7, 7, true);
  placeBuilding(state, 'hut', 13, 7, true);
  placeBuilding(state, 'kitchen', 15, 7, true);
  placeBuilding(state, 'lumber', 7, 10, true);
  placeBuilding(state, 'farm', 10, 11, true);
  placeBuilding(state, 'workshop', 14, 11, true);
  placeBuilding(state, 'quarry', 7, 13, true);
  placeBuilding(state, 'torch', 16, 13, true);
  // A rock outcrop in the open so the miner has visible work.
  const rock = tileAt(state, 18, 13);
  if (rock) rock.terrain = 'rock';
}

function buildingByType(state, type) {
  return state.buildings.find((b) => b.type === type);
}

function staffColony(state, jobs) {
  while (state.colonists.length < jobs.length) addColonist(state);
  state.colonists.forEach((c, i) => {
    const [job, tx, ty] = jobs[i % jobs.length];
    settleColonist(state, c, job, tx, ty);
  });
}

const VILLAGE_JOBS = [
  ['woodcutter', 6, 6], ['woodcutter', 5, 9], ['miner', 17, 13],
  ['farmer', 9, 11], ['farmer', 13, 11], ['cook', 15, 9],
  ['smith', 16, 11], ['builder', 12, 10], ['hauler', 13, 9], ['farmer', 11, 13],
];

export function applyShotPreset(state, ui, name) {
  state.paused = true;
  state.speed = 1;
  ui.buildOpen = true;
  document.getElementById('build-panel').classList.remove('hidden');

  if (name === 'cover') {
    state.day = 14; state.seasonIndex = 2; state.timeOfDay = 0.3; state.clock = 14;
    state.resources = { wood: 48, stone: 35, grain: 22, meals: 14, tools: 3 };
    growSettlement(state);
    staffColony(state, VILLAGE_JOBS);
    state.buildChoice = 'farm';
    state.hover = { tx: 10, ty: 14 };
    state.selected = { kind: 'colonist', id: 1 };
    ui.refresh();
    return 'cover';
  }

  if (name === 'build') {
    state.day = 6; state.seasonIndex = 1; state.timeOfDay = 0.35; state.clock = 17;
    state.resources = { wood: 26, stone: 18, grain: 12, meals: 9, tools: 1 };
    placeBuilding(state, 'hut', 7, 7, true);
    placeBuilding(state, 'lumber', 7, 10, true);
    const site = placeBuilding(state, 'farm', 10, 11, false);
    site.progress = 0.55;
    staffColony(state, [
      ['builder', 10, 10], ['woodcutter', 6, 6], ['miner', 17, 13],
      ['farmer', 13, 9], ['cook', 12, 9], ['hauler', 13, 10],
    ]);
    const rock = tileAt(state, 18, 13);
    if (rock) rock.terrain = 'rock';
    // The builder's work target is the half-built farm itself.
    const builder = state.colonists[0];
    builder.workTarget = { tx: 10, ty: 10, kind: 'build', ref: site };
    state.buildChoice = 'hut';
    state.hover = { tx: 13, ty: 13 };
    state.selected = { kind: 'building', id: site.id };
    ui.refresh();
    return 'build';
  }

  if (name === 'winter') {
    state.day = 32; state.seasonIndex = 3; state.timeOfDay = 0.88; state.clock = 42;
    state.resources = { wood: 64, stone: 41, grain: 18, meals: 22, tools: 4 };
    growSettlement(state);
    placeBuilding(state, 'wall', 16, 9, true);
    placeBuilding(state, 'wall', 16, 10, true);
    staffColony(state, [
      ['woodcutter', 5, 9], ['miner', 17, 13], ['hauler', 13, 9],
      ['cook', 15, 9], ['smith', 16, 11], ['builder', 12, 10],
      ['farmer', 11, 13], ['hauler', 10, 10],
    ]);
    // One farmer rests by the fire while night falls.
    const rest = state.colonists[6];
    rest.state = 'rest'; rest.x = tileCenter(13, 10).x; rest.y = tileCenter(13, 10).y;
    state.buildChoice = null;
    state.selected = { kind: 'tile', tx: 12, ty: 9 };
    ui.refresh();
    return 'winter';
  }

  // harvest
  state.day = 19; state.seasonIndex = 2; state.timeOfDay = 0.55; state.clock = 26;
  state.resources = { wood: 52, stone: 28, grain: 46, meals: 11, tools: 2 };
  growSettlement(state);
  staffColony(state, [
    ['farmer', 9, 11], ['farmer', 13, 11], ['farmer', 11, 13],
    ['woodcutter', 5, 9], ['miner', 17, 13], ['cook', 15, 9],
    ['smith', 16, 11], ['hauler', 13, 9],
  ]);
  // One farmer carries grain home — the harvest in motion.
  const carrier = state.colonists[2];
  carrier.carry = 'grain'; carrier.carryN = 2;
  const farm = buildingByType(state, 'farm');
  state.buildChoice = null;
  state.selected = farm ? { kind: 'building', id: farm.id } : null;
  ui.refresh();
  return 'harvest';
}
