import { describe, expect, it } from 'vitest';
import { createMatch } from '../src/game/match.js';
import { scorpionPose } from '../src/game/scorpion.js';
import { corridorMatch, run, hold } from './helpers.js';

const route = { a:{x:1,y:0}, b:{x:2,y:0} };
function fixture() {
  const match = corridorMatch({themeId:2});
  match.scorpions = [route];
  return match;
}

describe('사막 전갈', () => {
  it('순찰하고 멈춰 꼬리를 든 뒤 예고한 칸을 찌르고 쉰다', () => {
    expect(scorpionPose(route,0.6).phase).toBe('walk');
    expect(scorpionPose(route,1.5)).toMatchObject({phase:'warn', target:route.a});
    expect(scorpionPose(route,2.3)).toMatchObject({phase:'strike', target:route.a});
    expect(scorpionPose(route,3).phase).toBe('rest');
  });

  it.each(['easy','normal','hard'])('학교가 가까워지는 두 대칭 입구에서만 순찰한다 (%s)', difficulty => {
    const m=createMatch({ difficulty, themeId:2, seed:198 });
    const dist=p=>m.maze.distToTreasure[p.y*m.maze.width+p.x];
    expect(m.scorpions).toHaveLength(2);
    for (const {a,b} of m.scorpions) {
      expect(dist(a)).toBeLessThanOrEqual(4);
      expect(dist(b)).toBe(dist(a)-1);
      expect(dist(b)).toBeGreaterThan(0);
    }
    expect(m.scorpions[0].a.x+m.scorpions[1].a.x).toBe(m.maze.width-1);
    expect(m.scorpions[0].a.y+m.scorpions[1].a.y).toBe(m.maze.height-1);
  });

  it('찌른 뒤 2.5초 동안 후발 주자가 같은 칸을 통과할 수 있다', () => {
    const m=fixture();
    m.time=2.45;
    run(m,55,[hold('right')]);
    expect(m.players[0].x).toBeGreaterThan(2);
    expect(m.players[0].venom).toBe(0);
    expect(scorpionPose(route,4.93).phase).toBe('rest');
  });

  it('찌른 칸에 남으면 이전 칸으로 밀려나고 독은 갱신되지 않는다', () => {
    const m=fixture(), p=m.players[0];
    p.bag[0]='flashlight';
    run(m,1,[hold('right')]);
    run(m,100);
    expect(p.x).toBe(1);
    expect(p.venom).toBe(0);
    run(m,37);
    expect(p.x).toBe(0);
    expect(p.venom).toBeGreaterThan(2.8);
    expect(p.bag[0]).toBe('flashlight');
    run(m,1,[hold('right')]);
    expect(p.moveDuration).toBeCloseTo(0.5);
    run(m,35);
    const remaining=p.venom;
    m.time=2.22;
    run(m,3);
    expect(p.venom).toBeLessThan(remaining);
    expect(p.stats.trapsHit).toBe(1);
    run(m,180);
    expect(p.venom).toBe(0);
  });

  it('경고를 보고 먼저 지나가면 맞지 않는다', () => {
    const m=fixture();
    m.time=1.4;
    run(m,150,[hold('right')]);
    expect(m.players[0].stats.trapsHit).toBe(0);
    expect(m.players[0].venom).toBe(0);
  });
});
