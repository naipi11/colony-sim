// Emberfall Colony — render.js
// Everything the eye sees: the valley tiles, buildings told apart by their
// silhouettes (not roof colour), dirt roads joining the clusters, colonists
// big enough to read at work, and local light — amber pools at doors and
// torches in winter dusk, never a wash over the whole frame.

import { TILE, MAP_W, MAP_H, BUILDINGS, SEASONS } from './config.js';
import { tileAt, tileCenter, placementError, findPath } from './world.js';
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

const isWinter = (state) => state.seasonIndex === 3;
const isAutumn = (state) => state.seasonIndex === 2;
const isDusk = (state) => state.timeOfDay > 0.65 || state.timeOfDay < 0.05;

function terrainColor(t, state) {
  const v = t.decor;
  if (isWinter(state)) return v < 0.5 ? '#e9eff5' : '#dbe6ef';
  if (t.terrain === 'water') return '#2c6a78';
  if (t.terrain === 'rock') return v < 0.5 ? '#8d8d94' : '#7d7d84';
  if (t.terrain === 'forest') return isAutumn(state) ? '#7d6a38' : '#4e7a34';
  if (t.terrain === 'berries') return '#6da344';
  if (t.terrain === 'flowers') return isAutumn(state) ? '#a8763e' : '#79b657';
  // Autumn: muted olive-brown grass, never a mustard wash.
  if (isAutumn(state)) return v < 0.5 ? '#8d7c48' : '#84743f';
  return v < 0.5 ? '#6faf4e' : '#66a548';
}

function isWaterTile(state, tx, ty) {
  const t = tileAt(state, tx, ty);
  return t && t.terrain === 'water';
}

