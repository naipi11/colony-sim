// Emberfall Colony — colonists.js
// The people of Emberfall: how a colonist picks work, walks there along a
// path, works with visible effort, carries the yield home and looks after
// their own hunger and rest.

import { TILE, MAP_W, MAP_H, JOBS, BUILDINGS, SEASONS } from './config.js';
import {
  tileAt, tileCenter, findPath, adjacentFreeTile, addResource, log,
} from './world.js';

const WORK_SECONDS = 3.2; // seconds of work before one unit is ready
const WALK_SPEED = 52; // pixels per second, before tool bonus

function toolBonus(state) {
  return state.resources.tools > 0 ? 1.25 : 1;
}

// --- job targets -----------------------------------------------------------

function nearestTerrain(state, terrain, fromTx, fromTy) {
  let best = null; let bestD = Infinity;
  for (const t of state.tiles) {
    if (t.terrain !== terrain || t.building) continue;
    const d = Math.abs(t.tx - fromTx) + Math.abs(t.ty - fromTy);
    if (d < bestD) { bestD = d; best = t; }
  }
  return best;
}

function buildingOfType(state, type, builtOnly = true) {
  return state.buildings.filter((b) => b.type === type && (!builtOnly || b.built));
}

function nearestBuilding(state, type, fromTx, fromTy) {
  let best = null; let bestD = Infinity;
  for (const b of buildingOfType(state, type)) {
    const d = Math.abs(b.tx - fromTx) + Math.abs(b.ty - fromTy);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

function unfinishedSite(state) {
  return state.buildings.find((b) => !b.built) || null;
}

// Where does this colonist go to do their job? Returns {tx, ty, kind, ref}.
export function workDestination(state, c) {
  const job = c.job;
  if (job === 'builder') {
    const site = unfinishedSite(state);
    if (site) {
      const spot = adjacentFreeTile(state, site.tx, site.ty);
      if (spot) return { ...spot, kind: 'build', ref: site };
    }
    return null;
  }
  if (job === 'woodcutter') {
    const camp = nearestBuilding(state, 'lumber', c.tx, c.ty);
    const tree = nearestTerrain(state, 'forest', c.tx, c.ty);
    if (!tree) return null;
    const spot = adjacentFreeTile(state, tree.tx, tree.ty);
    if (spot) return { ...spot, kind: 'chop', ref: tree };
    return null;
  }
  if (job === 'miner') {
    const rock = nearestTerrain(state, 'rock', c.tx, c.ty);
    if (!rock) return null;
    const spot = adjacentFreeTile(state, rock.tx, rock.ty);
    if (spot) return { ...spot, kind: 'mine', ref: rock };
    return null;
  }
  if (job === 'farmer') {
    const farm = nearestBuilding(state, 'farm', c.tx, c.ty);
    if (!farm) return null;
    const spot = adjacentFreeTile(state, farm.tx, farm.ty);
    if (spot) return { ...spot, kind: 'farm', ref: farm };
    return null;
  }
  if (job === 'cook') {
    const k = nearestBuilding(state, 'kitchen', c.tx, c.ty);
    if (!k) return null;
    const spot = adjacentFreeTile(state, k.tx, k.ty);
    if (spot) return { ...spot, kind: 'cook', ref: k };
    return null;
  }
  if (job === 'smith') {
    const w = nearestBuilding(state, 'workshop', c.tx, c.ty);
    if (!w) return null;
    const spot = adjacentFreeTile(state, w.tx, w.ty);
    if (spot) return { ...spot, kind: 'smith', ref: w };
    return null;
  }
  // hauler: wander to the storehouse and tidy up; keeps the settlement alive.
  const store = nearestBuilding(state, 'storehouse', c.tx, c.ty);
  if (store) {
    const spot = adjacentFreeTile(state, store.tx, store.ty);
    if (spot) return { ...spot, kind: 'haul', ref: store };
  }
  return null;
}

// --- movement ---------------------------------------------------------------

export function setDestination(state, c, tx, ty, purpose) {
  const path = findPath(state, c.tx, c.ty, tx, ty);
  if (path === null) return false;
  c.path = path;
  c.target = { tx, ty, purpose };
  c.state = 'walk';
  c.stateT = 0;
  return true;
}

function stepAlongPath(state, c, dt) {
  if (!c.path.length) { c.state = 'idle'; c.stateT = 0; return; }
  const next = c.path[0];
  const dx = next.x - c.x; const dy = next.y - c.y;
  const dist = Math.hypot(dx, dy);
  const speed = WALK_SPEED * toolBonus(state) * dt;
  if (dist <= speed) {
    c.x = next.x; c.y = next.y;
    c.tx = Math.floor(c.x / TILE); c.ty = Math.floor(c.y / TILE);
    c.path.shift();
    if (!c.path.length) {
      c.state = c.target?.purpose === 'goto' ? 'idle' : 'work';
      c.stateT = 0;
    }
  } else {
    c.x += (dx / dist) * speed;
    c.y += (dy / dist) * speed;
    c.tx = Math.floor(c.x / TILE); c.ty = Math.floor(c.y / TILE);
  }
}

// --- the work cycle ---------------------------------------------------------

function finishWork(state, c) {
  const dest = c.workTarget;
  if (!dest) { c.state = 'idle'; return; }
  const bonus = toolBonus(state);
  if (dest.kind === 'chop') {
    c.carry = 'wood'; c.carryN = 1;
    state.stats.woodChopped++;
    // The tree is felled; a sapling regrows elsewhere in a few days.
    if (dest.ref) dest.ref.terrain = 'grass';
    if (Math.random() < 0.3) log(state, `${c.name} felled a tree.`);
  } else if (dest.kind === 'mine') {
    c.carry = 'stone'; c.carryN = 1;
    state.stats.stoneMined++;
    if (dest.ref) dest.ref.terrain = 'grass';
  } else if (dest.kind === 'farm') {
    if (state.seasonIndex === 3) { // Winter: frozen fields yield nothing
      c.state = 'idle'; c.stateT = 0; return;
    }
    c.carry = 'grain'; c.carryN = 2;
    state.stats.grainGrown += 2;
  } else if (dest.kind === 'cook') {
    if (state.resources.grain >= 2) {
      state.resources.grain -= 2;
      c.carry = 'meals'; c.carryN = 3;
      state.stats.mealsCooked += 3;
    } else { c.state = 'idle'; c.stateT = 0; return; }
  } else if (dest.kind === 'smith') {
    if (state.resources.wood >= 2 && state.resources.stone >= 1) {
      state.resources.wood -= 2; state.resources.stone -= 1;
      c.carry = 'tools'; c.carryN = 1;
      state.stats.toolsForged += 1;
    } else { c.state = 'idle'; c.stateT = 0; return; }
  } else if (dest.kind === 'build') {
    const site = dest.ref;
    if (site && !site.built) {
      site.progress = Math.min(1, site.progress + 0.34 * bonus);
      if (site.progress >= 1) {
        site.built = true;
        state.stats.built++;
        log(state, `${c.name} finished the ${BUILDINGS[site.type].label}!`);
      }
    }
    c.state = 'idle'; c.stateT = 0; return;
  } else if (dest.kind === 'haul') {
    c.state = 'idle'; c.stateT = 0; return;
  }
  // Carry the yield to the storehouse, then deposit it.
  const store = nearestBuilding(state, 'storehouse', c.tx, c.ty);
  if (store) {
    const spot = adjacentFreeTile(state, store.tx, store.ty);
    if (spot && setDestination(state, c, spot.tx, spot.ty, 'deposit')) {
      c.state = 'walk';
      return;
    }
  }
  // No storehouse reachable: deposit on the spot.
  if (c.carry) addResource(state, c.carry, c.carryN);
  c.carry = null; c.carryN = 0;
  c.state = 'idle'; c.stateT = 0;
}

// --- needs ------------------------------------------------------------------

function nearestEatery(state, c) {
  return nearestBuilding(state, 'kitchen', c.tx, c.ty)
    || nearestBuilding(state, 'storehouse', c.tx, c.ty);
}

function sendToEat(state, c) {
  const place = nearestEatery(state, c);
  if (!place) return false;
  const spot = adjacentFreeTile(state, place.tx, place.ty);
  if (!spot) return false;
  c.workTarget = null;
  return setDestination(state, c, spot.tx, spot.ty, 'eat');
}

function sendToRest(state, c) {
  const hut = nearestBuilding(state, 'hut', c.tx, c.ty)
    || nearestBuilding(state, 'storehouse', c.tx, c.ty);
  if (!hut) return false;
  const spot = adjacentFreeTile(state, hut.tx, hut.ty);
  if (!spot) return false;
  c.workTarget = null;
  return setDestination(state, c, spot.tx, spot.ty, 'rest');
}

// --- per-tick update ---------------------------------------------------------

export function updateColonist(state, c, dt) {
  c.stateT += dt;
  c.workAnim += dt * 6;
  // Hunger and energy drain slowly; night drains energy faster.
  const night = state.timeOfDay > 0.8 || state.timeOfDay < 0.05;
  c.hunger = Math.max(0, c.hunger - dt * 0.55);
  c.energy = Math.max(0, c.energy - dt * (night ? 0.9 : 0.45));
  if (c.hunger <= 0) {
    c.health = Math.max(0, c.health - dt * 2.2);
    if (c.health <= 0) {
      state.colonists = state.colonists.filter((x) => x !== c);
      state.stats.deaths++;
      log(state, `💀 ${c.name} starved. The colony mourns — keep food on the table.`);
      return;
    }
  } else if (c.health < 100) {
    c.health = Math.min(100, c.health + dt * 1.5);
  }

  switch (c.state) {
    case 'walk': {
      stepAlongPath(state, c, dt);
      // Arrived at a deposit point: put the goods away.
      if (c.state === 'work' && c.target?.purpose === 'deposit') {
        if (c.carry) addResource(state, c.carry, c.carryN);
        c.carry = null; c.carryN = 0;
        c.state = 'idle'; c.stateT = 0;
      }
      if (c.state === 'work' && c.target?.purpose === 'eat') {
        c.state = 'eat'; c.stateT = 0;
      }
      if (c.state === 'work' && c.target?.purpose === 'rest') {
        c.state = 'rest'; c.stateT = 0;
      }
      break;
    }
    case 'work': {
      // Work with visible effort until the cycle completes.
      if (c.stateT >= WORK_SECONDS / toolBonus(state)) {
        finishWork(state, c);
      }
      break;
    }
    case 'eat': {
      if (c.stateT > 2.5) {
        if (state.resources.meals > 0) state.resources.meals -= 1;
        else if (state.resources.grain > 0) state.resources.grain -= 1;
        c.hunger = Math.min(100, c.hunger + 45);
        c.state = 'idle'; c.stateT = 0;
      }
      break;
    }
    case 'rest': {
      c.energy = Math.min(100, c.energy + dt * 14);
      if (c.energy >= 95 || c.stateT > 12) { c.state = 'idle'; c.stateT = 0; }
      break;
    }
    case 'idle':
    default: {
      // Needs first, then work.
      if (c.hunger < 30 && (state.resources.meals > 0 || state.resources.grain > 0)) {
        if (sendToEat(state, c)) break;
      }
      if (c.energy < 22) {
        if (sendToRest(state, c)) break;
      }
      // Night: most colonists head home; builders keep building by torchlight.
      if (night && c.job !== 'builder' && c.stateT > 4) {
        if (sendToRest(state, c)) break;
      }
      const dest = workDestination(state, c);
      if (dest) {
        c.workTarget = dest;
        if (setDestination(state, c, dest.tx, dest.ty, 'work')) break;
      }
      // Nothing to do: idle a little, then look again.
      if (c.stateT > 3) c.stateT = 0;
      break;
    }
  }
}

export function reassignJob(state, colonistId, job) {
  const c = state.colonists.find((x) => x.id === colonistId);
  if (!c || !JOBS[job]) return false;
  c.job = job;
  c.workTarget = null;
  c.path = [];
  c.state = 'idle';
  c.stateT = 0;
  log(state, `${c.name} is now a ${JOBS[job].label}.`);
  return true;
}
