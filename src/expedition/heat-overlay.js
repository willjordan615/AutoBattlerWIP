import {heatRadius,sources} from './heat.js?v=discoveries1';
import {scale} from './travel.js?v=discoveries1';

// Draw into the cached tactical sheet only on resize or a shift.
export function paintHeat(g,cycle,time){
 g.save();
 const active=sources(cycle,time),radius=heatRadius(active);
 for(const i of [1,0]){
  const p=active[i],primary=i===0;
  const x=p.x/scale,y=p.y/scale,r=radius/scale;
  const glow=g.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,primary?'#fa1826b0':'#ffd13a80');
  glow.addColorStop(.45,primary?'#ff392276':'#ffb43150');
  glow.addColorStop(1,'#ffb43100');
  g.fillStyle=glow;g.fillRect(x-r,y-r,2*r,2*r);
  g.lineWidth=5;g.strokeStyle=primary?'#ff382a':'#ffdb50';
  g.beginPath();g.arc(x,y,42,0,2*Math.PI);g.stroke();
  g.strokeStyle='#42170b';g.lineWidth=2;
  g.beginPath();g.arc(x,y,45,0,2*Math.PI);g.stroke();
  g.fillStyle=primary?'#92191a':'#573519';
  g.fillRect(x-30,y-57,60,25);
  g.font='bold 20px system-ui';g.textAlign='center';
  g.fillStyle=primary?'#fff4e9':'#ffe071';
  g.fillText(primary?'+150':'+50',x,y-37);
 }
 g.restore();
}
