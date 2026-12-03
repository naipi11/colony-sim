// Emberfall Colony — economy.js
// The clock: days roll into seasons, colonists eat, travellers arrive,
// the valley throws events at the settlement, and the game is won or lost.

import { DAY_SECONDS, SEASONS, SEASON_DAYS, MEAL_PER_DAY, NEWCOMER_EVERY_DAYS, WIN_DAY, WIN_POPULATION } from './config.js';
import { addColonist, log, popRoom, seasonName } from './world.js';
import { makeRng } from './random.js';

const EVENTS = [
  {
    id: 'trader', weight: 3,
    run(state) {
      const gain = 6 + Math.floor(state.day / 4);
      state.resources.tools = Math.min(99, state.resources.tools + 1);
      log(state, `🛖 A travelling trader swaps ${gain} wood for a fine tool. (+1 Tools)`);
      state.resources.wood = Math.max(0, state.resources.wood - gain);
      return 'A trader passed through';
    },
  },
  {
    id: 'harvest', weight: 2,
    run(state) {
      if (state.seasonIndex === 3) return null;
      state.resources.grain += 8;
      log(state, '🌾 Wild grain ripens on the hillside. Foragers bring in +8 Grain.');
      return 'A good harvest';
    },
  },
  {
    id: 'storm', weight: 2,
    run(state) {
      const built = state.buildings.filter((b) => b.built);
      if (!built.length) return null;
      const victim = built[Math.floor(Math.random() * built.length)];
      victim.progress = Math.max(0.4, (victim.progress || 1) - 0.4);
      if (victim.progress < 1) victim.built = false;
      log(state, `⛈️ A storm tears at the ${victim.type}. It needs repairs — send a Builder.`);
      return 'A storm hit';
    },
  },
  {
    id: 'wolves', weight: 1,
    run(state) {
      for (const c of state.colonists) {
        c.energy = Math.max(5, c.energy - 15);
      }
      log(state, '🐺 Wolves howl beyond the treeline all night. Everyone is shaken and tired.');
      return 'Wolves in the night';
    },
  },
  {
    id: 'berries', weight: 2,
    run(state) {
      state.resources.meals += 4;
      log(state, '🫐 Children find a berry thicket. +4 Meals.');
      return 'Berry picking';
    },
  },
];

function pickEvent(state) {
  const rng = makeRng(state.seed * 7 + state.day * 101);
  const total = EVENTS.reduce((s, e) => s + e.weight, 0);
  let roll = rng() * total;
  for (const e of EVENTS) {
    roll -= e.weight;
    if (roll <= 0) return e;
  }
  return EVENTS[0];
}

// Advance the clock by dt game-seconds. Returns true when a new day dawned.
export function advanceClock(state, dt) {
  state.clock += dt;
  state.timeOfDay = (state.clock / DAY_SECONDS) % 1;
  if (state.clock < DAY_SECONDS) return false;
  state.clock -= DAY_SECONDS;
  state.day += 1;
  state.stats.daysSurvived = state.day - 1;
  onNewDay(state);
  return true;
}

function onNewDay(state) {
  // Season turns every SEASON_DAYS days.
  const seasonIndex = Math.floor((state.day - 1) / SEASON_DAYS) % 4;
  if (seasonIndex !== state.seasonIndex) {
    state.seasonIndex = seasonIndex;
    log(state, `🍂 ${seasonName(state)} arrives. ${seasonAdvice(state)}`);
  }
  // Everyone eats. Meals first, then raw grain.
  const mouths = state.colonists.length;
  const need = mouths * MEAL_PER_DAY;
  let eaten = 0;
  const fromMeals = Math.min(state.resources.meals, need);
  state.resources.meals -= fromMeals; eaten += fromMeals;
  const fromGrain = Math.min(state.resources.grain, need - eaten);
  state.resources.grain -= fromGrain; eaten += fromGrain;
  if (eaten < need) {
    for (const c of state.colonists) c.hunger = Math.max(0, c.hunger - 25);
    log(state, `🍽️ Not enough food! ${need - eaten} colonist(s) went hungry. Build a Farm and a Kitchen.`);
  }
  // A traveller arrives when there is room.
  state.nextArrivalIn -= 1;
  if (state.nextArrivalIn <= 0) {
    state.nextArrivalIn = NEWCOMER_EVERY_DAYS;
    if (state.colonists.length < popRoom(state)) {
      addColonist(state);
    } else {
      log(state, 'A traveller passes by — no room in the colony. Build a Hut.');
    }
  }
  // A random event every few days.
  state.eventCooldown -= 1;
  if (state.eventCooldown <= 0) {
    state.eventCooldown = 3 + Math.floor(Math.random() * 3);
    const ev = pickEvent(state);
    const note = ev.run(state);
    if (note) state.message = note;
  }
  // Saplings regrow: a cleared forest tile may sprout again.
  const rng = makeRng(state.seed + state.day * 31);
  for (const t of state.tiles) {
    if (t.terrain === 'grass' && !t.building && rng() < 0.012) t.terrain = 'forest';
  }
  // Tools wear out slowly.
  if (state.resources.tools > 0 && Math.random() < 0.25) state.resources.tools -= 1;
  checkEnd(state);
}

function seasonAdvice(state) {
  switch (state.seasonIndex) {
    case 0: return 'Fields are ready to sow.';
    case 1: return 'Long days — gather while you can.';
    case 2: return 'Stockpile food before the cold.';
    default: return 'Farms sleep under snow. Live off stores.';
  }
}

export function checkEnd(state) {
  if (state.gameOver || state.victory) return;
  if (state.colonists.length === 0) {
    state.gameOver = true;
    log(state, 'The last colonist is gone. Emberfall falls silent.');
    return;
  }
  if (state.colonists.length >= WIN_POPULATION) {
    state.victory = true;
    state.victoryReason = `Fourteen souls call Emberfall home — a thriving colony!`;
  } else if (state.day >= WIN_DAY) {
    state.victory = true;
    state.victoryReason = `Forty days in the valley — Emberfall endures!`;
  }
}

export function timeLabel(state) {
  const h = Math.floor(state.timeOfDay * 24);
  const m = Math.floor((state.timeOfDay * 24 - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function dayPhase(state) {
  const t = state.timeOfDay;
  if (t < 0.05) return 'Night';
  if (t < 0.12) return 'Dawn';
  if (t < 0.45) return 'Morning';
  if (t < 0.65) return 'Afternoon';
  if (t < 0.8) return 'Dusk';
  return 'Night';
}
