const TAU = Math.PI * 2;

function oval(ctx, x, y, rx, ry, tilt, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, tilt, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
}

function bee(ctx, x, y, size, t, facing) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(facing * size, size);
  ctx.rotate(-0.18 + Math.sin(t * 16) * 0.12);
  oval(ctx, -0.19,-0.45,0.65,0.42,-0.6,'#54645e');
  oval(ctx, -0.18,-0.48,0.54,0.32,-0.6,'#e7fffb');
  oval(ctx, 0,0,0.96,0.62,0,'#443421');
  oval(ctx,-0.07,-0.03,0.73,0.46,0,'#ffc24e');
  oval(ctx,-0.26,-0.04,0.18,0.46,-0.12,'#583b22');
  oval(ctx,0.57,-0.02,0.35,0.43,0,'#3d3021');
  ctx.restore();
}

function blossom(ctx, x, y, color) {
  for (let i=0; i<5; i++) {
    const angle = i*TAU/5;
    oval(ctx,x+0.052*Math.cos(angle),y+0.052*Math.sin(angle),0.052,0.035,angle,color);
  }
  oval(ctx,x,y,0.032,0.032,0,'#dda045');
}

export function drawHive(ctx, h, time) {
  const {dx,dy} = h.branch;
  const warning = h.phase === 'warning';
  const swing = warning ? Math.sin(time * 35) * 0.14 : Math.sin(time * 2.8 + h.x) * 0.025;
  const x = dx * 0.17, y = dy * 0.17 - 0.06;
  oval(ctx, x+0.04,y+0.26,0.27,0.09,-0.12,'rgba(52,41,19,0.27)');
  // A visible twig connects the hanging nest to the occupied hedge edge.
  ctx.beginPath();
  ctx.moveTo(dx*0.5,dy*0.5);
  ctx.quadraticCurveTo(x-0.16,y-0.34,x,y-0.24);
  ctx.strokeStyle = '#60452a';
  ctx.lineWidth = 0.09;
  ctx.stroke();
  oval(ctx,x-0.11,y-0.26,0.14,0.062,-0.45,'#437141');
  oval(ctx,x-0.13,y-0.29,0.1,0.031,-0.5,'#abbb63');
  // Blossoms mark this hedge even when the bees are away.
  for (const offset of [-0.35,-0.17,0.10,0.32]) {
    const fx = 0.46*dx - offset*dy, fy = 0.46*dy + offset*dx;
    blossom(ctx,fx,fy,'#ffebd4');
  }
  // 흙길 가장자리를 따라 핀 꽃이 벌집에 들어서기 전에 보입니다.
  for (const d of h.approaches ?? []) {
    for (const along of [0.36,0.60,0.83]) {
      const fx = d.dx*along - d.dy*0.29, fy = d.dy*along + d.dx*0.29;
      oval(ctx,fx-0.05,fy+0.04,0.1,0.045,-0.55,'#4e793e');
      blossom(ctx,fx,fy,along === 0.60 ? '#f7bcb1' : '#fff0d0');
    }
  }
  ctx.save();
  ctx.translate(x,y-0.24);
  ctx.rotate(swing);
  ctx.translate(0,0.24);
  ctx.beginPath();
  ctx.moveTo(-0.04,-0.25);
  ctx.bezierCurveTo(-0.20,-0.23,-0.32,0.01,-0.27,0.14);
  ctx.bezierCurveTo(-0.23,0.32,0.23,0.30,0.27,0.11);
  ctx.bezierCurveTo(0.30,-0.02,0.17,-0.24,0.04,-0.25);
  ctx.closePath();
  ctx.fillStyle = '#e9ad51';
  ctx.fill();
  ctx.strokeStyle = '#694826';
  ctx.lineWidth = 0.045;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  for (let i=0; i<4; i++) {
    const band = -0.18 + i * 0.105;
    ctx.beginPath();
    ctx.moveTo(-0.33,band);
    ctx.quadraticCurveTo(0,band+0.14,0.33,band-0.02);
    ctx.strokeStyle = '#ab6b31';
    ctx.lineWidth = 0.048;
    ctx.stroke();
    ctx.translate(0,-0.027);
    ctx.strokeStyle = '#ffda83';
    ctx.lineWidth = 0.023;
    ctx.stroke();
    ctx.translate(0,0.027);
  }
  ctx.restore();
  oval(ctx,0.085,0.105,0.085,0.067,-0.12,'#56351f');
  ctx.restore();
  if (warning) {
    for (const side of [-1,1]) {
      ctx.beginPath();
      ctx.arc(x,y,0.33 + 0.035*Math.sin(time*16),side < 0 ? 2.6 : -0.55,side < 0 ? 3.65 : 0.55);
      ctx.strokeStyle = '#fff2a8';
      ctx.lineWidth = 0.055;
      ctx.stroke();
    }
  }
  if (h.phase === 'ready' || warning) {
    const a = time * (warning ? 9 : 3) + h.x;
    for (const angle of [a,a+2.6]) {
      bee(ctx, x + 0.32*Math.cos(angle), y + 0.21*Math.sin(angle), 0.105, time, Math.sin(angle)>0?-1:1);
    }
  }
  for (const f of h.flights) {
    if (warning && !f.returning) continue;
    const bx = f.x - h.x, by = f.y - h.y;
    oval(ctx,bx,by+0.12,0.25,0.08,0,'rgba(59,45,24,0.22)');
    for (let i=0; i<3; i++) {
      const a = time*9 + i*TAU/3;
      bee(ctx,bx+0.19*Math.cos(a),by-0.12+0.12*Math.sin(a),i===0?0.14:0.115,time,Math.sin(a)>0?-1:1);
    }
  }
}
