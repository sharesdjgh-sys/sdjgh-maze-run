import { PAD_RECOVERY } from '../game/ponds.js';

export function drawLeaf(ctx, bob) {
  ctx.translate(0, bob);
  ctx.fillStyle = 'rgba(28,69,48,.35)';
  ctx.beginPath();
  ctx.ellipse(0.01,0.04,0.21,0.14,0,0,Math.PI*2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-0.04,0);
  ctx.ellipse(0,0,0.21,0.15,0,0.28,Math.PI*2-0.22);
  ctx.closePath();
  ctx.fillStyle = '#7baa55';
  ctx.fill();
  ctx.strokeStyle = '#dceca3';
  ctx.lineWidth = 0.025;
  ctx.stroke();
  ctx.strokeStyle = '#52794a';
  ctx.lineWidth = 0.016;
  for (const [x,y] of [[-0.17,0],[-0.11,-0.09],[0.06,0.09]]) {
    ctx.beginPath();
    ctx.moveTo(-0.04,0);
    ctx.lineTo(x,y);
    ctx.stroke();
  }
}

// 가로로 건너는 두 둑을 기준으로 그린 뒤, 세로 징검길은 통째로 회전합니다.
export function drawCreek(ctx, {a,b}, width, cell) {
  const ax = a % width, ay = Math.floor(a / width);
  const bx = b % width, by = Math.floor(b / width);
  ctx.save();
  ctx.translate((ax+bx+1)*cell/2, (ay+by+1)*cell/2);
  ctx.rotate(Math.atan2(by-ay,bx-ax));
  ctx.scale(cell,cell);
  ctx.beginPath();
  ctx.moveTo(-0.19,-0.5);
  ctx.bezierCurveTo(-0.53,-0.46,-0.31,-0.18,-0.46,0.02);
  ctx.bezierCurveTo(-0.51,0.24,-0.14,0.35,-0.20,0.48);
  ctx.quadraticCurveTo(0,0.55,0.15,0.48);
  ctx.bezierCurveTo(0.12,0.29,0.54,0.22,0.44,-0.01);
  ctx.bezierCurveTo(0.30,-0.21,0.48,-0.43,0.17,-0.5);
  ctx.closePath();
  const water = ctx.createLinearGradient(-0.45,0,0.45,0);
  water.addColorStop(0,'#addab7');
  water.addColorStop(0.5,'#338e93');
  water.addColorStop(1,'#97d7be');
  ctx.fillStyle = water;
  ctx.fill();
  ctx.strokeStyle = '#7d7954';
  ctx.lineWidth = 0.035;
  ctx.stroke();
  ctx.lineCap = 'round';
  for (const side of [-1,1]) {
    ctx.save();
    ctx.rotate(side === 1 ? 0 : Math.PI);
    ctx.beginPath();
    ctx.moveTo(-0.20,0.13);
    ctx.quadraticCurveTo(-0.08,0.21,-0.12,0.32);
    ctx.strokeStyle = '#cff0dd';
    ctx.lineWidth = 0.022;
    ctx.stroke();
    for (const lean of [-0.10,0,0.07]) {
      ctx.beginPath();
      ctx.moveTo(0.17,0.46);
      ctx.quadraticCurveTo(0.17+lean,0.38,0.17+lean*1.5,0.31);
      ctx.strokeStyle = '#657f40';
      ctx.lineWidth = 0.032;
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

// 이어진 벽 가장자리를 따라 물길을 연장합니다. 통로를 가로막는 물은 그리지 않습니다.
export function extendCreeks(ctx, segments, crossings, width, height, cell) {
  if (!crossings?.size) return segments;
  const links = new Map(), streams = new Set();
  for (const edge of segments) {
    const [x,y,ex,ey] = edge;
    if ((x === ex && (x === 0 || x === width*cell)) ||
        (y === ey && (y === 0 || y === height*cell))) continue;
    for (const [sx,sy,tx,ty] of [[x,y,ex,ey],[ex,ey,x,y]]) {
      const key = sx + ',' + sy;
      if (!links.has(key)) links.set(key,[]);
      links.get(key).push({edge,tx,ty});
    }
  }
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [i,c] of crossings) {
    if (i !== c.a) continue;
    const ax = i%width, ay = Math.floor(i/width);
    const bx = c.b%width, by = Math.floor(c.b/width);
    const cx = (ax+bx+1)*cell/2, cy = (ay+by+1)*cell/2;
    for (const sign of [-1,1]) {
      let dx = (ay-by)*cell*sign, dy = (bx-ax)*cell*sign;
      let x = cx+dx/2, y = cy+dy/2;
      const water = new Path2D();
      water.moveTo(x-dx*0.17,y-dy*0.17);
      let length = 0;
      for (; length<2; length++) {
        const choices = (links.get(x+','+y) ?? []).filter(s => !streams.has(s.edge));
        const next = choices.find(s => s.tx-x === dx && s.ty-y === dy) ?? choices[0];
        if (!next) break;
        streams.add(next.edge);
        dx = next.tx-x;
        dy = next.ty-y;
        water.quadraticCurveTo(x+dx*0.5-dy*0.07,y+dy*0.5+dx*0.07,next.tx,next.ty);
        x = next.tx;
        y = next.ty;
      }
      if (!length) continue;
      for (const [color,thickness] of [['#807851',0.40],['#9cc9a7',0.34],['#57a6a3',0.24]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = cell*thickness;
        ctx.stroke(water);
      }
    }
  }
  ctx.restore();
  return segments.filter(edge => !streams.has(edge));
}

export function drawPondCrossings(ctx, crossings, width, time, cell, toPx) {
  if (!crossings) return;
  for (const [i,c] of crossings) {
    if (i !== c.a) continue;
    const a = toPx(i % width, Math.floor(i/width));
    const b = toPx(c.b % width, Math.floor(c.b/width));
    const age = time - c.usedAt;
    ctx.save();
    ctx.translate((a.x+b.x)/2,(a.y+b.y)/2);
    ctx.scale(cell,cell);
    if (age >= PAD_RECOVERY - 1e-9) {
      drawLeaf(ctx,Math.sin(time*2.8+i)*0.018);
    } else {
      const ring = age % 1;
      ctx.strokeStyle = 'rgba(222,250,239,'+(0.8-0.65*ring)+')';
      ctx.lineWidth = 0.025;
      ctx.beginPath();
      ctx.ellipse(0,0,0.09+0.18*ring,0.045+0.1*ring,0,0,Math.PI*2);
      ctx.stroke();
      const remaining = PAD_RECOVERY - age;
      if (remaining < 0.35) {
        const size = 1 - remaining/0.35;
        ctx.scale(size,size);
        drawLeaf(ctx,0);
      }
    }
    ctx.restore();
  }
}
