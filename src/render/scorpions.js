import { drawMapObject } from './mapObjects.js';
import { scorpionPose } from '../game/scorpion.js';

// Draw in cell units. The pincers face forward; the segmented tail curls back over the body.
export function drawScorpions(ctx, routes, time, cell, toPx) {
  for (const route of routes) {
    const pose = scorpionPose(route,time);
    const p = toPx(pose.x,pose.y);
    const target = toPx(pose.target.x,pose.target.y);
    ctx.save();
    if (pose.phase === 'warn' || pose.phase === 'strike') {
      ctx.fillStyle = pose.phase === 'warn' ? 'rgba(216,81,26,.32)' : 'rgba(255,105,40,.68)';
      ctx.strokeStyle = '#803218';
      ctx.lineWidth = Math.max(1,cell*0.035);
      ctx.beginPath();
      ctx.roundRect(target.x-cell*.36,target.y-cell*.36,cell*.72,cell*.72,cell*.12);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold '+cell*.52+'px sans-serif';
      ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillStyle='#562611';
      ctx.fillText('!',target.x,target.y);
    }
    ctx.translate(p.x,p.y);
    ctx.rotate(pose.angle);
    ctx.scale(cell,cell);
    const strike = pose.phase === 'strike';
    const walk = pose.phase === 'walk';
    if (walk) ctx.rotate(Math.sin(time*14)*0.045);
    const reach = strike ? 0.32 : pose.phase === 'warn' ? -0.055 : 0;
    const bob = walk ? Math.sin(time*18)*0.015 : 0;
    drawMapObject(ctx,strike ? 'strike' : 'scorpion',reach,bob,strike ? 1.12 : 0.99);
    ctx.restore();
  }
}
