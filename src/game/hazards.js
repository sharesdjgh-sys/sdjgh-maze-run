import { playerRenderPosition } from './player.js';
import { placeCrossings } from './ponds.js';
import { createHive, flowerLaneHives, placeRefuges, updateHive } from './beehive.js';
import { bypassablePairs } from './bypass.js';
import { DIR_LIST } from './dir.js';
import { canMove, distancesFrom } from './maze.js';

const RULES = {
  meteor: { warning: 1.05, active: 2.2, rest: 3 },
};

export function createHazard(kind, x, y) {
  return { kind, x, y, phase: 'ready', since: 0, until: 0, armed: true };
}

export function placeHazards(maze, boxes, traps, starts, homes, themeId, rng) {
  const hazards = new Map();
  const kind = ['hive', null, null, 'meteor'][themeId];
  if (!kind) return hazards;
  const { width, walls, distToTreasure: school } = maze;
  const ends = [...starts, ...homes];
  const reserved = [...boxes, ...ends];
  traps.kind.forEach((terrain, i) => {
    if (terrain) reserved.push({ x: i % width, y: Math.floor(i / width) });
  });
  // Keep the first few steps clear even if a shortcut loops past a starting square.
  for (const end of ends) {
    for (const d of DIR_LIST) {
      if (canMove(maze, end.x, end.y, d.name)) reserved.push({ x: end.x + d.dx, y: end.y + d.dy });
    }
  }
  let cells;
  if (kind === 'hive') {
    cells = flowerLaneHives(maze, reserved);
  } else {
    const routes = ends.map(end => ({
      distance: distancesFrom(maze, end), length: school[end.y * width + end.x],
    }));
    const score = i => Math.min(...routes.map(({ distance, length }) =>
      (distance[i] + school[i] - length) * 4 + Math.abs(school[i] - length * 0.42) * 0.25));
    const half = Array.from({length: Math.floor(walls.length / 2)}, (_, i) => i);
    const ranked = rng.shuffle(half).map(i => ({
      i, score: Math.min(score(i), score(walls.length - 1 - i)) + rng.next() * 3,
    })).sort((a, b) => a.score - b.score);
    cells = bypassablePairs(maze, reserved, ranked.map(r => r.i), width > 32 ? 3 : 2, 2);
  }
  for (const i of cells) {
    const x = i % width, y = Math.floor(i / width);
    hazards.set(i, kind === 'hive' ? createHive(maze, x, y) : createHazard(kind, x, y));
  }
  if (kind === 'hive') {
    placeCrossings(maze, traps, hazards, boxes, ends, rng);
    placeRefuges(maze, hazards, traps, boxes, ends);
  }
  return hazards;
}

function transition(h, phase, time, duration) {
  h.phase = phase;
  h.since = time;
  h.until = time + duration;
}

function nearMeteor(p, h, maze) {
  if (p.x === h.x && p.y === h.y) return true;
  return DIR_LIST.some(d => p.x + d.dx === h.x && p.y + d.dy === h.y && canMove(maze, p.x, p.y, d.name));
}

function stopAt(p, tile, delay) {
  p.x = p.prevX = tile.x;
  p.y = p.prevY = tile.y;
  p.moveTimer = 0;
  p.settled = true;
  p.buffer = null;
  p.stuck = Math.max(p.stuck, delay);
}

export function updateHazards(match, dt) {
  const { players, time, maze } = match;
  for (const h of match.hazards.values()) {
    if (h.kind === 'hive') {
      updateHive(match, h, dt);
      continue;
    }
    const rules = RULES[h.kind];
    if (h.phase === 'active' && time >= h.until) transition(h, 'rest', time, rules.rest);
    if (h.phase === 'rest' && time >= h.until) transition(h, 'ready', time, 0);
    const triggered = players.some(p => nearMeteor(p, h, maze));
    if (!triggered) h.armed = true;
    if (h.phase === 'ready' && time >= h.until &&
        h.armed && triggered) {
      transition(h, 'warning', time, rules.warning);
      h.armed = false;
    }
    if (h.phase === 'warning' && time >= h.until) transition(h, 'active', time, rules.active);
    if (h.phase !== 'active') continue;

    // A falling rock seals the tile. Let a runner who already committed to an exit escape.
    const hit = players.filter(p => p.x === h.x && p.y === h.y);
    for (const p of hit) {
      const backingOut = p.x !== h.x || p.y !== h.y;
      const entry = backingOut ? p.previousEntry : p.entry;
      if (!entry) continue;
      const contact = playerRenderPosition(p);
      stopAt(p, entry, 0.45);
      p.entry = null;
      p.previousEntry = null;
      p.stats.trapsHit++;
      match.events.push({ type: 'hazardHit', kind: h.kind, player: p.index, contact });
    }
  }
}
