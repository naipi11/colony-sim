// Emberfall Colony — world.js
// The valley itself: terrain generation, the colony state, tile helpers,
// building placement and the grid pathfinder colonists walk on.

import {
  TILE, MAP_W, MAP_H, START_RESOURCES, BASE_STORAGE, BASE_POP_ROOM,
  BUILDINGS, COLONIST_NAMES, TUNIC_COLORS, SEASONS, SEASON_DAYS,
} from './config.js';
import { makeRng, pick, hash2 } from './random.js';

export function tileAt(state, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return null;
  return state.tiles[ty * MAP_W + tx];
}

export function tileCenter(tx, ty) {
  return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
}

export function isWalkable(state, tx, ty) {
  const t = tileAt(state, tx, ty);
  if (!t) return false;
  if (t.terrain === 'water') return false;
  if (t.building && t.building.built) return false;
  return true;
}

// Breadth-first path on the tile grid. Returns a list of tile centres to
// walk through, or null when no route exists.
export function findPath(state, fromTx, fromTy, toTx, toTy) {
  if (toTx === fromTx && toTy === fromTy) return [];
  const key = (x, y) => y * MAP_W + x;
  const prev = new Map();
  const queue = [[fromTx, fromTy]];
  prev.set(key(fromTx, fromTy), null);
  const targetOk = isWalkable(state, toTx, toTy) || tileAt(state, toTx, toTy)?.building;
  while (queue.length) {
    const [x, y] = queue.shift();
    if (x === toTx && y === toTy) {
      const path = [];
      let cur = key(x, y);
      while (cur !== null) {
        path.push({ tx: cur % MAP_W, ty: Math.floor(cur / MAP_W) });
        cur = prev.get(cur);
      }
      path.reverse();
      path.shift(); // drop the tile we already stand on
      return path.map((p) => tileCenter(p.tx, p.ty));
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      if (prev.has(key(nx, ny))) continue;
      // The destination tile may hold a building (work beside it); every
      // other tile on the route must be walkable.
      if ((nx !== toTx || ny !== toTy) && !isWalkable(state, nx, ny)) continue;
      if (!targetOk && nx === toTx && ny === toTy) continue;
      prev.set(key(nx, ny), key(x, y));
      queue.push([nx, ny]);
    }
  }
  return null;
}

// Find the nearest walkable tile next to (tx,ty) — where a colonist stands
// to work a forest, a rock or a building.
export function adjacentFreeTile(state, tx, ty) {
  const spots = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (isWalkable(state, tx + dx, ty + dy)) spots.push({ tx: tx + dx, ty: ty + dy });
    }
  }
  return spots.length ? spots[0] : null;
}

export function newColony(seed = 20261203) {
  const rng = makeRng(seed);
  const state = {
    seed,
    day: 1,
    seasonIndex: 0,
    timeOfDay: 0.25, // morning
    clock: 0, // seconds into the current day
    speed: 1,
    paused: false,
    resources: { ...START_RESOURCES },
    buildings: [],
    colonists: [],
    log: [],
    stats: {
      woodChopped: 0, stoneMined: 0, grainGrown: 0, mealsCooked: 0,
      toolsForged: 0, built: 0, deaths: 0, arrivals: 0, daysSurvived: 0,
    },
    selected: null, // {kind:'tile'|'colonist'|'building', ...}
    buildChoice: null, // building type the player is about to place
    hover: null, // {tx, ty}
    gameOver: false,
    victory: false,
    victoryReason: '',
    eventCooldown: 4, // days until the next random event
    nextArrivalIn: 3,
    message: '',
    messageUntil: 0,
  };
  generateTerrain(state, rng);
  foundLandingCamp(state, rng);
  return state;
}

function generateTerrain(state, rng) {
  state.tiles = [];
  for (let ty = 0; ty < MAP_H; ty++) {
    for (let tx = 0; tx < MAP_W; tx++) {
      let terrain = 'grass';
      const v = hash2(tx, ty, state.seed);
      // A pond in the north-west, a sparse rocky ridge in the far east.
      const pond = (tx - 4) * (tx - 4) + (ty - 3) * (ty - 3) < 7;
      const ridge = tx >= 23 && v < 0.30;
      if (pond) terrain = 'water';
      else if (ridge) terrain = 'rock';
      else if (v < 0.16) terrain = 'forest';
      else if (v < 0.22) terrain = 'flowers';
      state.tiles.push({ tx, ty, terrain, building: null, decor: v });
    }
  }
  // Clear a landing meadow in the middle so the first camp has room.
  for (let ty = 7; ty <= 11; ty++) {
    for (let tx = 9; tx <= 15; tx++) {
      const t = tileAt(state, tx, ty);
      if (t.terrain !== 'water') t.terrain = 'grass';
    }
  }
  // Berry bushes scattered near the meadow for early foraging flavour.
  for (let i = 0; i < 6; i++) {
    const tx = 5 + Math.floor(rng() * 16);
    const ty = 4 + Math.floor(rng() * 10);
    const t = tileAt(state, tx, ty);
    if (t && t.terrain === 'grass') t.terrain = 'berries';
  }
}

