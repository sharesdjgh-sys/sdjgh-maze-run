import { DIRS, DIR_LIST } from './dir.js';
import { canMove, distancesFrom, shortestPath } from './maze.js';

// 닫힌 경계 양쪽을 잇되, 기존 미로만 걸어도 양쪽에 닿는 후보입니다.
export function findShortcuts(maze, hazards, boxes, ends, minWalk, maxWalk) {
  const {width, height, distToTreasure: school} = maze;
  const total = width * height;
  const mirror = i => total - 1 - i;
  const index = p => p.y * width + p.x;
  const protectedCells = new Set([...boxes, ...ends, maze.treasure].map(index));
  for (const i of hazards.keys()) protectedCells.add(i);
  for (const p of ends) {
    for (const d of DIR_LIST) {
      if (canMove(maze,p.x,p.y,d.name)) protectedCells.add(index(p) + d.dx + d.dy*width);
    }
  }
  const usable = i => school[i] >= 4 && !protectedCells.has(i) && !protectedCells.has(mirror(i));
  const candidates = [];
  for (let i = 0; i < total / 2; i++) {
    if (!usable(i)) continue;
    const x = i % width, y = Math.floor(i / width);
    let walk;
    for (const d of [DIRS.right, DIRS.down]) {
      const j = i + d.dx + d.dy * width;
      if (x+d.dx >= width || y+d.dy >= height || canMove(maze,x,y,d.name) || !usable(j)) continue;
      if (new Set([i,j,mirror(i),mirror(j)]).size !== 4) continue;
      walk ??= distancesFrom(maze, {x,y});
      if (walk[j] < minWalk || walk[j] > maxWalk) continue;
      if (hazards.size && shortestPath(maze, {x:x+d.dx,y:y+d.dy}, walk).some(p => hazards.has(index(p)))) continue;
      candidates.push({i,j, saving:Math.abs(school[i]-school[j])-1});
    }
  }
  return candidates;
}
