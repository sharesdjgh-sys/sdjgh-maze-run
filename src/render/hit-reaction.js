import { DIRS } from '../game/dir.js';
import { playerRenderPosition } from '../game/player.js';

// Motion is measured in maze cells so the reaction scales with the board.
const IMPACT = {
  meteor: { color: '#ff9e43', duration: 0.48, lift: 0.40, recoil: 0.19 },
  comet: { color: '#d1a1ff', duration: 0.64, lift: 0.46, recoil: 0.28 },
  scorpionSting: { color: '#d789f4', duration: 0.43, lift: 0.27, recoil: 0.18 },
  hive: { color: '#ffce48', duration: 0.38, lift: 0.27, recoil: 0.19 },
  washout: { color: '#9af1f5', duration: 0.53, lift: -0.17, recoil: 0.10 },
  pondSlip: { color: '#9af1f5', duration: 0.44, lift: -0.30, recoil: 0.10 },
  bridgeFall: { color: '#f1b46c', duration: 0.50, lift: -0.23, recoil: 0.10 },
};

export function startHitReaction(event, player, time) {
  const kind = event.kind ?? event.type;
  const style = IMPACT[kind];
  const landing = playerRenderPosition(player);
  const contact = event.contact ?? landing;
  const offsetX = contact.x - landing.x;
  const offsetY = contact.y - landing.y;
  const facing = DIRS[player.facing];
  let dx = -offsetX, dy = -offsetY;
  if (event.source) {
    dx = contact.x - event.source.x;
    dy = contact.y - event.source.y;
  } else if (kind === 'comet') {
    dx = -0.65;
    dy = 1;
  }
  if (Math.hypot(dx, dy) < 0.05) { dx = -facing.dx; dy = -facing.dy; }
  const length = Math.hypot(dx, dy);
  return { kind, style, time, dazedUntil: time + player.stuck, offsetX, offsetY, dx: dx / length, dy: dy / length };
}

export function sampleHitReaction(hit, time, player, reducedMotion) {
  if (!hit) return null;
  const t = Math.max(0, (time - hit.time) / hit.style.duration);
  const dazed = (hit.kind === 'comet' || hit.kind === 'hive') && time < hit.dazedUntil && player.stuck > 0;
  if (t >= 1 && !dazed) return null;
  const arc = t < 1 ? Math.sin(Math.PI * t) : 0;
  const carry = reducedMotion ? 0 : (1 - Math.min(1, t)) ** 2;
  const recoil = reducedMotion ? 0 : arc * hit.style.recoil;
  const side = Math.abs(hit.dx) > 0.1 ? Math.sign(hit.dx) : (player.index === 0 ? -1 : 1);
  // Contact compresses the figure, the rebound extends it, landing compresses it again.
  const squash = t < 0.15 ? 0.25 * (1 - t / 0.15)
    : t < 0.7 ? -0.11 * Math.sin(Math.PI * (t - 0.15) / 0.55)
    : t < 1 ? 0.14 * Math.sin(Math.PI * (t - 0.7) / 0.3) : 0;
  return {
    x: hit.offsetX * carry + hit.dx * recoil,
    y: hit.offsetY * carry + hit.dy * recoil,
    lift: reducedMotion ? 0 : arc * hit.style.lift,
    tilt: reducedMotion ? 0 : side * arc * 0.42,
    squash: reducedMotion ? 0 : squash,
    wince: t < 0.75,
    dazed,
    accent: Math.max(0, 1 - t),
    color: hit.style.color,
  };
}

// Short inked impact strokes frame the silhouette and leave the face visible.
export function drawHitStrokes(ctx, x, y, size, hit) {
  if (hit.accent <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.globalAlpha = Math.min(1, hit.accent * 2.5);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.036;
  ctx.strokeStyle = '#543553';
  ctx.fillStyle = hit.color;
  for (const angle of [-2.8, -2.45, -0.58, -0.22]) {
    ctx.save();
    ctx.rotate(angle);
    const inner = 0.39 + (1 - hit.accent) * 0.11;
    ctx.beginPath();
    ctx.moveTo(inner, 0);
    ctx.lineTo(inner + 0.24, -0.083);
    ctx.lineTo(inner + 0.18, 0.045);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