function foundLandingCamp(state, rng) {
  // The camp the colonists arrive with: a storehouse, a campfire and tents.
  placeBuilding(state, 'storehouse', 11, 8, true);
  placeBuilding(state, 'torch', 13, 10, true);
  placeBuilding(state, 'well', 9, 10, true);
  const jobs = ['woodcutter', 'woodcutter', 'miner', 'farmer', 'builder', 'cook'];
  const names = COLONIST_NAMES.slice(0, 6);
  const spots = [[12, 9], [13, 9], [11, 10], [14, 9], [12, 11], [13, 11]];
  jobs.forEach((job, i) => {
    const [tx, ty] = spots[i];
    const c = tileCenter(tx, ty);
    state.colonists.push({
      id: i + 1, name: names[i], job,
      x: c.x, y: c.y, tx, ty,
      path: [], state: 'idle', stateT: 0,
      target: null, workTarget: null, carry: null, carryN: 0,
      hunger: 70 + Math.floor(rng() * 25),
      energy: 70 + Math.floor(rng() * 25),
      health: 100, speed: 52,
      color: TUNIC_COLORS[i % TUNIC_COLORS.length],
      workAnim: rng() * Math.PI * 2,
      homeId: null,
    });
  });
  log(state, 'Six settlers make landfall at Emberfall Valley. Build, gather, survive.');
  log(state, 'Tip: open the Build menu, place a Lumber Camp, and set jobs on the right.');
}

export function log(state, text) {
  state.log.unshift({ day: state.day, season: SEASONS[state.seasonIndex], text });
  if (state.log.length > 40) state.log.length = 40;
}

export function seasonName(state) {
  return SEASONS[state.seasonIndex];
}

export function storageCap(state) {
  let cap = BASE_STORAGE;
  for (const b of state.buildings) {
    if (b.built && BUILDINGS[b.type].storage) cap += BUILDINGS[b.type].storage;
  }
  return cap;
}

export function popRoom(state) {
  let room = BASE_POP_ROOM;
  for (const b of state.buildings) {
    if (b.built && BUILDINGS[b.type].room) room += BUILDINGS[b.type].room;
  }
  return room;
}

export function canAfford(state, type) {
  const cost = BUILDINGS[type].cost;
  return Object.entries(cost).every(([r, n]) => state.resources[r] >= n);
}

export function payCost(state, type) {
  const cost = BUILDINGS[type].cost;
  for (const [r, n] of Object.entries(cost)) state.resources[r] -= n;
}

export function costText(type) {
  return Object.entries(BUILDINGS[type].cost)
    .map(([r, n]) => `${n} ${r}`).join(' + ');
}

// Can a building of this footprint sit here? Returns a reason or null.
export function placementError(state, type, tx, ty) {
  const def = BUILDINGS[type];
  if (tx < 0 || ty < 0 || tx + def.w > MAP_W || ty + def.h > MAP_H) return 'Outside the valley';
  for (let y = ty; y < ty + def.h; y++) {
    for (let x = tx; x < tx + def.w; x++) {
      const t = tileAt(state, x, y);
      if (!t || t.terrain === 'water') return 'Too wet to build here';
      if (t.terrain === 'rock') return 'Solid rock — pick softer ground';
      if (t.building) return 'Something is already built here';
    }
  }
  return null;
}

export function placeBuilding(state, type, tx, ty, instant = false) {
  const def = BUILDINGS[type];
  const b = {
    id: state.buildings.length + 1,
    type, tx, ty, w: def.w, h: def.h,
    built: instant,
    progress: instant ? 1 : 0,
    workDone: 0,
    stock: 0,
  };
  for (let y = ty; y < ty + def.h; y++) {
    for (let x = tx; x < tx + def.w; x++) {
      tileAt(state, x, y).building = b;
    }
  }
  state.buildings.push(b);
  return b;
}

export function removeBuilding(state, b) {
  for (let y = b.ty; y < b.ty + b.h; y++) {
    for (let x = b.tx; x < b.tx + b.w; x++) {
      const t = tileAt(state, x, y);
      if (t && t.building === b) t.building = null;
    }
  }
  state.buildings = state.buildings.filter((x) => x !== b);
}

export function addColonist(state, name) {
  const rng = makeRng(state.seed + state.day * 131 + state.colonists.length * 17);
  const spot = adjacentFreeTile(state, 12, 9) || { tx: 12, ty: 9 };
  const c = tileCenter(spot.tx, spot.ty);
  const n = name || pick(rng, COLONIST_NAMES.filter((nm) => !state.colonists.some((cc) => cc.name === nm)));
  const col = {
    id: Math.max(0, ...state.colonists.map((cc) => cc.id)) + 1,
    name: n || 'Traveller', job: 'hauler',
    x: c.x, y: c.y, tx: spot.tx, ty: spot.ty,
    path: [], state: 'idle', stateT: 0,
    target: null, workTarget: null, carry: null, carryN: 0,
    hunger: 80, energy: 80, health: 100, speed: 52,
    color: TUNIC_COLORS[state.colonists.length % TUNIC_COLORS.length],
    workAnim: 0, homeId: null,
  };
  state.colonists.push(col);
  state.stats.arrivals++;
  log(state, `${col.name} joins the colony, pack on their back and hope in their eyes.`);
  return col;
}

export function addResource(state, res, n) {
  const cap = storageCap(state);
  state.resources[res] = Math.max(0, Math.min(cap, state.resources[res] + n));
}
