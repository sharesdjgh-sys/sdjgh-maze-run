import { describe, expect, it } from 'vitest';
import { DIFFICULTIES } from '../src/config.js';
import { createRng } from '../src/core/rng.js';
import { canMove, distancesFrom, generateCourseMaze } from '../src/game/maze.js';
import { DIR_LIST, oppositeDir } from '../src/game/dir.js';
import { createMatch, useItem } from '../src/game/match.js';
import { TRAP } from '../src/game/placement.js';
import { buildMaze, corridorMatch, hold, idle, run } from './helpers.js';

describe('맵 전용 지형', () => {
  it.each([[0, 0.8], [3, 1]])('맵 %i에서 지형에 들어서는 첫걸음에 속도가 바뀌고 나오면 복귀한다', (themeId, speed) => {
    const match = corridorMatch({ themeId, traps: { ice: [[1, 0]] } });
    const p = match.players[0];
    run(match, 1, [hold('right')]);
    expect(p.moveDuration).toBeCloseTo(1 / (match.world.move.cellsPerSecond * speed));
    run(match, 60);
    expect(p.x).toBe(1);
    run(match, 1, [hold('right')]);
    expect(p.moveDuration).toBeCloseTo(1 / match.world.move.cellsPerSecond);
  });

  it('멈춘 플레이어는 입구로 돌아가고, 붕괴 중에는 재진입할 수 없다', () => {
    const m = corridorMatch({ themeId: 2, traps: { ice: [[1,0],[2,0],[3,0]] } });
    run(m, 1, [hold('right')]);
    expect(m.world.bridges.get(1).phase).toBe('cracking');
    run(m, 62);
    expect(m.players[0].x).toBe(0);
    expect(m.players[0].stats.trapsHit).toBe(1);
    run(m, 30, [hold('right')]);
    expect(m.world.bridges.get(1).phase).toBe('fallen');
    expect(m.players[0].x).toBe(0);
    run(m, 240);
    expect(m.world.bridges.get(1).phase).toBe('open');
  });

  it('기본 속도로 계속 달리면 붕괴 전에 건넌다', () => {
    const m = corridorMatch({ themeId: 2, traps: { ice: [[1,0],[2,0],[3,0]] } });
    run(m, 66, [hold('right')]);
    expect(m.players[0].x).toBeGreaterThanOrEqual(4);
    expect(m.players[0].stats.trapsHit).toBe(0);
  });

  it.each([0,1,2,3])('맵 %i의 평지에서 기본·가속·감속 속도가 같다', themeId => {
    for (const [effect,speed] of [[null,4], ['speedUp',5.2], ['slowDown',2]]) {
      const m = corridorMatch({themeId});
      if (effect) m.players[0].effects[effect] = 1;
      run(m, 1, [hold('right')]);
      expect(m.players[0].moveDuration).toBeCloseTo(1/speed);
    }
  });

  it.each(['easy','normal','hard'])('사막 %s는 원래 미로를 보존하고 모든 함정이 닫혀도 길이 이어진다', difficulty => {
    const m = createMatch({themeId:2, difficulty, seed:1219});
    const original = generateCourseMaze(DIFFICULTIES[difficulty], createRng(1219));
    expect(m.maze.walls).toEqual(original.maze.walls);
    expect(m.maze.distToTreasure).toEqual(original.maze.distToTreasure);
    const {width,treasure} = m.maze;
    const start = treasure.y*width+treasure.x;
    const seen = new Set([start]), queue = [start];
    for (const i of queue) {
      for (const [dir,delta] of [['left',-1],['right',1],['up',-width],['down',width]]) {
        const n=i+delta;
        if (seen.has(n) || m.traps.kind[n] || !canMove(m.maze,i%width,Math.floor(i/width),dir)) continue;
        seen.add(n); queue.push(n);
      }
    }
    expect(seen.size + m.world.bridges.size).toBe(m.maze.walls.length);
  });

  it.each([[1.95,true],[2.1,false]])('별길 진입 시각 %f에 따른 방패와 공격 소모', (time, lit) => {
    const m = corridorMatch({themeId:3,traps:{ice:[[1,0]]}});
    const [target,attacker] = m.players;
    m.time=time;
    run(m,1,[hold('right')]); run(m,18);
    expect(target.shieldUntil > m.time).toBe(lit);
    attacker.bag=['slowDown','reverse'];
    useItem(m,1,0); useItem(m,1,1); run(m,60);
    expect(target.effects.slowDown > 0).toBe(!lit);
    expect(target.effects.reverse).toBeGreaterThan(0);
    expect(target.shieldUntil).toBe(0);
  });

  it.each([[false,true],[true,true],[false,false],[true,false]])('연잎 동시 출발 %s, 첫 시도 성공 %s', (together, holds) => {
    const m = createMatch({themeId:0, seed:1332, itemSeed:42});
    const c = m.traps.crossings.values().next().value;
    const xy = i => ({x:i % m.maze.width, y:Math.floor(i/m.maze.width)});
    const a = xy(c.a), b = xy(c.b);
    const step = DIR_LIST.find(d => a.x+d.dx === b.x && a.y+d.dy === b.y);
    const d = step.name, back = oppositeDir(step).name;
    expect(canMove(m.maze,a.x,a.y,d)).toBe(false);
    expect(distancesFrom(m.maze,a)[c.b]).toBeGreaterThanOrEqual(5);
    m.phase = 'playing';
    let draws = 0;
    m.world.padRng = {next: () => (++draws === 1 && !holds) ? 0.9 : 0.1};
    m.players.forEach((p,i) => {
      const tile = i === 0 ? a : b;
      Object.assign(p,tile,{prevX:tile.x,prevY:tile.y});
    });
    m.players[0].effects.ghost = 3;
    run(m,1,[hold(d),together ? hold(back) : idle()]);
    expect(m.players[0]).toMatchObject({...(holds ? b : a), hopping:holds});
    expect(m.players[0].stuck > 0).toBe(!holds);
    expect(m.players[0].effects.ghost).toBeGreaterThan(2);
    expect(m.players[1]).toMatchObject(together && holds ? a : b);
    expect(draws).toBe(1);
    expect(m.events.filter(e => e.type === (holds ? 'pondHop' : 'pondSlip'))).toHaveLength(together ? 2 : 1);
    if (together) return;
    run(m,7 * 60 - 1,[idle(),hold(back)]);
    expect(m.players[1]).toMatchObject(b);
    expect(draws).toBe(1);
    run(m,1,[idle(),hold(back)]);
    expect(m.players[1]).toMatchObject({...a,hopping:true});
    expect(draws).toBe(2);
  });

  it.each([[0,'cross'],[3.5,'wash'],[4.5,'closed']])('부두 시각 %s의 모래톱에서 두 선수가 마주 건너면 %s', (time,result) => {
    const m = createMatch({themeId:1,seed:2623});
    const {width} = m.maze;
    const {a,b} = m.traps.shoals.values().next().value;
    const banks = [a,b].map(i => ({x:i%width,y:Math.floor(i/width)}));
    const dir = DIR_LIST.find(d => banks[0].x+d.dx === banks[1].x && banks[0].y+d.dy === banks[1].y);
    expect(canMove(m.maze,banks[0].x,banks[0].y,dir.name)).toBe(false);
    expect(distancesFrom(m.maze,banks[0])[b]).toBeGreaterThanOrEqual(9);
    m.phase = 'playing';
    m.time = time;
    m.players.forEach((p,i) => Object.assign(p,banks[i],{prevX:banks[i].x,prevY:banks[i].y}));
    run(m,1,[hold(dir.name),hold(oppositeDir(dir).name)]);
    run(m,61);
    for (const [i,p] of m.players.entries()) {
      expect(p).toMatchObject(banks[result === 'cross' ? 1-i : i]);
      expect(p.stats.trapsHit).toBe(result === 'wash' ? 1 : 0);
      expect(p.stuck > 1).toBe(result === 'wash');
    }
  });

  it.each([0, 1, 2, 3])('맵 %i의 대칭 지형 배치와 상자는 서로 겹치지 않는다', themeId => {
    const { maze, traps, boxes } = createMatch({ seed: 1219, themeId });
    expect(traps.kind.includes(TRAP.WEB)).toBe(false);
    expect(traps.kind.includes(TRAP.ICE)).toBe(themeId !== 1);
    if (themeId === 1) for (const i of traps.shoals.keys()) {
      expect(traps.shoals.has(maze.walls.length-1-i)).toBe(true);
      expect(boxes.some(b => b.y*maze.width+b.x === i)).toBe(false);
    }
    expect([...traps.kind]).toEqual([...traps.kind].reverse());
    expect(boxes.every(b => traps.kind[b.y * maze.width + b.x] === TRAP.NONE)).toBe(true);
  });
});