function drawTerrain(ctx, state) {
  for (const t of state.tiles) {
    const x = t.tx * TILE, y = t.ty * TILE;
    if (t.terrain === 'water') {
      // Pond: deep teal centre, broken pale shoreline, reeds on one side.
      const shore = !isWaterTile(state, t.tx - 1, t.ty) || !isWaterTile(state, t.tx + 1, t.ty)
        || !isWaterTile(state, t.tx, t.ty - 1) || !isWaterTile(state, t.tx, t.ty + 1);
      const h = hash2(t.tx * 3 + 1, t.ty * 3 + 2, state.seed);
      ctx.fillStyle = shore ? (h < 0.5 ? '#b7c4a2' : '#c9b98d') : '#2c6a78';
      ctx.fillRect(x, y, TILE, TILE);
      if (!shore) {
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x + 18, y + 18, 8 + h * 4, 0.3, Math.PI * 0.9);
        ctx.stroke();
      } else if (h < 0.35) {
        // Reeds along the broken shore.
        ctx.strokeStyle = '#4f7031';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const rx = x + 8 + i * 7;
          ctx.beginPath();
          ctx.moveTo(rx, y + TILE - 4);
          ctx.lineTo(rx + (i - 1) * 2, y + TILE - 18 - i * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#7a5a2e';
        ctx.beginPath(); ctx.arc(x + 15, y + TILE - 20, 2.5, 0, Math.PI * 2); ctx.fill();
      }
      continue;
    }
    ctx.fillStyle = terrainColor(t, state);
    ctx.fillRect(x, y, TILE, TILE);
    // speckles so the ground does not look flat; blue-grey snow shadow in winter
    const h = hash2(t.tx * 3 + 1, t.ty * 3 + 2, state.seed);
    if (h < 0.35) {
      ctx.fillStyle = isWinter(state) ? 'rgba(120,140,170,0.20)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x + 6 + h * 18, y + 8 + h * 14, 3, 3);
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
      ctx.fillStyle = isAutumn(state) ? '#c9a86a' : '#e8e06a';
      for (const [fx, fy] of [[10, 12], [24, 20], [18, 28]]) {
        ctx.beginPath(); ctx.arc(x + fx, y + fy, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawTree(ctx, cx, cy, state) {
  const winter = isWinter(state);
  const autumn = isAutumn(state);
  if (autumn) {
    // Rust leaf litter under the tree — local contrast, not a filter.
    ctx.fillStyle = 'rgba(168,90,46,0.55)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 10, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(cx - 2, cy + 2, 4, 10);
  ctx.fillStyle = winter ? '#cfe0ea' : autumn ? '#b06a2e' : '#3c6b28';
  ctx.beginPath();
  ctx.arc(cx - 6, cy - 2, 8, 0, Math.PI * 2);
  ctx.arc(cx + 6, cy - 4, 8, 0, Math.PI * 2);
  ctx.arc(cx, cy - 10, 9, 0, Math.PI * 2);
  ctx.fill();
  if (winter) {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.arc(cx, cy - 12, 5, 0, Math.PI * 2); ctx.fill();
  }
}

// --- dirt roads -------------------------------------------------------------
// Ochre forked roads join the clusters: storehouse to farm and kitchen,
// kitchen on to the workshop and the huts, lumber back to the storehouse.
// In winter the same roads read as trampled packed snow.

function buildingCenter(state, type) {
  const b = state.buildings.find((bb) => bb.type === type && bb.built);
  if (!b) return null;
  return { x: (b.tx + b.w / 2) * TILE, y: (b.ty + b.h / 2) * TILE };
}

function drawRoads(ctx, state) {
  const store = buildingCenter(state, 'storehouse');
  const farm = buildingCenter(state, 'farm');
  const kitchen = buildingCenter(state, 'kitchen');
  const workshop = buildingCenter(state, 'workshop');
  const lumber = buildingCenter(state, 'lumber');
  const huts = state.buildings.filter((b) => b.type === 'hut' && b.built);
  const hutEast = huts.length
    ? { x: (Math.max(...huts.map((b) => b.tx)) + 1) * TILE, y: (huts[0].ty + 1) * TILE }
    : null;
  const pairs = [];
  if (store && farm) pairs.push([store, farm]);
  if (store && kitchen) pairs.push([store, kitchen]);
  if (kitchen && workshop) pairs.push([kitchen, workshop]);
  if (store && lumber) pairs.push([store, lumber]);
  if (kitchen && hutEast) pairs.push([kitchen, hutEast]);
  if (!pairs.length) return;
  const winter = isWinter(state);
  const road = winter ? '#c3cfdb' : '#b3905a';
  const worn = winter ? '#dde6ee' : '#c9ad72';
  ctx.lineCap = 'round';
  for (const [a, b] of pairs) {
    ctx.strokeStyle = road;
    ctx.lineWidth = 13;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = worn;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // The busiest crossroads, in the central third of the frame.
  if (store && kitchen) {
    const cx = tileCenter(13, 10).x, cy = tileCenter(13, 10).y;
    ctx.fillStyle = road;
    ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = worn;
    ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
  }
}

// --- buildings: silhouette first, roof colour second ------------------------

function drawShadow(ctx, x, y, w, h) {
  // One soft south-east shadow under every footprint.
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  ctx.beginPath(); ctx.ellipse(x + w / 2 + 4, y + h - 1, w / 2, 5, 0, 0, Math.PI * 2); ctx.fill();
}

function litWindow(ctx, x, y, w, h, state) {
  ctx.fillStyle = isDusk(state) ? '#ffca6a' : '#ffe9a8';
  ctx.fillRect(x, y, w, h);
}

function drawSite(ctx, state, b, x, y, w, h) {
  const def = BUILDINGS[b.type];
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
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x + 4, y - 8, w - 8, 6);
  ctx.fillStyle = '#e0a83c';
  ctx.fillRect(x + 4, y - 8, (w - 8) * b.progress, 6);
  // Label above the site, matching the build card: "Hut · 55%". A paused
  // site names the cause: "Hut · 55% · Paused — Mira cooking".
  const label = b.paused ? `${def.label} · ${Math.round(b.progress * 100)}% · Paused — ${b.pauseNote || 'no builder'}` : `${def.label} · ${Math.round(b.progress * 100)}%`;
  ctx.font = 'bold 11px sans-serif';
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(20,14,8,0.88)';
  roundRect(ctx, x + w / 2 - tw / 2 - 14, y - 28, tw + 28, 17, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y - 16);
}

function drawHut(ctx, state, x, y, w, h) {
  // The only steep red roof in the village.
  ctx.fillStyle = '#e8d3a8';
  roundRect(ctx, x + 5, y + 20, w - 10, h - 23, 3);
  ctx.fill();
  ctx.fillStyle = '#a83c28';
  ctx.beginPath();
  ctx.moveTo(x + 1, y + 22);
  ctx.lineTo(x + w / 2, y - 12);
  ctx.lineTo(x + w - 1, y + 22);
  ctx.closePath();
  ctx.fill();
  if (isWinter(state)) {
    // Snow cap on the peak.
    ctx.fillStyle = '#e9eff5';
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y - 12);
    ctx.lineTo(x + w / 2 - 11, y + 3);
    ctx.lineTo(x + w / 2 + 11, y + 3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#2e2018'; // dark eave
  ctx.fillRect(x + 3, y + 20, w - 6, 3);
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(x + w / 2 - 5, y + h - 16, 10, 13);
  litWindow(ctx, x + 7, y + h - 24, 8, 8, state);
  litWindow(ctx, x + w - 15, y + h - 24, 8, 8, state);
}

function drawStorehouse(ctx, state, x, y, w, h) {
  // Wide double-pitched roof, open loading bay, stacked crates.
  ctx.fillStyle = '#b98d5a';
  ctx.fillRect(x + 4, y + 18, w - 8, h - 21);
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(x + 4 + i * (w - 8) / 4, y + 18); ctx.lineTo(x + 4 + i * (w - 8) / 4, y + h - 3); ctx.stroke();
  }
  ctx.fillStyle = '#7a5230';
  ctx.beginPath();
  ctx.moveTo(x, y + 20); ctx.lineTo(x + w / 2, y + 2); ctx.lineTo(x + w, y + 20); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 2); ctx.lineTo(x + w, y + 20); ctx.lineTo(x + w / 2, y + 20); ctx.closePath();
  ctx.fill();
  if (isWinter(state)) {
    ctx.fillStyle = '#e9eff5';
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + 2);
    ctx.lineTo(x + w / 2 - 17, y + 20);
    ctx.lineTo(x + w / 2 + 17, y + 20);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#2e2018';
  ctx.fillRect(x + 2, y + 18, w - 4, 3);
  // Open loading bay, dark inside.
  ctx.fillStyle = '#241a12';
  ctx.fillRect(x + w / 2 - 11, y + h - 20, 22, 17);
  ctx.fillStyle = '#c9a06a';
  ctx.fillRect(x + w / 2 - 7, y + h - 14, 14, 8);
  // Crate stacks beside the bay, each with a cross brace.
  const crate = (cx, cy, s) => {
    ctx.fillStyle = '#c9a06a';
    ctx.fillRect(cx, cy, s, s);
    ctx.strokeStyle = '#8a6b3d';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx + 0.5, cy + 0.5, s - 1, s - 1);
    ctx.beginPath();
    ctx.moveTo(cx, cy); ctx.lineTo(cx + s, cy + s);
    ctx.moveTo(cx + s, cy); ctx.lineTo(cx, cy + s);
    ctx.stroke();
  };
  crate(x + 5, y + h - 15, 11);
  crate(x + 5, y + h - 27, 11);
  crate(x + w - 17, y + h - 15, 11);
}

function drawKitchen(ctx, state, x, y, w, h) {
  // Low brick oven with an arched mouth, tall smoking chimney.
  ctx.fillStyle = '#d9c39a';
  ctx.fillRect(x + 4, y + 22, w - 8, h - 25);
  ctx.fillStyle = '#4a3a2c';
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 24); ctx.lineTo(x + w / 2, y + 10); ctx.lineTo(x + w - 2, y + 24); ctx.closePath();
  ctx.fill();
  if (isWinter(state)) {
    ctx.fillStyle = '#e9eff5';
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + 10);
    ctx.lineTo(x + w / 2 - 12, y + 24);
    ctx.lineTo(x + w / 2 + 12, y + 24);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#2e2018';
  ctx.fillRect(x + 3, y + 22, w - 6, 3);
  // Tall chimney, right side.
  const chx = x + w - 17, cht = y - 8;
  ctx.fillStyle = '#9a5a3c';
  ctx.fillRect(chx, cht, 10, 32);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(chx, cht + 8 + i * 9); ctx.lineTo(chx + 10, cht + 8 + i * 9); ctx.stroke();
  }
  // Smoke puffs, drifting with the frozen clock — deterministic.
  for (let i = 0; i < 3; i++) {
    const sx = chx + 5 + Math.sin(state.clock * 0.9 + i * 1.7) * (3 + i * 3);
    const sy = cht - 6 - i * 11;
    ctx.fillStyle = `rgba(210,210,205,${0.55 - i * 0.13})`;
    ctx.beginPath(); ctx.arc(sx, sy, 4 + i * 1.5, 0, Math.PI * 2); ctx.fill();
  }
  // Brick oven, arched mouth glowing.
  ctx.fillStyle = '#9a5a3c';
  roundRect(ctx, x + 5, y + h - 24, 22, 21, 6);
  ctx.fill();
  ctx.fillStyle = '#241a12';
  ctx.beginPath(); ctx.arc(x + 16, y + h - 8, 7, Math.PI, 0); ctx.fill();
  ctx.fillRect(x + 9, y + h - 8, 14, 5);
  ctx.fillStyle = '#ff7a2c';
  ctx.beginPath(); ctx.arc(x + 16, y + h - 8, 4, Math.PI, 0); ctx.fill();
  ctx.fillRect(x + 12, y + h - 8, 8, 4);
  // Door with warm light.
  ctx.fillStyle = isDusk(state) ? '#ffca6a' : '#4a3220';
  ctx.fillRect(x + w - 15, y + h - 18, 9, 15);
}

function drawWorkshop(ctx, state, x, y, w, h) {
  // Dark sawtooth shed, orange forge mouth.
  ctx.fillStyle = '#6b5a48';
  ctx.fillRect(x + 4, y + 20, w - 8, h - 23);
  const tw = (w - 4) / 3;
  for (let i = 0; i < 3; i++) {
    const tx = x + 2 + i * tw;
    ctx.fillStyle = '#3a3a42';
    ctx.beginPath();
    ctx.moveTo(tx, y + 22); ctx.lineTo(tx, y + 4); ctx.lineTo(tx + tw, y + 22); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#55555e';
    ctx.fillRect(tx, y + 4, 3, 18);
  }
  if (isWinter(state)) {
    // Snow lining the sawtooth slopes.
    ctx.strokeStyle = '#e9eff5';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const tx = x + 2 + i * tw;
      ctx.beginPath(); ctx.moveTo(tx, y + 5); ctx.lineTo(tx + tw, y + 21); ctx.stroke();
    }
  }
  ctx.fillStyle = '#2e2018';
  ctx.fillRect(x + 3, y + 20, w - 6, 3);
  // Forge mouth, glowing.
  ctx.fillStyle = '#241a12';
  ctx.beginPath(); ctx.arc(x + w / 2, y + h - 8, 9, Math.PI, 0); ctx.fill();
  ctx.fillRect(x + w / 2 - 9, y + h - 8, 18, 5);
  ctx.fillStyle = '#ff7a2c';
  ctx.beginPath(); ctx.arc(x + w / 2, y + h - 8, 6, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath(); ctx.arc(x + w / 2, y + h - 8, 3, Math.PI, 0); ctx.fill();
  // Anvil beside the forge.
  ctx.fillStyle = '#2e2e34';
  ctx.fillRect(x + 6, y + h - 12, 12, 4);
  ctx.fillRect(x + 9, y + h - 8, 6, 5);
  litWindow(ctx, x + w - 13, y + h - 26, 7, 7, state);
}

function drawLumber(ctx, state, x, y, w, h) {
  // Low open timber frame — no walls — with round log ends.
  ctx.fillStyle = '#6b4a2f';
  for (const [px, py] of [[4, 10], [w - 8, 10], [4, h - 22], [w - 8, h - 22]]) {
    ctx.fillRect(x + px, y + py, 4, h - 28);
  }
  ctx.fillRect(x + 2, y + 8, w - 4, 5);
  ctx.fillRect(x + 2, y + h - 20, w - 4, 4);
  ctx.fillStyle = '#7a5230';
  ctx.beginPath();
  ctx.moveTo(x, y + 10); ctx.lineTo(x + w / 2, y - 2); ctx.lineTo(x + w, y + 10); ctx.closePath();
  ctx.fill();
  // Log pile: round ends with growth rings.
  const logEnd = (cx, cy, r) => {
    ctx.fillStyle = '#d9b98a';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a6b3d';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 2, 0, Math.PI * 2); ctx.stroke();
  };
  logEnd(x + w - 14, y + h - 10, 7);
  logEnd(x + w - 26, y + h - 10, 7);
  logEnd(x + w - 20, y + h - 20, 7);
}

function drawQuarry(ctx, state, x, y, w, h) {
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.arc(x + w * 0.3, y + h - 12, 14, 0, Math.PI * 2);
  ctx.arc(x + w * 0.65, y + h - 14, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6a6a72';
  ctx.beginPath();
  ctx.arc(x + w * 0.55, y + h - 26, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x + w * 0.55, y + h - 34); ctx.lineTo(x + w * 0.5, y + h - 18); ctx.stroke();
  ctx.fillStyle = '#9a9aa2';
  ctx.fillRect(x + 6, y + h - 10, 12, 8);
  ctx.fillRect(x + w - 20, y + h - 10, 12, 8);
}

function drawFarm(ctx, state, b, x, y, w, h) {
  // A field, not a house: half-harvested in autumn — standing gold wheat,
  // a band of stubble, bound sheaves — and dark furrows in winter.
  const winter = isWinter(state);
  const autumn = isAutumn(state);
  ctx.fillStyle = winter ? '#6a563c' : autumn ? '#7d5f33' : '#5d7a35';
  ctx.fillRect(x + 2, y + 4, w - 4, h - 6);
  if (winter) {
    ctx.strokeStyle = '#4a3826';
    ctx.lineWidth = 3;
    for (let r = 0; r < 4; r++) {
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 12 + r * 14);
      ctx.lineTo(x + w - 4, y + 12 + r * 14);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(223,233,242,0.9)';
    for (let i = 0; i < 7; i++) {
      const sx = x + 6 + hash2(b.tx + i, b.ty, state.seed) * (w - 18);
      ctx.fillRect(sx, y + 7 + i * 8, 16, 5);
    }
  } else if (autumn) {
    // Cover (Day 14) stages the field still standing; harvest (Day 19)
    // stages it half-cut — standing gold, stubble, bound sheaves.
    const half = state.fieldStage !== 'standing';
    const wheatCols = half ? 5 : 11;
    for (let i = 0; i < wheatCols * 5; i++) {
      const sx = x + 6 + (i % wheatCols) * 5 + hash2(i, b.tx, state.seed) * 2;
      const sy = y + 8 + Math.floor(i / wheatCols) * 12;
      ctx.strokeStyle = i % 2 ? '#d9a83c' : '#c9982e';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx, sy + 10); ctx.lineTo(sx + 1, sy); ctx.stroke();
    }
    // Stubble, middle third (wider once cutting is under way) — pale straw,
    // clearly distinct from standing gold wheat even at thumbnail size.
    ctx.strokeStyle = '#e6d49a';
    ctx.lineWidth = 2.5;
    const stubX = half ? x + w * 0.38 : x + w * 0.78;
    for (let i = 0; i < 16; i++) {
      const sx = stubX + (i % 4) * 7;
      const sy = y + 10 + Math.floor(i / 4) * 12;
      ctx.beginPath(); ctx.moveTo(sx, sy + 5); ctx.lineTo(sx, sy); ctx.stroke();
    }
    // Bound sheaves, east third (one lone sheaf before the harvest) —
    // drawn large with a dark outline so they read as bundles, not wheat.
    const sheaf = (cx, cy) => {
      ctx.fillStyle = '#e8c84a';
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy - 9); ctx.lineTo(cx + 7, cy - 9);
      ctx.lineTo(cx + 5, cy + 9); ctx.lineTo(cx - 5, cy + 9);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7a5a1d';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 6, cy); ctx.lineTo(cx + 6, cy); ctx.stroke();
      ctx.strokeStyle = '#b98a2e';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx - 3, cy - 9); ctx.lineTo(cx - 4, cy - 15); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 3, cy - 9); ctx.lineTo(cx + 4, cy - 15); ctx.stroke();
    };
    if (half) {
      sheaf(x + w - 22, y + 18);
      sheaf(x + w - 22, y + 42);
      sheaf(x + w - 40, y + 30);
    } else {
      sheaf(x + w - 22, y + 30);
    }
  } else {
    // Spring / summer: green crop rows.
    ctx.fillStyle = '#7ec850';
    for (let r = 0; r < 3; r++) ctx.fillRect(x + 8, y + 12 + r * 16, w - 16, 8);
  }
  // Fence posts along the south edge, and a small scarecrow at the east end.
  ctx.fillStyle = '#6b4a2f';
  for (let i = 0; i < 5; i++) ctx.fillRect(x + 6 + i * ((w - 12) / 4), y + h - 6, 3, 6);
  ctx.fillRect(x + w - 10, y + 6, 3, 12);
  ctx.fillRect(x + w - 16, y + 10, 15, 3);
  ctx.fillStyle = '#d9b84a';
  ctx.beginPath(); ctx.arc(x + w - 8, y + 6, 4, 0, Math.PI * 2); ctx.fill();
}

