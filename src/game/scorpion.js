import { playerRenderPosition } from './player.js';
import { DIR_LIST } from './dir.js';
import { canMove, distancesFrom } from './maze.js';

const WALK = 1.3, WARN = 0.9, STRIKE = 0.24, REST = 2.5;
const LEG = WALK + WARN + STRIKE + REST;

// 다음 칸에서 학교에 더 가까워지는 실제 통로만 순찰합니다.
export function placeScorpions(maze, boxes, traps, starts, homes) {
  const { width, walls, treasure, distToTreasure } = maze;
  const size = walls.length;
  const index = p => p.y * width + p.x;
  const point = i => ({ x: i % width, y: Math.floor(i / width) });
  const occupied = new Set([...boxes, ...starts, ...homes, treasure].map(index));
  const approach = starts.map(p => distancesFrom(maze,p));
  let best = null;
  for (let outer = 0; outer < size; outer++) {
    const distance = distToTreasure[outer];
    if (distance < 2 || distance > 4 || outer > size - 1 - outer) continue;
    const p = point(outer);
    for (const d of DIR_LIST) {
      if (!canMove(maze,p.x,p.y,d.name)) continue;
      const inner = outer + d.dx + width*d.dy;
      if (distToTreasure[inner] !== distance - 1) continue;
      const opposite = size - 1 - outer;
      const cells = [outer, inner, opposite, size - 1 - inner];
      if (cells.some(i => occupied.has(i) || traps.kind[i])) continue;
      // 양쪽 출발점에서 실제 등교 최단 경로를 지나는 후보를 먼저 고릅니다.
      const coverage = approach.filter((dist,k) =>
        [outer, opposite].some(i => dist[i] + distance === distToTreasure[index(starts[k])])
      ).length;
      if (!best || coverage > best.coverage || (coverage === best.coverage && distance < best.distance)) {
        best = { cells, distance, coverage };
      }
    }
  }
  if (!best) return [];
  const [a,b,c,d] = best.cells;
  return [{ a:point(a), b:point(b) }, { a:point(c), b:point(d) }];
}

export function scorpionPose(route,time) {
  const reverse = Math.floor(time / LEG) % 2 === 1;
  const from = reverse ? route.b : route.a, to = reverse ? route.a : route.b;
  const t = time % LEG;
  const phase = t < WALK ? 'walk' : t < WALK+WARN ? 'warn' : t < WALK+WARN+STRIKE ? 'strike' : 'rest';
  const progress = Math.min(1,t/WALK);
  const facing = phase === 'walk' ? 1 : -1;
  return { phase, target:from, x:from.x+(to.x-from.x)*progress, y:from.y+(to.y-from.y)*progress,
    angle:Math.atan2((to.y-from.y)*facing,(to.x-from.x)*facing) };
}

export function updateScorpions(match, dt) {
  for (const p of match.players) p.venom = Math.max(0,p.venom-dt);
  for (const route of match.scorpions) {
    const {phase,target} = scorpionPose(route,match.time);
    if (phase !== 'strike') continue;
    for (const p of match.players) {
      if (p.venom > 0 || p.finished) continue;
      // Use the cell occupied by the character, including a retreat in progress.
      const early = p.moveTimer > p.moveDuration/2;
      const x = early ? p.prevX : p.x, y = early ? p.prevY : p.y;
      if (x !== target.x || y !== target.y) continue;
      const back = early ? p.previousEntry : p.entry;
      const closed = back && match.world.bridges?.get(back.y*match.maze.width+back.x)?.phase === 'fallen';
      const landing = back && !closed ? back : target;
      const contact = playerRenderPosition(p);
      p.x = p.prevX = landing.x;
      p.y = p.prevY = landing.y;
      p.moveTimer = 0;
      p.settled = true;
      p.buffer = null;
      p.entry = null;
      p.previousEntry = null;
      p.venom = 3;
      p.stats.trapsHit++;
      match.events.push({type:'scorpionSting',player:p.index, contact });
    }
  }
}
