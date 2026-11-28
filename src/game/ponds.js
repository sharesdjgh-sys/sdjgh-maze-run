import { findShortcuts } from './shortcuts.js';
import { TRAP } from './placement.js';

export const PAD_RECOVERY = 7;

// 개울은 기본 이동으로 건널 수 없는 경계입니다. 양쪽 둑 사이에는 항상 걸어서 돌아갈 길이 있습니다.
export function placeCrossings(maze, traps, hazards, boxes, ends, rng) {
  const {width} = maze;
  const mirror = i => maze.walls.length - 1 - i;
  const candidates = findShortcuts(maze,hazards,boxes,ends,5,11);
  const crossings = new Map();
  function add(a,b) {
    const crossing = {a,b,usedAt:-Infinity};
    crossings.set(a,crossing);
    crossings.set(b,crossing);
    traps.kind[a] = traps.kind[b] = TRAP.ICE;
  }
  // 같은 이득의 지름길은 시드로 섞고, 학교까지 실제 걸음 수를 줄이는 자리를 우선합니다.
  const ranked = rng.shuffle(candidates).sort((a,b) => b.saving - a.saving);
  for (const {i,j} of ranked) {
    if ([i,j,mirror(i),mirror(j)].some(k => [...crossings.keys()].some(n =>
      Math.abs(k%width - n%width) + Math.abs(Math.floor(k/width) - Math.floor(n/width)) < 4))) continue;
    add(i,j);
    add(mirror(i),mirror(j));
    if (crossings.size >= (width > 32 ? 12 : 8)) break;
  }
  traps.crossings = crossings;
}

// Both runners may launch on the exact same tick.
export function openCrossing(traps, from, to, time) {
  const c = traps?.crossings?.get(from);
  return c && (c.a === to || c.b === to) && (time === c.usedAt || time - c.usedAt >= PAD_RECOVERY - 1e-9) ? c : null;
}

export function attemptPad(crossing, time, rng) {
  if (crossing.usedAt !== time) {
    crossing.usedAt = time;
    crossing.holds = rng.next() < 0.75;
  }
  return crossing.holds;
}
