import { COMET_WARNING, COMET_FLASH } from '../game/comet.js';
import { drawHive } from './beehive.js';

// All dimensions are fractions of one passage tile.
function line(ctx, color, width, points) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const p of points.slice(1)) ctx.lineTo(...p);
  ctx.stroke();
}

function observatory(ctx, h, progress) {
  const radius = h.phase === 'warning' ? 0.38 - progress * 0.16 : 0.29;
  ctx.strokeStyle = h.phase === 'active' ? '#ffad6a' : '#d4a6e6';
  ctx.lineWidth = 0.055;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    ctx.moveTo(Math.cos(a + 0.18) * radius, Math.sin(a + 0.18) * radius);
    ctx.arc(0,0,radius,a + 0.18,a + 1.38);
  }
  ctx.stroke();
  if (h.phase === 'warning') {
    line(ctx,'#ffd979',0.08,[[0.32,-0.40],[0.12*(1-progress),-0.16*(1-progress)]]);
  } else if (h.phase === 'active') {
    ctx.fillStyle = '#584660';
    ctx.beginPath();
    ctx.moveTo(-0.3,0.14);
    for (const p of [[-0.19,-0.18],[0.04,-0.3],[0.28,-0.11],[0.31,0.16],[0.09,0.27],[-0.21,0.24]]) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    line(ctx,'#ec966b',0.04,[[-0.19,-0.18],[-0.02,-0.08],[-0.08,0.08],[0.09,0.27]]);
  } else {
    line(ctx,'#d4a6e6',0.04,[[-0.08,0.03],[0.07,-0.1]]);
  }
}



// 낙석과 구분되는 보라색 조준원. 충돌 뒤에는 잔광만 남고 통행은 자유롭습니다.
export function drawComet(ctx, strike, time, cell, toPx) {
  if (!strike) return;
  const at = toPx(strike.x,strike.y);
  const left = Math.max(0,Math.min(1,(strike.landsAt-time)/COMET_WARNING));
  ctx.save();
  ctx.translate(at.x,at.y);
  ctx.scale(cell,cell);
  ctx.lineCap = 'round';
  const flash = Math.max(0,Math.min(1,(time-strike.landsAt)/COMET_FLASH));
  if (strike.landed) ctx.globalAlpha = 1-flash;
  const radius = strike.landed ? 0.34+flash*0.40 : 0.33+0.20*left;
  ctx.beginPath();
  ctx.arc(0,0,radius,0,Math.PI*2);
  ctx.fillStyle = '#612693a8';
  ctx.fill();
  ctx.strokeStyle = '#edb5ff';
  ctx.lineWidth = 0.055;
  ctx.stroke();
  for (let i=0;i<4;i++) {
    ctx.rotate(Math.PI/2);
    line(ctx,'#fff0ff',0.04,[[radius+0.09,0],[radius-0.10,0]]);
  }
  ctx.translate(0.70*left,-1.15*left);
  line(ctx,'#b58bff',0.16,[[0.23,-0.39],[0,0]]);
  line(ctx,'#f4b1ff',0.075,[[0.33,-0.48],[0.035,0.03]]);
  ctx.beginPath();
  ctx.arc(0,0,0.12,0,Math.PI*2);
  ctx.fillStyle = '#fff1ca';
  ctx.fill();
  ctx.restore();
}

export function drawHazards(ctx, hazards, time, cell, toPx) {
  for (const h of hazards.values()) {
    const p = toPx(h.x, h.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(cell, cell);
    ctx.lineCap = ctx.lineJoin = 'round';
    if (h.kind === 'hive') {
      drawHive(ctx, h, time);
      ctx.restore();
      continue;
    }
    const progress = Math.max(0, Math.min(1, (time - h.since) / (h.until - h.since || 1)));
    if (h.phase === 'warning' || h.phase === 'active') {
      ctx.fillStyle = h.phase === 'active' ? 'rgba(160,42,28,0.56)' : 'rgba(218,114,34,0.32)';
      ctx.fillRect(-0.43,-0.43,0.86,0.86);
      ctx.strokeStyle = h.phase === 'active' ? '#ff7852' : '#ffdb86';
      ctx.lineWidth = 0.055;
      ctx.setLineDash(h.phase === 'warning' ? [0.14,0.09] : []);
      ctx.lineDashOffset = -progress * 0.6;
      ctx.strokeRect(-0.4,-0.4,0.8,0.8);
      ctx.setLineDash([]);
    }
    observatory(ctx, h, progress);
    ctx.restore();
  }
}
