import { distancesFrom } from './maze.js';
import { playerRenderPosition } from './player.js';

export const COMET_WARNING = 1.2;
export const COMET_FLASH = 0.45;
const STUN = 1.8;

export function createCometShower(maze, { hazards, starts, homes, boxes }, rng) {
  const reserved = new Set([...starts, ...homes, ...boxes].map(p => p.y * maze.width + p.x));
  const cells = [];
  maze.distToTreasure.forEach((distance, i) => {
    if (distance > 0 && !reserved.has(i) && !hazards.has(i)) cells.push(i);
  });
  return { cells, rng, nextAt: 15, strikes: [] };
}

function scheduleShower({ comets, time }) {
  const plans = [{ nearPlayer: 0 }, { nearPlayer: 1 }, { nearPlayer: 0 }, { nearPlayer: 1 }, { nearSchool: true }];
  const count = 7 + comets.rng.int(4);
  while (plans.length < count) plans.push({});
  let warningAt = time;
  comets.strikes = comets.rng.shuffle(plans).map(plan => {
    const strike = { ...plan, x: null, y: null, landsAt: warningAt + COMET_WARNING, landed: false };
    warningAt += 0.32 + comets.rng.next() * 0.20;
    return strike;
  });
  comets.nextAt = comets.strikes.at(-1).landsAt + COMET_FLASH + 16 + comets.rng.next() * 6;
}

function placeWarning({ maze, players, comets }, strike) {
  const width = maze.width;
  const positions = players.map(player => {
    const pos = playerRenderPosition(player);
    return { x: Math.round(pos.x), y: Math.round(pos.y) };
  });
  const marked = comets.strikes.filter(s => s.x !== null);
  const occupied = new Set([...positions, ...marked].map(p => p.y * width + p.x));
  const open = comets.cells.filter(i => !occupied.has(i));
  if (!open.length) {
    strike.landed = true;
    return;
  }

  let candidates = open;
  if (strike.nearPlayer !== undefined) {
    const distances = distancesFrom(maze, positions[strike.nearPlayer]);
    const reachable = open.filter(i => distances[i] > 0);
    if (reachable.length) {
      const closest = reachable.reduce((best, i) => Math.min(best, distances[i]), Infinity);
      candidates = reachable.filter(i => distances[i] <= Math.max(3, closest));
    }
  } else if (strike.nearSchool) {
    const nearSchool = open.filter(i => maze.distToTreasure[i] <= 4);
    if (nearSchool.length) candidates = nearSchool;
  }
  const spaced = candidates.filter(i => marked.every(p =>
    Math.abs(i % width - p.x) + Math.abs(Math.floor(i / width) - p.y) >= 3));
  const index = comets.rng.pick(spaced.length ? spaced : candidates);
  strike.x = index % width;
  strike.y = Math.floor(index / width);
}

function landComet(match, strike) {
  strike.landed = true;
  match.events.push({ type: 'cometLand', x: strike.x, y: strike.y });
  for (const player of match.players) {
    const pos = playerRenderPosition(player);
    if (player.finished || Math.round(pos.x) !== strike.x || Math.round(pos.y) !== strike.y) continue;
    if (player.shieldUntil > match.time) {
      player.shieldUntil = 0;
      match.events.push({ type: 'starBlock', player: player.index });
    } else {
      player.stuck = Math.max(player.stuck, STUN);
      player.stats.trapsHit++;
      match.events.push({ type: 'hazardHit', kind: 'comet', player: player.index });
    }
  }
}

export function updateComets(match) {
  const { comets, time } = match;
  if (!comets.strikes.length) {
    if (time < comets.nextAt || !comets.cells.length) return;
    scheduleShower(match);
  }
  for (const strike of comets.strikes) {
    if (strike.landed || time + 1e-9 < strike.landsAt - COMET_WARNING) continue;
    if (strike.x === null) placeWarning(match, strike);
    if (time + 1e-9 >= strike.landsAt) {
      if (strike.x !== null) landComet(match, strike);
      else strike.landed = true;
    }
  }
  if (time >= comets.strikes.at(-1).landsAt + COMET_FLASH) comets.strikes = [];
}
