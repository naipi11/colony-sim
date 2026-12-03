// Emberfall Colony — render.js
// Everything the eye sees: the valley tiles, the buildings with their own
// silhouettes, colonists at work with their names over their heads, and the
// light of day turning to night.

import { TILE, MAP_W, MAP_H, BUILDINGS, SEASONS } from './config.js';
import { tileAt, tileCenter, placementError } from './world.js';
import { hash2 } from './random.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function terrainColor(t, state) {
  const winter = state.seasonIndex === 3;
  const autumn = state.seasonIndex === 2;
  const v = t.decor;
  if (winter) return v < 0.5 ? '#e8eef4' : '#dde7f0';
  if (t.terrain === 'water') return '#4d8fd1';
  if (t.terrain === 'rock') return v < 0.5 ? '#8d8d94' : '#7d7d84';
  if (t.terrain === 'forest') return '#4e7a34';
  if (t.terrain === 'berries') return '#6da344';
  if (t.terrain === 'flowers') return autumn ? '#b98a4e' : '#79b657';
  if (autumn) return v < 0.5 ? '#a8873f' : '#9c7c39';
  return v < 0.5 ? '#6faf4e' : '#66a548';
}

function drawTerrain(ctx, state) {
  for (const t of state.tiles) {
    const x = t.tx * TILE, y = t.ty * TILE;
    ctx.fillStyle = terrainColor(t, state);
    ctx.fillRect(x, y, TILE, TILE);
    // speckles so the ground does not look flat
    const h = hash2(t.tx * 3 + 1, t.ty * 3 + 2, state.seed);
    if (h < 0.35) {
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(x + 6 + h * 18, y + 8 + h * 14, 3, 3);
    }
    if (t.terrain === 'water') {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      const wob = Math.sin(state.clock * 1.5 + t.tx + t.ty) * 3;
      ctx.beginPath();
      ctx.moveTo(x + 6, y + 12 + wob);
      ctx.lineTo(x + 30, y + 12 + wob);
      ctx.moveTo(x + 6, y + 24 - wob);
      ctx.lineTo(x + 30, y + 24 - wob);
      ctx.stroke();
    }
    if (t.terrain === 'forest') drawTree(ctx, x + TILE / 2, y + TILE / 2, state);
    if (t.terrain === 'rock') {
      ctx.fillStyle = '#6a6a72';
      ctx.beginPath();
      ctx.arc(x + 14, y + 20, 8, 0, Math.PI * 2);
      ctx.arc(x + 24, y + 24, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(x + 12, y + 17, 3, 0, Math.PI * 2); ctx.fill();
    }
    if (t.terrain === 'berries') {
      ctx.fillStyle = '#3f6b2a';
      ctx.beginPath(); ctx.arc(x + 18, y + 18, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c94f7a';
      for (const [bx, by] of [[13, 14], [22, 18], [16, 24]]) {
        ctx.beginPath(); ctx.arc(x + bx, y + by, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (t.terrain === 'flowers') {
      ctx.fillStyle = '#e8e06a';
      for (const [fx, fy] of [[10, 12], [24, 20], [18, 28]]) {
        ctx.beginPath(); ctx.arc(x + fx, y + fy, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawTree(ctx, cx, cy, state) {
  const winter = state.seasonIndex === 3;
  const autumn = state.seasonIndex === 2;
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(cx - 2, cy + 2, 4, 10);
  ctx.fillStyle = winter ? '#cfe0ea' : autumn ? '#d98a3d' : '#3c6b28';
  ctx.beginPath();
  ctx.arc(cx - 6, cy - 2, 8, 0, Math.PI * 2);
  ctx.arc(cx + 6, cy - 4, 8, 0, Math.PI * 2);
  ctx.arc(cx, cy - 10, 9, 0, Math.PI * 2);
  ctx.fill();
}

const BUILDING_COLORS = {
  hut: { wall: '#e8d3a8', roof: '#b5543c' },
  lumber: { wall: '#c9a06a', roof: '#7a5230' },
  quarry: { wall: '#9a9aa2', roof: '#6a6a72' },
  farm: { wall: '#8a6b3d', roof: '#c9a83c' },
  kitchen: { wall: '#e8d3a8', roof: '#c96a3c' },
  workshop: { wall: '#8d8578', roof: '#4a4a52' },
  storehouse: { wall: '#b98d5a', roof: '#6b4a2f' },
  well: { wall: '#9a9aa2', roof: '#4d8fd1' },
  torch: { wall: '#6b4a2f', roof: '#e07830' },
  wall: { wall: '#8a6b3d', roof: '#6b4a2f' },
};

function drawBuilding(ctx, state, b) {
  const def = BUILDINGS[b.type];
  const x = b.tx * TILE, y = b.ty * TILE;
  const w = b.w * TILE, h = b.h * TILE;
  const col = BUILDING_COLORS[b.type] || { wall: '#aaa', roof: '#666' };
  if (!b.built) {
    // Construction site: scaffolding, planks and a progress bar.
    ctx.fillStyle = 'rgba(120,90,50,0.35)';
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    ctx.strokeStyle = '#8a6b3d';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 4); ctx.lineTo(x + w - 4, y + h - 4);
    ctx.moveTo(x + w - 4, y + 4); ctx.lineTo(x + 4, y + h - 4);
    ctx.stroke();
    ctx.fillStyle = '#c9a06a';
    ctx.fillRect(x + w / 2 - 10, y + h / 2 - 4, 20, 8);
    // progress bar
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x + 4, y - 8, w - 8, 6);
    ctx.fillStyle = '#e0a83c';
    ctx.fillRect(x + 4, y - 8, (w - 8) * b.progress, 6);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(b.progress * 100)}%`, x + w / 2, y - 11);
    return;
  }
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(x + 4, y + h - 6, w - 4, 6);
  // walls
  ctx.fillStyle = col.wall;
  roundRect(ctx, x + 3, y + 8, w - 6, h - 11, 3);
  ctx.fill();
  // roof
  ctx.fillStyle = col.roof;
  ctx.beginPath();
  ctx.moveTo(x + 1, y + 12);
  ctx.lineTo(x + w / 2, y - 2);
  ctx.lineTo(x + w - 1, y + 12);
  ctx.closePath();
  ctx.fill();
  // door + window
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(x + w / 2 - 5, y + h - 16, 10, 13);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(x + 6, y + h - 22, 7, 7);
  ctx.fillRect(x + w - 13, y + h - 22, 7, 7);
  if (b.type === 'farm') {
    // crop rows inside the plot
    ctx.fillStyle = state.seasonIndex === 3 ? '#dfe9f2' : state.seasonIndex === 2 ? '#e0b83c' : '#7ec850';
    for (let r = 0; r < 3; r++) {
      ctx.fillRect(x + 8, y + 18 + r * 14, w - 16, 7);
    }
  }
  if (b.type === 'well') {
    ctx.fillStyle = '#4d8fd1';
    ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2 + 4, 9, 0, Math.PI * 2); ctx.fill();
  }
  if (b.type === 'torch') {
    const flick = Math.sin(state.clock * 6 + b.id) * 2;
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath(); ctx.arc(x + w / 2, y + 8 + flick, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath(); ctx.arc(x + w / 2, y + 9 + flick, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  if (b.type === 'wall') {
    ctx.fillStyle = '#8a6b3d';
    for (let i = 0; i < 4; i++) ctx.fillRect(x + 4 + i * 8, y + 6, 5, h - 12);
  }
  // building label
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.font = '9px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(def.label, x + w / 2, y + h - 1);
}

function drawColonist(ctx, state, c) {
  const bob = c.state === 'walk' ? Math.sin(c.workAnim * 2) * 1.5 : 0;
  const x = c.x, y = c.y + bob;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x, c.y + 11, 8, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  // legs
  ctx.strokeStyle = '#3a2e22';
  ctx.lineWidth = 2.5;
  const step = c.state === 'walk' ? Math.sin(c.workAnim * 2) * 3 : 0;
  ctx.beginPath();
  ctx.moveTo(x - 2, c.y + 4); ctx.lineTo(x - 2 + step, c.y + 11);
  ctx.moveTo(x + 2, c.y + 4); ctx.lineTo(x + 2 - step, c.y + 11);
  ctx.stroke();
  // tunic
  ctx.fillStyle = c.color;
  roundRect(ctx, x - 6, c.y - 4, 12, 10, 4);
  ctx.fill();
  // head
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(x, c.y - 8, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath(); ctx.arc(x, c.y - 10, 5, Math.PI, Math.PI * 2); ctx.fill();
  // working swing
  if (c.state === 'work') {
    const sw = Math.sin(c.workAnim) * 6;
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 5, c.y - 2); ctx.lineTo(x + 10 + sw, c.y - 10 - Math.abs(sw)); ctx.stroke();
  }
  // carried goods
  if (c.carry) {
    ctx.fillStyle = c.carry === 'wood' ? '#8a6b3d' : c.carry === 'stone' ? '#8d8d94'
      : c.carry === 'grain' ? '#e0b83c' : c.carry === 'meals' ? '#d94f3d' : '#9aa2b0';
    ctx.beginPath(); ctx.arc(x - 9, c.y - 6, 4, 0, Math.PI * 2); ctx.fill();
  }
  // name label
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.strokeText(c.name, x, c.y - 18);
  ctx.fillStyle = '#fff';
  ctx.fillText(c.name, x, c.y - 18);
  // tiny job icon under the name when working
  if (c.state === 'work') {
    ctx.font = '9px sans-serif';
    ctx.fillText('⚒', x, c.y - 28);
  }
  if (c.state === 'rest') {
    ctx.font = '10px sans-serif';
    ctx.fillText('💤', x + 10, c.y - 16);
  }
  if (c.hunger < 30) {
    ctx.font = '10px sans-serif';
    ctx.fillText('🍽', x + 10, c.y - 26);
  }
  // selection ring
  if (state.selected?.kind === 'colonist' && state.selected.id === c.id) {
    ctx.strokeStyle = '#ffd23c';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, c.y, 15, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawPlacementGhost(ctx, state) {
  if (!state.buildChoice || !state.hover) return;
  const def = BUILDINGS[state.buildChoice];
  const x = state.hover.tx * TILE, y = state.hover.ty * TILE;
  const err = placementError(state, state.buildChoice, state.hover.tx, state.hover.ty);
  ctx.fillStyle = err ? 'rgba(217,60,40,0.45)' : 'rgba(80,200,90,0.45)';
  ctx.fillRect(x, y, def.w * TILE, def.h * TILE);
  ctx.strokeStyle = err ? '#d93c28' : '#3fae5f';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, def.w * TILE - 2, def.h * TILE - 2);
  if (err) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(err, x + (def.w * TILE) / 2, y - 6);
  }
}

function drawNightTint(ctx, state) {
  const t = state.timeOfDay;
  let alpha = 0;
  if (t > 0.8) alpha = (t - 0.8) / 0.2 * 0.45;
  else if (t < 0.05) alpha = 0.45 * (1 - t / 0.05);
  else if (t > 0.65) alpha = (t - 0.65) / 0.15 * 0.25;
  if (alpha <= 0) return;
  ctx.fillStyle = `rgba(10,16,48,${alpha.toFixed(3)})`;
  ctx.fillRect(0, 0, MAP_W * TILE, MAP_H * TILE);
  // torch glow
  for (const b of state.buildings) {
    if (b.type !== 'torch' || !b.built) continue;
    const cx = (b.tx + 0.5) * TILE, cy = (b.ty + 0.5) * TILE;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 70);
    g.addColorStop(0, 'rgba(255,180,60,0.35)');
    g.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, 70, 0, Math.PI * 2); ctx.fill();
  }
}

export function render(ctx, state) {
  ctx.clearRect(0, 0, MAP_W * TILE, MAP_H * TILE);
  drawTerrain(ctx, state);
  // subtle grid
  ctx.strokeStyle = 'rgba(0,0,0,0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= MAP_W; x++) { ctx.moveTo(x * TILE, 0); ctx.lineTo(x * TILE, MAP_H * TILE); }
  for (let y = 0; y <= MAP_H; y++) { ctx.moveTo(0, y * TILE); ctx.lineTo(MAP_W * TILE, y * TILE); }
  ctx.stroke();
  for (const b of state.buildings) drawBuilding(ctx, state, b);
  // hover highlight
  if (state.hover && !state.buildChoice) {
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(state.hover.tx * TILE, state.hover.ty * TILE, TILE, TILE);
  }
  drawPlacementGhost(ctx, state);
  // colonists sorted by y so nearer ones draw on top
  const sorted = [...state.colonists].sort((a, b) => a.y - b.y);
  for (const c of sorted) drawColonist(ctx, state, c);
  drawNightTint(ctx, state);
  // winter snowfall
  if (state.seasonIndex === 3) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 40; i++) {
      const sx = (hash2(i, 7, state.seed) * MAP_W * TILE + state.clock * 12 * (i % 3 + 1)) % (MAP_W * TILE);
      const sy = (hash2(i, 11, state.seed) * MAP_H * TILE + state.clock * 22) % (MAP_H * TILE);
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
}
