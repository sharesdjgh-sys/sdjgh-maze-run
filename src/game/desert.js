import { playerRenderPosition } from './player.js';
import { bypassablePairs } from './bypass.js';
import { TRAP } from './placement.js';

// 모든 함정이 동시에 꺼져도 나머지 미로 전체가 연결되어야 합니다.
export function placeDesertPits(maze, boxes, traps, pairs, rng) {
  const indices = Array.from({length: Math.floor(maze.walls.length / 2)}, (_, i) => i);
  const blocked = bypassablePairs(maze, boxes, rng.shuffle(indices), pairs, 6);
  for (const i of blocked) traps.kind[i] = TRAP.ICE;
}

export function updateBridge(match) {
  const bridges = match.world.bridges;
  if (!bridges) return;
  const width = match.maze.width;
  for (const [index,bridge] of bridges) {
    if (bridge.phase === 'open' || match.time < bridge.until) continue;
    if (bridge.phase === 'fallen') {
      bridge.phase = 'open';
      continue;
    }
    bridge.phase = 'fallen';
    bridge.until = match.time + 4;
    for (const p of match.players) {
      const leavingPrevious = p.moveTimer > p.moveDuration / 2;
      const x = leavingPrevious ? p.prevX : p.x;
      const y = leavingPrevious ? p.prevY : p.y;
      if (!p.bridgeEntry || (y * width + x !== index && p.y * width + p.x !== index)) continue;
      const contact = playerRenderPosition(p);
      p.x = p.prevX = p.bridgeEntry.x;
      p.y = p.prevY = p.bridgeEntry.y;
      p.moveTimer = 0;
      p.settled = true;
      p.buffer = null;
      p.bridgeEntry = null;
      p.stats.trapsHit++;
      match.events.push({type:'bridgeFall', player:p.index, contact });
    }
  }
}
