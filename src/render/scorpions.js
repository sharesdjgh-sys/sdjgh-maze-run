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
    ctx.lineCap='round'; ctx.lineJoin='round';
    const stroke = (coords,color,width) => {
      ctx.beginPath(); ctx.moveTo(coords[0],coords[1]);
      for (let i=2;i<coords.length;i+=2) ctx.lineTo(coords[i],coords[i+1]);
      ctx.strokeStyle=color; ctx.lineWidth=width; ctx.stroke();
    };
    const oval=(x,y,rx,ry,fill,angle=0)=>{
      ctx.beginPath(); ctx.ellipse(x,y,rx,ry,angle,0,2*Math.PI); ctx.fillStyle=fill;ctx.fill();
    };
    oval(-.02,.035,.34,.18,'rgba(55,30,20,.27)');
    for (const side of [-1,1]) {
      for(let i=0;i<4;i++) {
        const x=-.19+i*.095;
        const step=pose.phase==='walk' ? .027*Math.sin(time*13+i*2+side) : 0;
        stroke([x,side*.06,x-.045,side*.19,x-.105+step,side*.24],'#502a24',.034);
      }
      stroke([.09,side*.07,.20,side*.17,.29,side*.17],'#642e28',.07);
      oval(.30,side*.17,.105,.062,'#9b4329',-side*.18);
      stroke([.32,side*.16,.395,side*.12],'#42272a',.032);
    }
    oval(-.04,0,.235,.113,'#552f35');
    for(let i=0;i<4;i++) oval(-.17+i*.07,0,.046,.092-i*.006,'#955333');
    oval(.13,0,.085,.095,'#69332e');
    for(const side of [-1,1]) oval(.17,.042*side,.015,.015,'#ffe89b');
    const raised=pose.phase==='warn', strike=pose.phase==='strike';
    const tail=strike ? [-.20,0,-.20,-.21,.12,-.25,.53,-.10,.85,0] :
      raised ? [-.20,0,-.30,-.15,-.24,-.35,-.02,-.42,.13,-.28] :
      [-.20,0,-.35,-.06,-.41,-.20,-.32,-.27,-.21,-.20];
    stroke(tail,'#46282e',.095);
    stroke(tail,raised?'#da883f':'#a35930',.064);
    for(let i=2;i<tail.length-2;i+=2) oval(tail[i],tail[i+1],.054,.049,'#be7744');
    oval(tail.at(-2),tail.at(-1),.054,.03,'#44242e',.6);
    ctx.restore();
  }
}
