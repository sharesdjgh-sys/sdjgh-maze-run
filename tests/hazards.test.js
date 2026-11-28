import { expect, it } from 'vitest';
import { createHive } from '../src/game/beehive.js';
import { createHazard } from '../src/game/hazards.js';
import { createMatch, pauseMatch } from '../src/game/match.js';
import { DIR_LIST } from '../src/game/dir.js';
import { canMove, distancesFrom } from '../src/game/maze.js';
import { buildMaze, walkTicks, corridorMatch, hold, idle, run } from './helpers.js';

function course(kind, x = 1) {
  const themeId = 3;
  const m = corridorMatch({themeId});
  const h = createHazard(kind, x, 0);
  m.hazards.set(x, h);
  return {m, h, runner: m.players[0]};
}

function garden(water = []) {
  const m = corridorMatch({themeId:0, traps:{ice:water}});
  const h = createHive(m.maze, 1, 0);
  m.hazards.set(1, h);
  return {m, h, runner:m.players[0]};
}

it('벌집 경고가 끝나면 길을 따라 쫓고, 뒤늦게 지나간 상대는 쏘지 않는다', () => {
  const {m,h,runner} = garden();
  Object.assign(m.players[1], {x:0,y:0,prevX:0,prevY:0});
  run(m, walkTicks(3) - 1, [hold('right'), idle()]);
  expect(h.phase).toBe('warning');
  expect(h.flights.map(f => f.target)).toEqual([0]);
  run(m, 1, [idle(),hold('right')]);
  run(m, 60);
  expect(runner.x).toBe(3);
  expect(runner.stuck).toBeGreaterThan(0.8);
  expect(runner.stats.trapsHit).toBe(1);
  expect(m.players[1].stats.trapsHit).toBe(0);
  run(m, 400);
  expect(runner.stats.trapsHit).toBe(1);
  expect(m.players[1].stats.trapsHit).toBe(0);
});

it('추격 도중 웅덩이에 들어가면 벌은 돌아가고 다음 경주자는 지나갈 수 있다', () => {
  const {m,h,runner} = garden([[4,0]]);
  run(m, walkTicks(3), [hold('right')]);
  run(m, 12);
  expect(h.phase).toBe('chase');
  run(m, 15, [hold('right')]);
  run(m, 90);
  expect(runner.x).toBeGreaterThanOrEqual(4);
  expect(h.phase).toBe('rest');
  expect(m.events.some(e => e.type === 'hazardHit')).toBe(false);
});

it('두 사람이 동시에 건드리면 둘 다 같은 경고 시간을 받고 벌집에 멈춰 있어도 한 번씩만 쏘인다', () => {
  const {m,h} = garden();
  Object.assign(m.players[1], {x:0,y:0,prevX:0,prevY:0});
  run(m, 1, [hold('right'),hold('right')]);
  run(m, 20);
  expect(h.flights.map(f => f.target)).toEqual([0,1]);
  pauseMatch(m); run(m, 140);
  expect(h.phase).toBe('warning');
  m.phase = 'playing'; run(m, 400);
  expect(m.players.map(p => p.stats.trapsHit)).toEqual([1,1]);
});

it('운석은 경고 뒤 길을 막고, 맞은 플레이어와 벽 통과 아이템 모두 낙석 칸에 재진입할 수 없다', () => {
  const {m,h,runner} = course('meteor');
  run(m, 1, [hold('right')]); run(m, 68);
  expect(h.phase).toBe('active');
  expect(runner.x).toBe(0);
  runner.effects.ghost = 4;
  run(m, 70, [hold('right')]);
  expect(runner.x).toBe(0);
  expect(runner.stats.trapsHit).toBe(1);
  run(m, 75, [hold('right')]);
  expect(runner.x).toBeGreaterThan(1);
});

it('낙하 경고 때 달리면 통과하고, 일시정지 동안에는 운석이 떨어지지 않는다', () => {
  const {m,h,runner} = course('meteor',2);
  run(m, 24, [hold('right')]);
  expect(h.phase).toBe('warning');
  pauseMatch(m);
  run(m, 120);
  expect(h.phase).toBe('warning');
  m.phase = 'playing';
  run(m, 90, [hold('right')]);
  expect(runner.x).toBeGreaterThan(2);
  expect(runner.stats.trapsHit).toBe(0);
});

