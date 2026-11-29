import { MOVE } from '../config.js';
import { DIR_LIST, oppositeDir } from './dir.js';
import { canMove, distancesFrom } from './maze.js';
import { playerRenderPosition } from './player.js';
import { TRAP } from './placement.js';

const BUZZ_WARNING = 0.75;
const CHASE_TIME = 3;
const FLIGHT_SPEED = MOVE.cellsPerSecond * 1.25;
const REST_TIME = 3.5;

// 학교로 이어지는 두 칸짜리 통로의 안쪽 모퉁이에 벌집을 달고, 그 옆에 둑길을 냅니다.
// 직선은 옆줄로 네 걸음, 꺾이는 길은 대각선 모퉁이를 돌아 두 걸음이면 피할 수 있습니다.
export function flowerLaneHives(maze, reserved) {
  const {width, height, walls, distToTreasure} = maze;
  const mirror = i => walls.length - 1 - i;
  const delta = d => d.dx + width*d.dy;
  const taken = new Set(reserved.map(p => p.y*width+p.x));
  let best;
  for (let i=0; i<Math.floor(walls.length/2); i++) {
    const distance = distToTreasure[i];
    if (distance < 2 || taken.has(i) || taken.has(mirror(i))) continue;
    const x = i%width, y = Math.floor(i/width);
    if (x < 2 || y < 2 || x >= width-2 || y >= height-2) continue;
    const exits = DIR_LIST.filter(d => canMove(maze,x,y,d.name));
    if (exits.length !== 2) continue;
    const [a,b] = exits;
    if (distToTreasure[i+delta(a)] === distToTreasure[i+delta(b)]) continue;
    const straight = a.dx === -b.dx && a.dy === -b.dy;
    const turns = straight ? DIR_LIST.filter(d => d !== a && d !== b) : [b];
    for (const side of turns) {
      const steps = straight ? [side,b,b,oppositeDir(side)] : [b,oppositeDir(a)];
      let at = i+delta(a);
      const edges = [];
      for (const d of steps) {
        if (walls[at] & d.wall) edges.push([at,d]);
        at += delta(d);
      }
      const score = distance + edges.length * 0.75;
      if (!best || score < best.score) best = {i,edges,score};
    }
  }
  if (!best) return [];
  for (const [from,d] of best.edges) {
    const to = from+delta(d), back = oppositeDir(d);
    walls[from] &= ~d.wall;
    walls[to] &= ~back.wall;
    walls[mirror(from)] &= ~back.wall;
    walls[mirror(to)] &= ~d.wall;
  }
  maze.distToTreasure = distancesFrom(maze,maze.treasure);
  return [best.i,mirror(best.i)];
}

export function createHive(maze, x, y) {
  const branch = DIR_LIST.find(d => !canMove(maze, x, y, d.name));
  return {
    kind: 'hive', x, y, branch,
    approaches: DIR_LIST.filter(d => canMove(maze,x,y,d.name)),
    range: distancesFrom(maze, {x,y}),
    phase: 'ready', until: 0, flights: [], armed: true,
  };
}

// Each nest gets a reachable refuge, respecting the mirrored course and the entrances.
export function placeRefuges(maze, hazards, traps, boxes, ends) {
  const {width, walls} = maze;
  const index = p => p.y * width + p.x;
  const reserved = new Set([...boxes, ...ends, maze.treasure].map(index));
  for (const p of ends) {
    for (const d of DIR_LIST) {
      if (canMove(maze,p.x,p.y,d.name)) reserved.add(index(p) + d.dx + width * d.dy);
    }
  }
  for (const h of hazards.values()) {
    if (traps.kind.some((kind, i) => kind === TRAP.ICE && h.range[i] > 0 && h.range[i] <= 3)) continue;
    for (const distance of [3, 2, 1, 4]) {
      const i = h.range.findIndex((n, i) => {
        const mirror = walls.length - 1 - i;
        return n === distance && !reserved.has(i) && !reserved.has(mirror) &&
          !hazards.has(i) && !hazards.has(mirror);
      });
      if (i < 0) continue;
      traps.kind[i] = traps.kind[walls.length - 1 - i] = TRAP.ICE;
      break;
    }
  }
}

function newFlight(target, h) {
  return { target, x:h.x, y:h.y, trail:[], last:{x:h.x,y:h.y}, homeward:[{x:h.x,y:h.y}], returning:false };
}

// Retrace the runner's actual turns. The swarm can never cut across a hedge.
function fly(f, path, distance, remember) {
  while (path.length && distance > 0) {
    const dest = path[0], dx = dest.x - f.x, dy = dest.y - f.y;
    const length = Math.hypot(dx, dy);
    if (distance < length) {
      f.x += distance * dx / length;
      f.y += distance * dy / length;
      break;
    }
    f.x = dest.x;
    f.y = dest.y;
    if (remember) f.homeward.unshift(dest);
    path.shift();
    distance -= length;
  }
}

export function updateHive(match, h, dt) {
  const {time, players, maze, traps} = match;
  const positions = players.map(p => playerRenderPosition(p));
  const cells = positions.map(p => ({x:Math.round(p.x), y:Math.round(p.y)}));
  const intruders = players.filter(p => cells[p.index].x === h.x && cells[p.index].y === h.y);
  if (!intruders.length) h.armed = true;
  if (h.phase === 'rest' && time >= h.until) h.phase = 'ready';
  if (h.phase === 'ready' && h.armed && intruders.length) {
    h.phase = 'warning';
    h.until = time + BUZZ_WARNING;
    h.armed = false;
    h.flights = intruders.map(p => newFlight(p.index, h));
    match.events.push({type:'hiveWake', players:intruders.map(p => p.index)});
  }
  if (h.phase === 'warning' && time >= h.until) {
    h.phase = 'chase';
    h.until = time + CHASE_TIME;
  }
  for (const f of h.flights) {
    if (!f.returning) {
      const cell = cells[f.target], i = cell.y * maze.width + cell.x;
      const changed = cell.x !== f.last.x || cell.y !== f.last.y;
      const crossedWall = changed && !DIR_LIST.some(d => f.last.x + d.dx === cell.x &&
        f.last.y + d.dy === cell.y && canMove(maze, f.last.x, f.last.y, d.name));
      if (traps.kind[i] === TRAP.ICE) {
        f.returning = true;
        match.events.push({type:'pondEscape', player:f.target});
      } else if (h.range[i] > 5 || crossedWall ||
          (h.phase === 'chase' && time >= h.until)) {
        f.returning = true;
      } else if (changed) {
        f.trail.push(cell);
        f.last = cell;
      }
    }
    if (!f.returning && h.phase === 'chase') {
      fly(f, f.trail, dt * FLIGHT_SPEED, true);
      const pos = positions[f.target];
      if (Math.hypot(pos.x - f.x, pos.y - f.y) < 0.46) {
        const p = players[f.target];
        p.stuck = Math.max(p.stuck, 1.6);
        p.stats.trapsHit++;
        match.events.push({type:'hazardHit', kind:'hive', player:p.index, source:{x:f.x, y:f.y}});
        f.returning = true;
      }
    }
    if (f.returning) {
      fly(f, f.homeward, dt * FLIGHT_SPEED, false);
    }
  }
  if (!h.flights.length) return;
  h.flights = h.flights.filter(f => !f.returning || f.homeward.length);
  if (!h.flights.length) {
    h.phase = 'rest';
    h.until = time + REST_TIME;
    h.armed = !intruders.length;
  }
}