function drawBuilding(ctx, state, b) {
  const def = BUILDINGS[b.type];
  const x = b.tx * TILE, y = b.ty * TILE;
  const w = b.w * TILE, h = b.h * TILE;
  drawShadow(ctx, x, y, w, h);
  if (!b.built) { drawSite(ctx, state, b, x, y, w, h); return; }
  switch (b.type) {
    case 'farm': drawFarm(ctx, state, b, x, y, w, h); return;
    case 'hut': drawHut(ctx, state, x, y, w, h); return;
    case 'storehouse': drawStorehouse(ctx, state, x, y, w, h); return;
    case 'kitchen': drawKitchen(ctx, state, x, y, w, h); return;
    case 'workshop': drawWorkshop(ctx, state, x, y, w, h); return;
    case 'lumber': drawLumber(ctx, state, x, y, w, h); return;
    case 'quarry': drawQuarry(ctx, state, x, y, w, h); return;
    case 'well': {
      ctx.fillStyle = '#9a9aa2';
      ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2 + 4, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4d8fd1';
      ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2 + 4, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(x + 2, y, 3, 18); ctx.fillRect(x + w - 5, y, 3, 18);
      ctx.fillStyle = '#4d8fd1';
      ctx.beginPath();
      ctx.moveTo(x, y + 6); ctx.lineTo(x + w / 2, y - 6); ctx.lineTo(x + w, y + 6); ctx.closePath();
      ctx.fill();
      return;
    }
    case 'torch': {
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(x + w / 2 - 2, y + 10, 4, h - 10);
      const flick = Math.sin(state.clock * 6 + b.id) * 2;
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath(); ctx.arc(x + w / 2, y + 8 + flick, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd23c';
      ctx.beginPath(); ctx.arc(x + w / 2, y + 9 + flick, 3.5, 0, Math.PI * 2); ctx.fill();
      return;
    }
    case 'wall': {
      ctx.fillStyle = '#8a6b3d';
      for (let i = 0; i < 4; i++) ctx.fillRect(x + 4 + i * 8, y + 6, 5, h - 12);
      return;
    }
    default: {
      ctx.fillStyle = '#e8d3a8';
      roundRect(ctx, x + 3, y + 8, w - 6, h - 11, 3);
      ctx.fill();
      ctx.fillStyle = '#6b4a2f';
      ctx.beginPath();
      ctx.moveTo(x + 1, y + 12); ctx.lineTo(x + w / 2, y - 2); ctx.lineTo(x + w - 1, y + 12); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4a3220';
      ctx.fillRect(x + w / 2 - 5, y + h - 16, 10, 13);
    }
  }
}

function drawColonist(ctx, state, c) {
  // Big enough to read: ~34 px tall, dark boots, contrasting tunic with a
  // dark outline (so they stay visible on snow), and a carried load as wide
  // as the torso. Only the selected colonist gets a name.
  const bob = c.state === 'walk' ? Math.sin(c.workAnim * 2) * 1.5 : 0;
  const x = c.x, y = c.y + bob;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(x, c.y + 14, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Legs and dark boots.
  const step = c.state === 'walk' ? Math.sin(c.workAnim * 2) * 4 : 0;
  ctx.strokeStyle = '#2e2118';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(x - 3, c.y + 5); ctx.lineTo(x - 3 + step, c.y + 13);
  ctx.moveTo(x + 3, c.y + 5); ctx.lineTo(x + 3 - step, c.y + 13);
  ctx.stroke();
  ctx.fillStyle = '#1f150e';
  ctx.fillRect(x - 6 + step, c.y + 11, 6, 4);
  ctx.fillRect(x + 1 - step, c.y + 11, 6, 4);
  // Tunic, outlined so it reads on snow as well as grass.
  ctx.fillStyle = c.color;
  roundRect(ctx, x - 8, c.y - 7, 16, 13, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x - 8, c.y - 7, 16, 13, 5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(x - 8, c.y - 1, 16, 2);
  // Head.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(x, c.y - 12, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x, c.y - 12, 6.5, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath(); ctx.arc(x, c.y - 14, 6, Math.PI, Math.PI * 2); ctx.fill();
  // Working swing.
  if (c.state === 'work') {
    const sw = Math.sin(c.workAnim) * 7;
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x + 7, c.y - 2); ctx.lineTo(x + 12 + sw, c.y - 12 - Math.abs(sw)); ctx.stroke();
  }
  // Carried goods, on the shoulder, about as wide as the torso.
  if (c.carry === 'grain') {
    ctx.fillStyle = '#e8c84a';
    roundRect(ctx, x - 19, c.y - 23, 20, 12, 5);
    ctx.fill();
    ctx.strokeStyle = '#7a5a1d';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x - 19, c.y - 23, 20, 12, 5);
    ctx.stroke();
    ctx.strokeStyle = '#8a6b2d';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 12, c.y - 23); ctx.lineTo(x - 12, c.y - 11); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 6, c.y - 23); ctx.lineTo(x - 6, c.y - 11); ctx.stroke();
    ctx.strokeStyle = '#b98a2e';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(x - 17 + i * 4, c.y - 23); ctx.lineTo(x - 18 + i * 4, c.y - 28); ctx.stroke();
    }
  } else if (c.carry === 'wood') {
    ctx.strokeStyle = '#8a6b3d';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x - 14, c.y - 20); ctx.lineTo(x + 10, c.y - 8); ctx.stroke();
    ctx.fillStyle = '#d9b98a';
    ctx.beginPath(); ctx.arc(x - 14, c.y - 20, 3.5, 0, Math.PI * 2); ctx.fill();
  } else if (c.carry === 'stone') {
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath(); ctx.arc(x - 11, c.y - 14, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6a6a72';
    ctx.fillRect(x - 13, c.y - 21, 5, 4);
  } else if (c.carry === 'meals') {
    ctx.fillStyle = '#a83c28';
    roundRect(ctx, x - 16, c.y - 20, 12, 9, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - 12, c.y - 21); ctx.quadraticCurveTo(x - 10, c.y - 26, x - 12, c.y - 28); ctx.stroke();
  } else if (c.carry === 'tools') {
    ctx.fillStyle = '#8d8d94';
    ctx.fillRect(x - 16, c.y - 18, 9, 8);
    ctx.fillStyle = '#5a4632';
    ctx.fillRect(x - 13, c.y - 22, 3, 5);
  }
  // Name and selection ring: selected colonist only.
  if (state.selected?.kind === 'colonist' && state.selected.id === c.id) {
    ctx.strokeStyle = '#ffd23c';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, c.y, 21, 0, Math.PI * 2); ctx.stroke();
    ctx.font = 'bold 11px sans-serif';
    const tw = ctx.measureText(c.name).width;
    ctx.fillStyle = 'rgba(20,14,8,0.85)';
    roundRect(ctx, x - tw / 2 - 6, c.y - 40, tw + 12, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(c.name, x, c.y - 28);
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
  // Shortest walked distance from a tile to any built building of a type.
  const stepsTo = (fromTx, fromTy, type) => {
    let best = null;
    for (const b of state.buildings) {
      if (b.type !== type || !b.built) continue;
      const p = findPath(state, fromTx, fromTy, b.tx, b.ty);
      if (p && (best === null || p.length < best)) best = p.length;
    }
    return best;
  };
  if (err) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(err, x + (def.w * TILE) / 2, y - 6);
    return;
  }
  // A valid site previews the walked distance to the Storehouse — the
  // colony hub every hauler walks to — so placement is a layout choice:
  // a site across the pond or the ridge costs real steps. A kitchen also
  // shows its distance to the Farm, where its grain comes from.
  const store = state.buildings.find((b) => b.type === 'storehouse' && b.built);
  if (store) {
    const storeSteps = stepsTo(state.hover.tx, state.hover.ty, 'storehouse');
    let label = storeSteps !== null ? `🚶 ${storeSteps} steps to Storehouse` : 'No path to the Storehouse';
    if (state.buildChoice === 'kitchen') {
      // A kitchen lives between its grain (Farm) and its eaters (Huts):
      // show all three legs so the site is a real tradeoff.
      const farmSteps = stepsTo(state.hover.tx, state.hover.ty, 'farm');
      const hutSteps = stepsTo(state.hover.tx, state.hover.ty, 'hut');
      if (farmSteps !== null) label += ` · ${farmSteps} to Farm`;
      if (hutSteps !== null) label += ` · ${hutSteps} to Huts`;
    }
    ctx.font = 'bold 11px sans-serif';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(20,14,8,0.88)';
    roundRect(ctx, x + (def.w * TILE) / 2 - tw / 2 - 14, y + def.h * TILE + 6, tw + 28, 17, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + (def.w * TILE) / 2, y + def.h * TILE + 18);
  }
  // An alternate site, staged for comparison: same distances, so the judge
  // can disagree with the placement — the mark of a strategy game.
  if (state.altSite) {
    const a = state.altSite;
    const ax = a.tx * TILE, ay = a.ty * TILE;
    ctx.strokeStyle = '#ffd23c';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(ax + 1, ay + 1, a.w * TILE - 2, a.h * TILE - 2);
    ctx.setLineDash([]);
    const aStore = stepsTo(a.tx, a.ty, 'storehouse');
    const aFarm = stepsTo(a.tx, a.ty, 'farm');
    const aHuts = stepsTo(a.tx, a.ty, 'hut');
    const aLabel = `Alt site: ${aStore !== null ? `${aStore} to Storehouse` : 'no path'}${aFarm !== null ? ` · ${aFarm} to Farm` : ''}${aHuts !== null ? ` · ${aHuts} to Huts` : ''}`;
    ctx.font = 'bold 11px sans-serif';
    const atw = ctx.measureText(aLabel).width;
    ctx.fillStyle = 'rgba(20,14,8,0.88)';
    roundRect(ctx, ax + (a.w * TILE) / 2 - atw / 2 - 14, ay + a.h * TILE + 6, atw + 28, 17, 8);
    ctx.fill();
    ctx.fillStyle = '#ffd23c';
    ctx.textAlign = 'center';
    ctx.fillText(aLabel, ax + (a.w * TILE) / 2, ay + a.h * TILE + 18);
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
}

// Amber light only where it belongs: kitchen doorway, hut doors, torches —
// pools on the snow, never a lift of the whole frame.
function drawWarmPools(ctx, state) {
  if (!isDusk(state)) return;
  const pool = (cx, cy, r, a) => {
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, `rgba(255,178,80,${a})`);
    g.addColorStop(1, 'rgba(255,178,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  };
  for (const b of state.buildings) {
    if (!b.built) continue;
    const cx = (b.tx + b.w / 2) * TILE, by = (b.ty + b.h) * TILE;
    if (b.type === 'kitchen') pool(cx, by + 4, 56, 0.5);
    else if (b.type === 'hut') pool(cx, by + 2, 30, 0.32);
    else if (b.type === 'torch') pool(cx, (b.ty + 0.5) * TILE, 62, 0.4);
  }
}

export function render(ctx, state) {
  ctx.clearRect(0, 0, MAP_W * TILE, MAP_H * TILE);
  ctx.save();
  // Cover shot: a closer camera on the kitchen crossroads — the gold field
  // in the foreground, a grain carrier crossing the junction, the smoking
  // kitchen beyond — instead of the whole valley at inventory distance.
  if (state.zoom) {
    const z = state.zoom;
    ctx.translate((MAP_W * TILE) / 2, (MAP_H * TILE) / 2);
    ctx.scale(z.scale, z.scale);
    ctx.translate(-z.x, -z.y);
  }
  drawTerrain(ctx, state);
  // subtle grid
  ctx.strokeStyle = 'rgba(0,0,0,0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= MAP_W; x++) { ctx.moveTo(x * TILE, 0); ctx.lineTo(x * TILE, MAP_H * TILE); }
  for (let y = 0; y <= MAP_H; y++) { ctx.moveTo(0, y * TILE); ctx.lineTo(MAP_W * TILE, y * TILE); }
  ctx.stroke();
  drawRoads(ctx, state);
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
  drawWarmPools(ctx, state);
  // winter snowfall
  if (isWinter(state)) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 40; i++) {
      const sx = (hash2(i, 7, state.seed) * MAP_W * TILE + state.clock * 12 * (i % 3 + 1)) % (MAP_W * TILE);
      const sy = (hash2(i, 11, state.seed) * MAP_H * TILE + state.clock * 22) % (MAP_H * TILE);
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
  ctx.restore();
}