// 길을 공유하는 하굣길. 실제 이동으로 3칸 차이를 만든 뒤 유성의 피격과 추월을 확인합니다.
function cometRace(front = 0) {
  const m = corridorMatch({themeId:3});
  const road = Array.from({length:14}, (_,x) => [[x,1],[x+1,1]]);
  m.maze = m.world.maze = buildMaze(15,3,road);
  m.homes = [{x:14,y:1},{x:14,y:1}];
  m.homeDist = m.homes.map(p => distancesFrom(m.maze,p));
  m.players.forEach((p,i) => {
    const x = i === front ? 3 : 0;
    Object.assign(p,{x,y:1,prevX:x,prevY:1,visitedSchool:true,facing:'right'});
  });
  m.comets.nextAt = 0;
  return m;
}

it.each([0,1])('3칸 앞선 %i번이 그대로 달리면 유성에 맞고 추격자는 같은 길로 추월한다', front => {
  const m = cometRace(front);
  run(m,1,[hold('right'),hold('right')]);
  expect(m.comets.strike).toMatchObject({target:front,x:6,y:1});
  run(m,112,[hold('right'),hold('right')]);
  expect(m.players[front].stats.trapsHit).toBe(1);
  expect(m.players[1-front].stats.trapsHit).toBe(0);
  expect(m.players[1-front].x).toBeGreaterThan(m.players[front].x);
  expect(m.events.filter(e => e.type === 'cometWarning')).toHaveLength(1);
});

it('격차가 두 칸이면 조준하지 않고, 경고 뒤에 멈추면 유성을 피한다', () => {
  const m = cometRace();
  Object.assign(m.players[0],{x:2,prevX:2});
  run(m,10);
  expect(m.comets.strike).toBeNull();
  run(m,1,[hold('right')]);
  expect(m.comets.strike.target).toBe(0);
  run(m,75);
  expect(m.players[0].stats.trapsHit).toBe(0);
});

it('별빛 방패는 추적 유성을 한 번 막고, 일시정지 동안에는 유성이 떨어지지 않는다', () => {
  const m = cometRace();
  m.players[0].shieldUntil = 4;
  run(m,1,[hold('right'),hold('right')]);
  pauseMatch(m);
  run(m,120);
  expect(m.comets.strike.landed).toBe(false);
  m.phase = 'playing';
  run(m,60,[hold('right'),hold('right')]);
  expect(m.players[0].shieldUntil).toBe(0);
  expect(m.players[0].stats.trapsHit).toBe(0);
  expect(m.events.some(e => e.type === 'starBlock')).toBe(true);
});

it.each([[0,1332],[3,1209]])('맵 %i의 함정을 모두 피해도 학교와 집에 걸어갈 수 있다', (themeId, seed) => {
  for (const difficulty of ['easy','normal','hard']) {
    const m = createMatch({themeId, seed, itemSeed:42, difficulty});
    const {width, treasure, walls} = m.maze;
    const index = p => p.y * width + p.x;
    expect(m.hazards.size).toBeGreaterThanOrEqual(2);
    for (const i of m.hazards.keys()) {
      expect(m.hazards.has(walls.length - 1 - i)).toBe(true);
      expect(m.traps.kind[i]).toBe(0);
      if (themeId === 0) expect(m.maze.distToTreasure[i]).toBeLessThanOrEqual(6);
    }
    for (const p of [...m.starts,...m.homes,...m.boxes,treasure]) expect(m.hazards.has(index(p))).toBe(false);
    const seen = new Set([index(treasure)]), queue = [treasure];
    for (const p of queue) {
      for (const d of DIR_LIST) {
        if (!canMove(m.maze,p.x,p.y,d.name)) continue;
        const next = {x:p.x+d.dx,y:p.y+d.dy};
        const i = index(next);
        if (seen.has(i) || m.hazards.has(i)) continue;
        seen.add(i);
        queue.push(next);
      }
    }
    expect(seen.size + m.hazards.size).toBe(walls.length);
  }
});
