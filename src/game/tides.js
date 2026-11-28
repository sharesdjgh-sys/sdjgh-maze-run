import { findShortcuts } from './shortcuts.js';
import { distancesFrom } from './maze.js';

export const SHOAL_WALK = 1;
export const LADDER_TIME = 2;
const PERIOD = 7;
const FLOOD_AT = 4;

export function tidePhase(time) {
  const t = time % PERIOD;
  if (t >= FLOOD_AT) return 'flood';
  return t >= FLOOD_AT - 1.4 ? 'foam' : 'sand';
}

export function placeShoals(maze, boxes, starts, homes, traps, rng) {
  const {width, walls, distToTreasure: school} = maze;
  const mirror = i => walls.length-1-i;
  const index = p => p.y*width+p.x;
  const routes = [...starts,...homes].map(p => ({
    distances:distancesFrom(maze,p), length:school[index(p)],
  }));
  const candidates = findShortcuts(maze,new Map(),boxes,[...starts,...homes],9,17);
  const ranked = rng.shuffle(candidates).filter(c => c.saving >= 6).map(c => {
    const {i,j} = c;
    const gains = routes.map(({distances,length}) => length - 1 - Math.min(
      distances[i]+school[j], distances[j]+school[i],
      distances[mirror(i)]+school[mirror(j)], distances[mirror(j)]+school[mirror(i)]
    ));
    return {...c, score:gains.filter(n => n >= 4).length*20 + Math.max(...gains)};
  }).sort((a,b) => b.score-a.score);
  const shoals = new Map();
  for (const {i,j} of ranked) {
    const banks = [i,j,mirror(i),mirror(j)];
    if (banks.some(k => [...shoals.keys()].some(n =>
      Math.abs(k%width-n%width)+Math.abs(Math.floor(k/width)-Math.floor(n/width)) < 4))) continue;
    for (const [a,b] of [[i,j],[mirror(i),mirror(j)]]) {
      const crossing = {a,b};
      shoals.set(a,crossing);
      shoals.set(b,crossing);
    }
    if (shoals.size >= 8) break;
  }
  traps.shoals = shoals;
}
