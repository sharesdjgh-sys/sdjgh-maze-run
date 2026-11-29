import { expect, it } from 'vitest';
import { createVfx, handleVfxEvent } from '../src/render/vfx.js';
import { sampleHitReaction } from '../src/render/hit-reaction.js';
import { corridorMatch, hold, run } from './helpers.js';
import { createHazard } from '../src/game/hazards.js';

it('운석에 맞은 캐릭터는 충돌 좌표에서 시작해 실제 복귀 칸에 착지한다', () => {
  const match = corridorMatch({ themeId: 3 });
  match.hazards.set(1, createHazard('meteor', 1, 0));
  run(match, 1, [hold('right')]);
  run(match, 68);
  const event = match.events.find(e => e.type === 'hazardHit');
  const vfx = createVfx();
  handleVfxEvent(vfx, event, match);
  const player = match.players[event.player];
  const hit = vfx.hits[event.player];
  expect(player.x).toBe(0);
  expect(sampleHitReaction(hit, match.time, player, false).x + player.x).toBe(1);
  expect(sampleHitReaction(hit, match.time + 0.2, player, false).lift).toBeGreaterThan(0);
  expect(sampleHitReaction(hit, match.time + 0.5, player, false)).toBeNull();
  expect(vfx.hits[1]).toBeUndefined();
});

it('유성은 방어되면 피격 모션이 없고, 맞으면 모션 감소 설정에서도 기절이 표시된다', () => {
  const match = corridorMatch({ themeId: 3 });
  const player = match.players[0];
  const vfx = createVfx();
  handleVfxEvent(vfx, { type: 'starBlock', player: 0 }, match);
  expect(vfx.hits[0]).toBeUndefined();
  player.stuck = 1.8;
  handleVfxEvent(vfx, { type: 'hazardHit', kind: 'comet', player: 0 }, match);
  const hit = vfx.hits[0];
  expect(sampleHitReaction(hit, match.time + 0.2, player, true)).toMatchObject({
    x: 0, y: 0, lift: 0, tilt: 0, squash: 0, wince: true, dazed: true,
  });
  expect(sampleHitReaction(hit, match.time + 1, player, false).dazed).toBe(true);
  expect(sampleHitReaction(hit, match.time + 2, player, false)).toBeNull();
});
