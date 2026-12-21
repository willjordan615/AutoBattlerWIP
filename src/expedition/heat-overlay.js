import {radius,sources} from './heat.js?v=heat1';
import {scale} from './travel.js?v=brush1';

// Draw into the cached tactical sheet only on resize or a shift.
export function paintHeat(g,cycle,time){
 g.save();
 for(const p of sources(cycle,time)){
  const x=p.x/scale,y=p.y/scale,r=radius/scale;
  const glow=g.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,'#ff472187');
  glow.addColorStop(.45,'#ff6b2070');
  glow.addColorStop(1,'#ffb43100');
  g.fillStyle=glow;g.fillRect(x-r,y-r,2*r,2*r);
  g.lineWidth=4;g.strokeStyle='#ffda75';
  g.beginPath();g.arc(x,y,42,0,2*Math.PI);g.stroke();
  g.strokeStyle='#9d300e';g.lineWidth=2;
  g.beginPath();g.arc(x,y,45,0,2*Math.PI);g.stroke();
 }
 g.restore();
}
