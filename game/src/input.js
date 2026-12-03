// Emberfall Colony — input.js
// Mouse and keyboard: hover a tile, click a colonist to meet them, pick a
// building from the menu and stamp it on the map, pause and speed time.

import { TILE, MAP_W, MAP_H, BUILDINGS } from './config.js';
import {
  tileAt, placementError, placeBuilding, canAfford, payCost, log,
} from './world.js';
import { setDestination } from './colonists.js';

export function attachInput(state, canvas, ui) {
  function tileFromEvent(e) {
    const r = canvas.getBoundingClientRect();
    const tx = Math.floor((e.clientX - r.left) / (r.width / MAP_W));
    const ty = Math.floor((e.clientY - r.top) / (r.height / MAP_H));
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return null;
    return { tx, ty };
  }

  canvas.addEventListener('mousemove', (e) => {
    state.hover = tileFromEvent(e);
  });
  canvas.addEventListener('mouseleave', () => { state.hover = null; });

  canvas.addEventListener('click', (e) => {
    const tile = tileFromEvent(e);
    if (!tile) return;
    // Placing a building?
    if (state.buildChoice) {
      const type = state.buildChoice;
      const err = placementError(state, type, tile.tx, tile.ty);
      if (err) {
        ui.flash(`${err} — pick another spot.`);
        return;
      }
      if (!canAfford(state, type)) {
        ui.flash(`Not enough resources for a ${BUILDINGS[type].label}.`);
        return;
      }
      payCost(state, type);
      const b = placeBuilding(state, type, tile.tx, tile.ty);
      log(state, `Construction started: ${BUILDINGS[type].label}. Builders, to work!`);
      state.selected = { kind: 'building', id: b.id };
      // Keep placing the same building while shift is held.
      if (!e.shiftKey) state.buildChoice = null;
      ui.refresh();
      return;
    }
    // Clicked a colonist? Meet them.
    const r = canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) / (r.width / MAP_W) * TILE;
    const py = (e.clientY - r.top) / (r.height / MAP_H) * TILE;
    const clicked = state.colonists.find((c) => Math.hypot(c.x - px, c.y - py) < 20);
    if (clicked) {
      state.selected = { kind: 'colonist', id: clicked.id };
      ui.refresh();
      return;
    }
    // Clicked a building? Inspect it. Otherwise inspect the tile.
    const t = tileAt(state, tile.tx, tile.ty);
    if (t?.building) state.selected = { kind: 'building', id: t.building.id };
    else state.selected = { kind: 'tile', tx: tile.tx, ty: tile.ty };
    ui.refresh();
  });

  // Right-click cancels placement / selection.
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    state.buildChoice = null;
    state.selected = null;
    ui.refresh();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      state.buildChoice = null;
      state.selected = null;
      ui.refresh();
    } else if (e.key === ' ') {
      e.preventDefault();
      state.paused = !state.paused;
      ui.refresh();
    } else if (e.key === '1') { state.speed = 1; state.paused = false; ui.refresh(); }
    else if (e.key === '2') { state.speed = 2; state.paused = false; ui.refresh(); }
    else if (e.key === '3') { state.speed = 3; state.paused = false; ui.refresh(); }
    else if (e.key.toLowerCase() === 'b') { ui.toggleBuildMenu(); }
  });
}

// Send a colonist to a tile on the player's order (used by the UI's
// "send here" button when a colonist is selected).
export function orderColonistTo(state, colonist, tx, ty) {
  return setDestination(state, colonist, tx, ty, 'goto');
}
