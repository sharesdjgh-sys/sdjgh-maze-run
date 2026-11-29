import { COMET_FLASH } from '../src/game/comet.js';
import { expect, it } from 'vitest';
import { createHive } from '../src/game/beehive.js';
import { createHazard } from '../src/game/hazards.js';
import { createMatch, pauseMatch } from '../src/game/match.js';
import { DIR_LIST } from '../src/game/dir.js';
import { canMove, distancesFrom } from '../src/game/maze.js';
import { walkTicks, corridorMatch, hold, idle, run } from './helpers.js';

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

function observatory() {
  const m = createMatch({ themeId: 3, seed: 1209, itemSeed: 42 });
  m.phase = 'playing';
  return m;
}

it('유성우는 긴 간격을 두고 1P 주변, 2P 주변, 학교와 일반 통로에 무작위로 떨어진다', () => {
  const m = observatory();
  // 출발점을 벗어난 현재 위치에서 통로를 따라 거리를 잽니다.
  m.players.forEach(p => {
    const d = DIR_LIST.find(dir => canMove(m.maze, p.x, p.y, dir.name));
    p.x = p.prevX = p.x + d.dx;
    p.y = p.prevY = p.y + d.dy;
  });
  const distances = m.players.map(p => distancesFrom(m.maze, p));
  const near = distances.map(() => new Set());
  const counts = new Set();
  expect(m.comets.nextAt).toBe(15);
  let school = false, elsewhere = false;
  for (let wave = 0; wave < 16; wave++) {
    m.time = m.comets.nextAt - 0.04;
    run(m, 1);
    expect(m.comets.strikes).toHaveLength(0);
    run(m, 2);
    const sites = m.comets.strikes;
    counts.add(sites.length);
    expect(sites.length).toBeGreaterThanOrEqual(7);
    expect(sites.length).toBeLessThanOrEqual(10);
    const quiet = m.comets.nextAt - (sites.at(-1).landsAt + COMET_FLASH);
    expect(quiet).toBeGreaterThanOrEqual(16);
    expect(quiet).toBeLessThanOrEqual(22);
    for (const player of [0, 1]) expect(sites.filter(s => s.nearPlayer === player)).toHaveLength(2);
    expect(sites.slice(1).every(site => site.x === null)).toBe(true);
    for (let i = 1; i < sites.length; i++) {
      const gap = sites[i].landsAt - sites[i - 1].landsAt;
      expect(gap).toBeGreaterThanOrEqual(0.32);
      expect(gap).toBeLessThanOrEqual(0.52);
    }
    let landed = 0;
    while (m.time < sites.at(-1).landsAt + COMET_FLASH + 0.1) {
      run(m, 1);
      const impacts = m.events.splice(0).filter(e => e.type === 'cometLand');
      expect(impacts.length).toBeLessThanOrEqual(1);
      if (impacts.length) {
        expect(impacts[0]).toMatchObject({x: sites[landed].x, y: sites[landed].y});
        landed++;
      }
    }
    for (const site of sites) {
      const i = site.y * m.maze.width + site.x;
      expect(m.hazards.has(i)).toBe(false);
      expect([...m.starts, ...m.homes, ...m.boxes, m.maze.treasure]).not.toContainEqual(expect.objectContaining({x:site.x, y:site.y}));
      distances.forEach((d, player) => {
        expect(d[i]).toBeGreaterThan(0);
        if (d[i] <= 3) near[player].add(i);
      });
      if (site.nearPlayer !== undefined) expect(distances[site.nearPlayer][i]).toBeLessThanOrEqual(3);
      if (m.maze.distToTreasure[i] <= 4) school = true;
      else if (distances.every(d => d[i] > 3)) elsewhere = true;
    }
    expect(new Set(sites.map(s => s.y * m.maze.width + s.x)).size).toBe(sites.length);
    expect(landed).toBe(sites.length);
    expect(m.comets.strikes).toHaveLength(0);
  }
  expect(counts.size).toBeGreaterThan(1);
  expect(near.every(positions => positions.size >= 2)).toBe(true);
  expect(school && elsewhere).toBe(true);
});

it('이동 중인 두 선수의 다음 표식은 새 위치 근처에 생기고 먼저 뜬 표식은 고정된다', () => {
  const m = observatory();
  m.time = m.comets.nextAt;
  run(m, 1);
  const shots = m.comets.strikes;
  const first = {x: shots[0].x, y: shots[0].y};
  // 두 사람이 서로 반대편으로 이동한 뒤 나오는 예고를 확인합니다.
  m.players.forEach((p, i) => Object.assign(p, m.starts[1 - i]));
  run(m, Math.ceil((shots.at(-1).landsAt - m.time) * 60));
  expect(shots[0]).toMatchObject(first);
  for (const s of shots.slice(1).filter(s => s.nearPlayer !== undefined)) {
    const d = distancesFrom(m.maze, m.players[s.nearPlayer])[s.y * m.maze.width + s.x];
    expect(d).toBeGreaterThanOrEqual(1);
    expect(d).toBeLessThanOrEqual(3);
  }
});

function enterWarning(m) {
  run(m, Math.ceil(m.comets.nextAt * 60) + 1);
  const {x, y} = m.comets.strikes[0];
  for (const p of m.players) Object.assign(p, {x, y, prevX:x, prevY:y});
  return {x, y};
}

it('낙하 칸을 공유한 두 사람은 동시에 맞으며 잔광에는 다시 맞지 않는다', () => {
  const m = observatory();
  enterWarning(m);
  run(m, 95);
  expect(m.players.map(p => p.stats.trapsHit)).toEqual([1,1]);
  expect(m.players.every(p => p.stuck > 0)).toBe(true);
});

it.each([0,1])('경고를 보고 피한 %i번은 안전하며, 남은 사람은 별빛 방패로 막는다', runner => {
  const m = observatory();
  const {x, y} = enterWarning(m);
  const waiting = m.players[1 - runner];
  waiting.shieldUntil = m.time + 3;
  pauseMatch(m);
  run(m, 120);
  expect(m.comets.strikes[0].landed).toBe(false);
  m.phase = 'playing';
  const exit = DIR_LIST.find(d => canMove(m.maze, x, y, d.name));
  const commands = [idle(), idle()];
  commands[runner] = hold(exit.name);
  run(m, 1, commands);
  run(m, 75);
  expect(m.players.map(p => p.stats.trapsHit)).toEqual([0,0]);
  expect(Math.abs(m.players[runner].x - x) + Math.abs(m.players[runner].y - y)).toBe(1);
  expect(waiting.shieldUntil).toBe(0);
  expect(m.events).toContainEqual({type:'starBlock', player:1 - runner});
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
