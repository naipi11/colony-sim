// Emberfall Colony — shots.js
// Screenshot presets: deterministic, pre-built moments of the colony used
// for the entry's screenshots (?shot=cover|build|winter|harvest). Each one
// stages the same village so the four frames read as one colony at four
// moments — then pauses the simulation so the frame is stable.
//
// The village (one layout for cover / harvest / winter):
//   west cluster   — lumber camp, quarry, farm
//   centre         — storehouse (centre-left anchor), kitchen, well, torch
//   east cluster   — workshop and three huts
// An ochre forked road joins them; the busiest crossroads sits in the
// central third of the frame, and the pond stays an empty north-west blank.
// Each shot owns exactly one UI job (see ui.js): cover is the colony
// overview, build is the narrow palette, harvest is the farm alone, winter
// is the idle-farm notice.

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
  // The landing camp already left a storehouse (11,8), a torch (13,10)
  // and a well (9,10); build the rest of the village around them.
  placeBuilding(state, 'lumber', 6, 7, true);
  placeBuilding(state, 'hut', 9, 6, true);
  placeBuilding(state, 'kitchen', 14, 8, true);
  placeBuilding(state, 'farm', 8, 11, true);
  placeBuilding(state, 'workshop', 15, 11, true);
  placeBuilding(state, 'quarry', 5, 12, true);
  placeBuilding(state, 'hut', 17, 7, true);
  placeBuilding(state, 'hut', 17, 10, true);
  placeBuilding(state, 'hut', 19, 9, true);
  // A rock outcrop in the open so the miner has visible work.
  const rock = tileAt(state, 21, 12);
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

function hideBuildMenu(state, ui) {
  ui.buildOpen = false;
  state.buildChoice = null;
  state.hover = null;
}

export function applyShotPreset(state, ui, name) {
  state.paused = true;
  state.speed = 1;
  ui.shot = name;

  if (name === 'cover') {
    // A working village at a glance: no build menu, no ghost, no selection
    // card — the inspector becomes the colony overview.
    state.day = 14; state.seasonIndex = 2; state.timeOfDay = 0.3; state.clock = 14;
    state.resources = { wood: 48, stone: 35, grain: 22, meals: 14, tools: 3 };
    state.stats.mealsCooked = 12; state.stats.toolsForged = 2;
    state.fieldStage = 'standing'; // field still gold, not yet cut
    growSettlement(state);
    staffColony(state, [
      ['woodcutter', 5, 8], ['woodcutter', 8, 6], ['miner', 20, 12],
      ['farmer', 10, 13], ['farmer', 8, 13], ['cook', 14, 10],
      ['smith', 16, 13], ['builder', 18, 9], ['hauler', 12, 10], ['hauler', 13, 11],
    ]);
    // One hauler carries grain home along the road, past the storehouse.
    const carrier = state.colonists[8];
    carrier.carry = 'grain'; carrier.carryN = 2;
    hideBuildMenu(state, ui);
    state.selected = null;
    ui.refresh();
    return 'cover';
  }

  if (name === 'build') {
    // An early colony: hut and lumber camp standing, one hut half-built.
    // The narrow palette highlights the same Hut the scaffolding shows.
    state.day = 6; state.seasonIndex = 1; state.timeOfDay = 0.35; state.clock = 17;
    state.resources = { wood: 26, stone: 18, grain: 12, meals: 9, tools: 1 };
    placeBuilding(state, 'hut', 9, 6, true);
    placeBuilding(state, 'lumber', 6, 7, true);
    const site = placeBuilding(state, 'hut', 14, 11, false);
    site.progress = 0.55;
    staffColony(state, [
      ['builder', 14, 10], ['woodcutter', 5, 8], ['miner', 20, 12],
      ['cook', 12, 10], ['hauler', 13, 11], ['woodcutter', 8, 6],
    ]);
    const rock = tileAt(state, 21, 12);
    if (rock) rock.terrain = 'rock';
    // The builder's work target is the half-built hut itself.
    const builder = state.colonists[0];
    builder.workTarget = { tx: 14, ty: 10, kind: 'build', ref: site };
    ui.buildOpen = true;
    document.getElementById('build-panel').classList.remove('hidden');
    state.buildChoice = 'hut';
    state.hover = { tx: 17, ty: 13 };
    state.selected = { kind: 'building', id: site.id };
    ui.refresh();
    return 'build';
  }

  if (name === 'winter') {
    // First frost, supper run, at dusk: a dormant farm in the left
    // foreground, the kitchen in the centre, three snow-topped huts to the
    // right, and a meal-carrier crossing the kitchen's amber light.
    state.day = 32; state.seasonIndex = 3; state.timeOfDay = 0.76; state.clock = 36;
    state.resources = { wood: 64, stone: 41, grain: 18, meals: 22, tools: 4 };
    growSettlement(state);
    staffColony(state, [
      ['woodcutter', 5, 8], ['miner', 20, 12], ['cook', 14, 10],
      ['smith', 16, 13], ['builder', 18, 9], ['farmer', 10, 13],
      ['farmer', 18, 12], ['hauler', 16, 10],
    ]);
    // The farmers have no work in the cold — they stand idle, not working.
    for (const c of [state.colonists[5], state.colonists[6]]) {
      c.state = 'idle'; c.stateT = 0;
    }
    // The supper carrier, meals on the shoulder, crossing the kitchen door.
    const carrier = state.colonists[7];
    carrier.carry = 'meals'; carrier.carryN = 3;
    carrier.state = 'walk'; carrier.stateT = 0.4;
    const farm = buildingByType(state, 'farm');
    hideBuildMenu(state, ui);
    state.selected = farm ? { kind: 'building', id: farm.id } : null;
    ui.refresh();
    return 'winter';
  }

  // harvest
  // One production chain, readable in a still frame: a half-cut field, a
  // farmer reaping at the cut edge, a second farmer carrying a grain bundle
  // along the road, a hauler unloading at the storehouse, smoke over the
  // kitchen beyond the crossroads.
  state.day = 19; state.seasonIndex = 2; state.timeOfDay = 0.55; state.clock = 26;
  state.resources = { wood: 52, stone: 28, grain: 46, meals: 11, tools: 2 };
  state.fieldStage = 'half'; // half-cut field: standing wheat, stubble, sheaves
  growSettlement(state);
  staffColony(state, [
    ['farmer', 9, 12], ['farmer', 11, 10], ['hauler', 12, 10],
    ['cook', 14, 10], ['smith', 16, 13], ['woodcutter', 5, 8],
    ['miner', 20, 12], ['builder', 18, 9],
  ]);
  // The reaper works the cut edge; the road carrier and the hauler both
  // carry grain — field to road to storehouse.
  const reaper = state.colonists[0];
  reaper.state = 'work'; reaper.carry = null;
  const roadCarrier = state.colonists[1];
  roadCarrier.carry = 'grain'; roadCarrier.carryN = 2;
  roadCarrier.state = 'walk'; roadCarrier.stateT = 0.6;
  const unloader = state.colonists[2];
  unloader.carry = 'grain'; unloader.carryN = 2;
  unloader.state = 'work';
  const farm = buildingByType(state, 'farm');
  hideBuildMenu(state, ui);
  state.selected = farm ? { kind: 'building', id: farm.id } : null;
  ui.refresh();
  return 'harvest';
}
