// Emberfall Colony — shots.js
// Screenshot presets: deterministic, pre-built moments of the colony used
// for the entry's screenshots (?shot=cover|build|winter|harvest). Each one
// stages the same village so the four frames read as one colony at four
// moments — then pauses the simulation so the frame is stable. Each shot
// shows the full sidebar (inspector + jobs + objectives + short log) so no
// dead gutter sits beside the map.
//
// The village (one layout for cover / harvest / winter):
//   west cluster   — lumber camp, quarry, farm
//   centre         — storehouse (centre-left anchor), kitchen, well, torch
//   east cluster   — workshop and three huts
// An ochre forked road joins them; the busiest crossroads sits in the
// central third of the frame, and the pond stays an empty north-west blank.
// Each shot stages one moment: cover is the colony overview, build is the
// narrow palette plus a half-built hut, harvest is the farm chain, winter
// is the idle-farm notice at dusk.

import { BUILDINGS, TILE } from './config.js';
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
    // Closer camera on the kitchen crossroads: the gold field foreground,
    // a grain carrier crossing the junction, the smoking kitchen beyond —
    // wide enough that the occupied village, pond and ridge stay in frame.
    state.zoom = { x: 13 * TILE, y: 10 * TILE, scale: 1.2 };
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
    // A mid-game colony the player built — hut, lumber camp, farm, kitchen,
    // workshop and quarry standing, one more hut half-built — with the build
    // palette docked in the sidebar so it never masks the map.
    state.day = 6; state.seasonIndex = 1; state.timeOfDay = 0.35; state.clock = 17;
    state.resources = { wood: 34, stone: 22, grain: 18, meals: 12, tools: 2 };
    placeBuilding(state, 'hut', 9, 6, true);
    placeBuilding(state, 'lumber', 6, 7, true);
    placeBuilding(state, 'farm', 8, 11, true);
    placeBuilding(state, 'kitchen', 14, 8, true);
    placeBuilding(state, 'workshop', 17, 8, true);
    placeBuilding(state, 'quarry', 5, 12, true);
    const site = placeBuilding(state, 'hut', 14, 11, false);
    site.progress = 0.55;
    staffColony(state, [
      ['builder', 14, 10], ['woodcutter', 5, 8], ['miner', 20, 12],
      ['cook', 14, 10], ['farmer', 9, 12], ['hauler', 13, 11],
    ]);
    const rock = tileAt(state, 21, 12);
    if (rock) rock.terrain = 'rock';
    // The builder's work target is the half-built hut itself.
    const builder = state.colonists[0];
    builder.workTarget = { tx: 14, ty: 10, kind: 'build', ref: site };
    ui.buildOpen = true;
    const panel = document.getElementById('build-panel');
    document.getElementById('side').prepend(panel);
    panel.classList.add('docked');
    panel.classList.remove('hidden');
    // Placing the next Kitchen: the ghost previews the walked distance to
    // the Storehouse, so the site is a layout choice, not a guess. An
    // alternate site near the Farm shows its own distances for comparison.
    state.buildChoice = 'kitchen';
    state.altSite = { tx: 6, ty: 14, w: 2, h: 2 };
    // Main site sits north-east, short to the Storehouse, long to the Farm;
    // the alt site is close to the Farm but far from the Storehouse and
    // Huts — a real tradeoff either way.
    state.hover = { tx: 19, ty: 7 };
    state.selected = { kind: 'building', id: site.id };
    ui.refresh();
    return 'build';
  }

  if (name === 'winter') {
    // Late winter, supper run, at dusk: the reassignment has played out —
    // two days of food left, thaw in two days, Della delivering meals to
    // the huts. A dormant farm in the left foreground, the kitchen in the
    // centre, three snow-topped huts to the right.
    state.day = 38; state.seasonIndex = 3; state.timeOfDay = 0.76; state.clock = 36;
    state.resources = { wood: 64, stone: 41, grain: 6, meals: 12, tools: 4 };
    growSettlement(state);
    // Surviving winter visibly cost something: the new Hut stands paused
    // at 55% — its builder Mira is cooking until the thaw, and Wren took
    // her axe. The miner moved east of the rock so the site has room.
    const pausedSite = placeBuilding(state, 'hut', 19, 12, false);
    pausedSite.progress = 0.55;
    pausedSite.paused = true;
    pausedSite.pauseNote = 'Mira cooks';
    staffColony(state, [
      ['cook', 13, 9], ['miner', 22, 10], ['cook', 14, 10],
      ['smith', 16, 13], ['woodcutter', 18, 9], ['cook', 13, 10],
      ['cook', 17, 9], ['hauler', 16, 10],
    ]);
    // Both former farmers now cook; Della delivers meals to the huts.
    const newCook = state.colonists[6];
    newCook.carry = 'meals'; newCook.carryN = 3;
    newCook.state = 'walk'; newCook.stateT = 0.4;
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
