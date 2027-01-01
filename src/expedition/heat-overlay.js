import {heatRadius,sources} from './heat.js?v=land1';
import {scale} from './travel.js?v=navmesh1';

// Draw into the cached tactical sheet on resize, a shift or a claim.
export function paintHeat(g,cycle,time,claimed=0){
 g.save();
 const active=sources(cycle,time),radius=heatRadius(active);
 for(const i of [1,0]){
  const p=active[i],primary=i===0;
  const x=p.x/scale,y=p.y/scale,r=radius/scale;
  const glow=g.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,primary?'#d75c3680':'#e8bf5d60');
  glow.addColorStop(.45,primary?'#db774244':'#eecb5a36');
  glow.addColorStop(1,'#ffb43100');
  g.fillStyle=glow;g.fillRect(x-r,y-r,2*r,2*r);
  g.lineWidth=3.5;g.strokeStyle=primary?'#f6a477':'#f6dc86';
  g.beginPath();g.arc(x,y,42,0,2*Math.PI);g.stroke();
  g.strokeStyle='#42170b';g.lineWidth=2;
  g.beginPath();g.arc(x,y,45,0,2*Math.PI);g.stroke();
  g.fillStyle=primary?'#92191a':'#573519';
  g.beginPath();g.roundRect(x-30,y-57,60,25,6);g.fill();
  g.font='bold 20px system-ui';g.textAlign='center';
  g.fillStyle=primary?'#fff4e9':'#ffe071';
  g.fillText(claimed&(1<<i)?'Taken':primary?'+150':'+50',x,y-37,56);
 }
 g.restore();
}
