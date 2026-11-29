import { drawMapObject } from './mapObjects.js';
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
    const height = phase === 'foam' ? 0.30 : 0.58;
    drawMapObject(ctx,'shoal',0,0,1.55,height);
  }
  if (phase !== 'sand') {
    const drift = Math.sin(time*7)*0.055;
    drawMapObject(ctx,'tide',0,(flood ? -0.09 : -0.24)+drift,1.62,flood ? 0.51 : 0.25);
    ctx.save();
    ctx.scale(-1,-1);
    drawMapObject(ctx,'tide',0,(flood ? -0.20 : -0.29)-drift,1.50,flood ? 0.32 : 0.18);
    ctx.restore();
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
