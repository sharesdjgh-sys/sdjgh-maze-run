import { DIR_LIST } from './dir.js';
import { canMove, openingCount } from './maze.js';
// 한 쌍씩 통로에서 빼 보고, 두 사람 모두 걸어서 우회할 수 있는 자리만 채택합니다.
export function bypassablePairs(maze, reserved, indices, pairs, minDistance) {
  const {width, walls, distToTreasure, treasure} = maze;
  const total = walls.length;
  const neighbors = Array.from(walls, (_, i) => {
    const x = i % width, y = Math.floor(i / width);
    return DIR_LIST.filter(d => canMove(maze,x,y,d.name)).map(d => i + d.dx + width*d.dy);
  });
  const center = treasure.y * width + treasure.x;
  const used = new Set(reserved.map(b => b.y * width + b.x));
  for (const corner of [...maze.starts,...maze.homes]) used.add(corner.y * width + corner.x);
  const blocked = new Set();
  for (const i of indices) {
    if (blocked.size >= pairs * 2) break;
    const mirror = total - 1 - i;
    if (used.has(i) || used.has(mirror) || distToTreasure[i] < minDistance || openingCount(walls[i]) !== 2) continue;
    if (neighbors[i].some(n => blocked.has(n) || n === mirror)) continue;
    blocked.add(i);
    blocked.add(mirror);
    const seen = new Set([center]), queue = [center];
    for (let j=0; j<queue.length; j++) {
      for (const n of neighbors[queue[j]]) {
        if (blocked.has(n) || seen.has(n)) continue;
        seen.add(n);
        queue.push(n);
      }
    }
    if (seen.size + blocked.size !== total) {
      blocked.delete(i);
      blocked.delete(mirror);
    }
  }
  return blocked;
}
