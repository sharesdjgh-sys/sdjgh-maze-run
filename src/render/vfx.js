// 연출 상태: 말풍선과 파티클 (기획서 6.1, 8.6)
// 게임 사건(match.events)을 받아 연출을 만듭니다. 위치는 미로 좌표라서 두 화면 모두에 그려집니다.

import { ITEMS, VFX } from '../config.js';

import { startHitReaction } from './hit-reaction.js';
import { TERRAIN } from '../game/terrain.js';

const SPARKLE = ['#ffd84d', '#fff3a3', '#ffb3c6', '#ffffff'];
const SNOW = ['#e8f7ff', '#bfe6ff', '#ffffff'];
const SHARDS = ['#bfe6ff', '#8fd3ff', '#ffffff'];
const SMOKE = ['#4a3b5c', '#2b2140', '#6b5b95'];
const SWIRL = ['#9b8cff', '#6fd3ff', '#ff9bd2'];

export function createVfx() {
  return { particles: [], bubbles: [], hits: [] };
}

export function updateVfx(vfx, dt) {
  for (const p of vfx.particles) {
    p.life -= dt;
    p.vy += (p.gravity ?? 0) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  vfx.particles = vfx.particles.filter((p) => p.life > 0);
  for (const b of vfx.bubbles) b.life -= dt;
  vfx.bubbles = vfx.bubbles.filter((b) => b.life > 0);
}

/** 게임 사건 하나를 연출로 바꿉니다. */
export function handleVfxEvent(vfx, event, match) {
  const at = (i) => match.players[i];
  const contact = event.contact ?? at(event.player);
  const react = () => {
    const player = at(event.player);
    vfx.hits[event.player] = startHitReaction(event, player, match.time);
  };
  switch (event.type) {
    case 'pickup':
      bubble(vfx, event.player, event.item === 'ghost' ? '희귀! 유령 망토' : '획득!', 'normal', event.item);
      burst(vfx, event.x, event.y, { colors: SPARKLE, count: 12, speed: 3 });
      break;
    case 'bagFull':
      bubble(vfx, event.player, '가방이 가득 찼어요!', 'warn', 'box');
      break;
    case 'effect': {
      const target = at(event.player);
      bubble(vfx, event.player, ITEMS[event.item].shout, event.item, event.item);
      if (event.item === 'freeze') burst(vfx, target.x, target.y, { colors: SNOW, count: 16, speed: 2.5 });
      if (event.item === 'dark') burst(vfx, target.x, target.y, { colors: SMOKE, count: 18, speed: 2, size: 0.22 });
      if (event.item === 'speedUp') burst(vfx, target.x, target.y, { colors: SPARKLE, count: 10, speed: 3 });
      if (event.item === 'flashlight') burst(vfx, target.x, target.y, { colors: ['#fff3a3', '#ffe082', '#ffffff'], count: 16, speed: 3.5 });
      if (event.item === 'slowDown') burst(vfx, target.x, target.y, { colors: ['#9be37a', '#c5a3ff'], count: 10, speed: 1.5, gravity: 4 });
      if (event.item === 'reverse') burst(vfx, target.x, target.y, { colors: SWIRL, count: 12, speed: 2.5 });
      break;
    }
    case 'immune':
      bubble(vfx, event.player, '안 통해!', 'normal', event.item);
      break;
    case 'effectEnd':
      if (event.effect === 'freeze') {
        const p = at(event.player);
        burst(vfx, p.x, p.y, { colors: SHARDS, count: 18, speed: 4, gravity: 9, shape: 'shard' });
      }
      break;
    case 'trap': {
      const terrain = TERRAIN[match.themeId ?? 0];
      const point = event.trap === 'web';
      bubble(vfx, event.player, terrain.pathShout, 'near', !match.themeId && point ? 'web' : null);
      burst(vfx, at(event.player).x, at(event.player).y, { colors: match.themeId === 2 && point ? ['#4cdac9', '#bcfff1'] : terrain.colors, count: 8, speed: 2, gravity: !match.themeId && !point ? 6 : 0 });
      break;
    }
    case 'hiveWake':
      for (const i of event.players) bubble(vfx, i, '윙윙! 벌이다!', 'warn');
      break;
    case 'cometLand':
      burst(vfx, event.x, event.y, { colors: ['#efd1ff', '#a383ff'], count: 6, speed: 1.7, gravity: 6, shape: 'shard' });
      break;
    case 'hazardHit': {
      react();
      const hit = vfx.hits[event.player];
      burst(vfx, contact.x, contact.y, { colors: [hit.style.color, '#fff2bd'], count: 7,
        speed: 1.8, size: 0.15, gravity: 6, shape: 'shard' });
      const labels = { hive: '따끔! 벌에 쏘였어!', meteor: '운석이 떨어졌다!', comet: '유성 충돌! 잠깐 기절!' };
      bubble(vfx, event.player, labels[event.kind], 'warn');
      break;
    }
    case 'scorpionSting':
      react();
      bubble(vfx, event.player, '따끔! 3초간 반속', 'warn');
      burst(vfx, contact.x, contact.y, { colors: ['#bb72cb','#704786'], count: 8, speed: 2 });
      break;
    case 'pondEscape':
      bubble(vfx,event.player,'벌을 따돌렸어!', 'near');
      break;
    case 'pondSlip':
      react();
      bubble(vfx,event.player,'풍덩! 연잎이 접혔어!', 'warn');
      burst(vfx,at(event.player).x,at(event.player).y,{colors:['#71c4bc','#d8fbf7'],count:14,speed:3,gravity:6});
      break;
    case 'pondHop':
      bubble(vfx,event.player,'폴짝!', 'near');
      burst(vfx,at(event.player).x,at(event.player).y,{colors:['#9fd676','#e5f9b0'],count:8,speed:2});
      break;
    case 'washout':
      react();
      bubble(vfx,event.player,'밀물! 사다리로 돌아왔어!', 'warn');
      burst(vfx,contact.x,contact.y,{colors:['#faf3cd','#7ee0de'],count:16,speed:3});
      break;
    case 'starBlock':
      bubble(vfx,event.player,'별빛 방어!', 'near');
      burst(vfx,at(event.player).x,at(event.player).y,{colors:SPARKLE,count:14,speed:3});
      break;
    case 'bridgeFall':
      react();
      bubble(vfx, event.player, '무너졌다!', 'warn');
      burst(vfx, contact.x, contact.y, { colors: ['#c78845','#efc589'], count: 14, speed: 3 });
      break;
    case 'boxRespawn':
      burst(vfx, event.x, event.y, { colors: SPARKLE, count: 6, speed: 1.5 });
      break;
    case 'school':
      bubble(vfx, event.player, '등교 완료! 이제 하교!', 'near', 'school');
      burst(vfx, event.x, event.y, { colors: SPARKLE, count: 22, speed: 4 });
      break;
    case 'near':
      bubble(vfx, event.player, '집이 코앞이야!', 'near', 'home');
      break;
  }
}

/** icon: 말풍선 앞에 붙일 3D 아이콘 이름 (src/data/icons.js) */
function bubble(vfx, player, text, tone = 'normal', icon = null) {
  // 같은 사람 머리 위의 이전 말풍선은 지우고 새로 띄웁니다.
  vfx.bubbles = vfx.bubbles.filter((b) => b.player !== player);
  vfx.bubbles.push({ player, text, tone, icon, life: VFX.bubbleTime, maxLife: VFX.bubbleTime });
}

function burst(vfx, x, y, { colors, count = 10, speed = 2, gravity = 0, size = 0.12, shape = 'dot' }) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    const life = 0.5 + Math.random() * 0.4;
    vfx.particles.push({
      x: x + (Math.random() - 0.5) * 0.3,
      y: y + (Math.random() - 0.5) * 0.3,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - (gravity ? 2 : 0),
      gravity,
      life,
      maxLife: life,
      color: colors[i % colors.length],
      size: size * (0.6 + Math.random() * 0.8),
      shape,
      spin: Math.random() * Math.PI,
    });
  }
}
