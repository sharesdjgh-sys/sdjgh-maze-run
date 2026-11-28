import { tidePhase } from '../game/tides.js';

// One tile is one drawing unit. The two short ladders sit on the permanent quays.
export function drawShoal(ctx, time) {
  const phase = tidePhase(time);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-0.86,-0.22);
  ctx.quadraticCurveTo(-0.58,-0.29,-0.56,-0.43);
  ctx.bezierCurveTo(-0.22,-0.36,0.07,-0.53,0.39,-0.43);
  ctx.quadraticCurveTo(0.53,-0.25,0.86,-0.24);
  ctx.lineTo(0.86,0.22);
  ctx.quadraticCurveTo(0.56,0.24,0.45,0.42);
  ctx.bezierCurveTo(0.16,0.52,-0.18,0.32,-0.48,0.44);
  ctx.quadraticCurveTo(-0.60,0.25,-0.86,0.23);
  ctx.closePath();
  ctx.fillStyle = '#715541';
  ctx.fill();
  ctx.clip();
  const water = ctx.createLinearGradient(0,-0.36,0,0.36);
  water.addColorStop(0,'#205967');
  water.addColorStop(0.56,'#449aa6');
  water.addColorStop(1,'#88c7bc');
  ctx.fillStyle = water;
  ctx.fillRect(-0.82,-0.53,1.64,1.06);
  ctx.strokeStyle = '#b4e2d4';
  ctx.lineWidth = 0.015;
  for (const x of [-0.52,-0.11,0.32]) {
    const y = 0.30+0.025*Math.sin(time*2+x*5);
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.quadraticCurveTo(x+0.085,y+0.035,x+0.17,y);
    ctx.stroke();
  }
  const flood = phase === 'flood';
  if (!flood) {
    const half = phase === 'foam' ? 0.14 : 0.23;
    ctx.beginPath();
    ctx.moveTo(-0.72,-half);
    ctx.bezierCurveTo(-0.40,-half-0.17,0.12,0.08-half,0.72,-half-0.02);
    ctx.lineTo(0.72,half);
    ctx.bezierCurveTo(0.26,half-0.08,-0.26,half+0.16,-0.72,half);
    ctx.closePath();
    ctx.fillStyle = '#eac997';
    ctx.fill();
    ctx.strokeStyle = '#fff0cb';
    ctx.lineWidth = 0.025;
    ctx.stroke();
    ctx.fillStyle = '#b58c64';
    for (const [x,y] of [[-0.34,-0.03],[-0.19,0.055],[0.18,-0.025],[0.32,0.05]]) {
      ctx.beginPath();
      ctx.ellipse(x,y,0.035,0.018,-0.35,0,Math.PI*2);
      ctx.fill();
    }
  }
  if (phase !== 'sand') {
    const wave = (time*1.7)%1;
    for (const side of [-1,1]) {
      const y = side*(flood ? 0.27-wave*0.32 : 0.34-wave*0.23);
      ctx.beginPath();
      ctx.moveTo(-0.70,y);
      for (let x=-0.70;x<0.65;x+=0.28) ctx.quadraticCurveTo(x+0.13,y-side*0.12,x+0.28,y);
      ctx.strokeStyle = '#effff7';
      ctx.lineWidth = phase === 'foam' ? 0.065 : 0.04;
      ctx.stroke();
    }
  }
  for (const side of [-1,1]) {
    ctx.save();
    ctx.scale(side,1);
    ctx.fillStyle = '#59402d';
    ctx.fillRect(0.47,-0.19,0.35,0.055);
    ctx.fillRect(0.47,0.14,0.35,0.055);
    ctx.fillStyle = '#efce93';
    for (const x of [0.52,0.64,0.76]) ctx.fillRect(x,-0.17,0.043,0.34);
    ctx.restore();
  }
  ctx.restore();
}

export function drawShoals(ctx, shoals, width, time, cell, toPx) {
  if (!shoals) return;
  for (const [i,c] of shoals) {
    if (i !== c.a) continue;
    const a = toPx(i%width,Math.floor(i/width));
    const b = toPx(c.b%width,Math.floor(c.b/width));
    ctx.save();
    ctx.translate((a.x+b.x)/2,(a.y+b.y)/2);
    ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x));
    ctx.scale(cell,cell);
    drawShoal(ctx,time);
    ctx.restore();
  }
}
