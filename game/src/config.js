// Emberfall Colony — config.js
// Every tunable number, building definition, job and colonist name lives here
// so the balance of the whole game can be read in one place.

export const TILE = 36;
export const MAP_W = 26;
export const MAP_H = 18;
export const DAY_SECONDS = 48; // real seconds per game day at 1x speed
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const SEASON_DAYS = 10;
export const SEASON_TINTS = {
  Spring: '#7ec850',
  Summer: '#5da83c',
  Autumn: '#c98a3d',
  Winter: '#dfe9f2',
};

export const COLONIST_NAMES = [
  'Mira', 'Bram', 'Sella', 'Odo', 'Wren', 'Keth',
  'Lina', 'Tam', 'Ivo', 'Nessa', 'Pell', 'Runa',
  'Ash', 'Bryn', 'Corin', 'Della', 'Emric', 'Faye',
];

export const TUNIC_COLORS = [
  '#d94f3d', '#3d7dd9', '#e0a83c', '#4fae5f',
  '#9b5fd9', '#d97ba8', '#3db8b0', '#e0703c',
  '#7a8c3d', '#5f6fd9', '#c25f7a', '#3d9e7a',
];

// Jobs: what each colonist can be told to do. `need` is the building a job
// works out of (null = works the wild map).
export const JOBS = {
  woodcutter: { label: 'Woodcutter', icon: '🪓', need: 'lumber', verb: 'felling trees' },
  miner: { label: 'Miner', icon: '⛏️', need: 'quarry', verb: 'breaking rock' },
  farmer: { label: 'Farmer', icon: '🌾', need: 'farm', verb: 'tending crops' },
  cook: { label: 'Cook', icon: '🍲', need: 'kitchen', verb: 'cooking meals' },
  builder: { label: 'Builder', icon: '🔨', need: null, verb: 'raising walls' },
  smith: { label: 'Smith', icon: '⚒️', need: 'workshop', verb: 'forging tools' },
  hauler: { label: 'Hauler', icon: '📦', need: null, verb: 'hauling goods' },
};
export const JOB_ORDER = ['woodcutter', 'miner', 'farmer', 'cook', 'builder', 'smith', 'hauler'];

// Buildings: cost, footprint in tiles, what they do. Chains:
// forest --lumber--> wood --workshop--> tools ; rock --quarry--> stone
// farm --grain--> kitchen --meals--> fed colonists ; hut --> room for newcomers.
export const BUILDINGS = {
  hut: {
    label: 'Hut', icon: '🏠', cost: { wood: 10 }, w: 2, h: 2,
    desc: 'A warm home. +4 population room.',
    room: 4, workers: 0,
  },
  lumber: {
    label: 'Lumber Camp', icon: '🪓', cost: { wood: 8 }, w: 2, h: 2,
    desc: 'Woodcutters fell trees here. +Wood.',
    workers: 3, produces: 'wood',
  },
  quarry: {
    label: 'Quarry', icon: '⛏️', cost: { wood: 10, stone: 6 }, w: 2, h: 2,
    desc: 'Miners break rock here. +Stone.',
    workers: 3, produces: 'stone',
  },
  farm: {
    label: 'Farm', icon: '🌾', cost: { wood: 6 }, w: 3, h: 2,
    desc: 'Farmers grow grain. No yield in Winter.',
    workers: 3, produces: 'grain',
  },
  kitchen: {
    label: 'Kitchen', icon: '🍲', cost: { wood: 12, stone: 8 }, w: 2, h: 2,
    desc: 'Cooks turn 2 grain into 3 meals.',
    workers: 2, converts: { from: 'grain', fromN: 2, to: 'meals', toN: 3 },
  },
  workshop: {
    label: 'Workshop', icon: '⚒️', cost: { wood: 15, stone: 10 }, w: 2, h: 2,
    desc: 'Smiths forge tools: 2 wood + 1 stone = 1 tool. Tools speed all work.',
    workers: 2, converts: { from: 'wood', fromN: 2, extra: 'stone', extraN: 1, to: 'tools', toN: 1 },
  },
  storehouse: {
    label: 'Storehouse', icon: '📦', cost: { wood: 8, stone: 4 }, w: 2, h: 2,
    desc: 'Keeps goods dry. +150 storage.',
    workers: 0, storage: 150,
  },
  well: {
    label: 'Well', icon: '💧', cost: { stone: 4 }, w: 1, h: 1,
    desc: 'Fresh water. Colonists rest better nearby.',
    workers: 0,
  },
  torch: {
    label: 'Torch', icon: '🔥', cost: { wood: 2 }, w: 1, h: 1,
    desc: 'Light for dark nights. Lifts spirits.',
    workers: 0,
  },
  wall: {
    label: 'Palisade', icon: '🪵', cost: { wood: 3 }, w: 1, h: 1,
    desc: 'A stout wooden wall segment.',
    workers: 0,
  },
};
export const BUILD_ORDER = [
  'hut', 'lumber', 'quarry', 'farm', 'kitchen',
  'workshop', 'storehouse', 'well', 'torch', 'wall',
];

export const RESOURCE_DEFS = {
  wood: { label: 'Wood', icon: '🪵' },
  stone: { label: 'Stone', icon: '🪨' },
  grain: { label: 'Grain', icon: '🌾' },
  meals: { label: 'Meals', icon: '🍲' },
  tools: { label: 'Tools', icon: '⚒️' },
};
export const RESOURCE_ORDER = ['wood', 'stone', 'grain', 'meals', 'tools'];

export const START_RESOURCES = { wood: 30, stone: 12, grain: 10, meals: 8, tools: 0 };
export const BASE_STORAGE = 120;
export const BASE_POP_ROOM = 6; // the landing camp itself shelters six
export const MEAL_PER_DAY = 1; // each colonist eats one meal (or grain) a day
export const NEWCOMER_EVERY_DAYS = 5; // a traveller joins if there is room
export const WIN_POPULATION = 14;
export const WIN_DAY = 40;

export const OBJECTIVES = [
  { id: 'house', text: 'Build a Hut so travellers can move in', done: (s) => s.buildings.some((b) => b.type === 'hut' && b.built) },
  { id: 'pop8', text: 'Grow the colony to 8 colonists', done: (s) => s.colonists.length >= 8 },
  { id: 'kitchen', text: 'Build a Kitchen and cook 10 meals', done: (s) => s.stats.mealsCooked >= 10 },
  { id: 'tools', text: 'Forge 5 tools at a Workshop', done: (s) => s.stats.toolsForged >= 5 },
  { id: 'thrive', text: 'Reach 14 colonists or survive to Day 40', done: (s) => s.colonists.length >= WIN_POPULATION || s.day >= WIN_DAY },
];
