// Small, analytic effects over existing artwork. Only server-authorized
// visible sites are painted. No particles retained between frames.
import {deploy,scale} from './travel.js?v=navmesh1';

const detail={
 fire:'Smoke and salvage · undead nearby',
 wreck:'Scattered supplies · search the cart',
 grave:'Disturbed ground · search carefully',
 distress:'Emergency supplies · undead nearby'
};
export function environmentNotice(country,d,baseline,occupied){
 if(country.environmentRun!==d.runId){
  country.environmentRun=d.runId;country.environmentNotices=new Set();
 }
 const seen=country.environmentNotices;
 let next=null;
 for(const e of d.environment??[]){
  if(seen.has(e.key))continue;
  if(baseline){seen.add(e.key);continue;}
  if(occupied||next)continue;
  seen.add(e.key);
  next={kind:'place',title:e.title,detail:e.seen?(e.available===false?'Salvage already searched':detail[e.kind]):'Disturbance nearby',rank:1};
 }
 return next;
}
function disc(g,x,y,r,color){
 g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
}
export function drawEnvironment(g,view,events,time,animate){
 const {left,top,z,width,height}=view;
 g.save();g.setTransform(1,0,0,1,0,0);
 for(const e of events??[]){
  if(!e.seen)continue;
  const p=deploy(e.kind==='fire'?e.lot??e.site:e.site);
  const x=(p.x/scale-left)*z,y=(p.y/scale-top)*z;
  const s=Math.max(1,Math.min(3,z));
  if(x<-80*s||x>width+80*s||y<-40*s||y>height+120*s)continue;
  g.save();g.translate(x,y);g.scale(s,s);
  const t=animate?time:0;
  if(e.kind==='fire'){
   // Flames stay short, not a gameplay damage-zone indicator.
   for(let k=0;k<3;k++){
    const dx=(k-1)*9,dy=Math.sin(t*6+k)*3;
    g.fillStyle='#e66c34';g.strokeStyle='#713b25';g.lineWidth=1;
    g.beginPath();g.moveTo(dx-5,-6);g.quadraticCurveTo(dx-9,-13,dx+dy,-26);g.quadraticCurveTo(dx+10,-13,dx+5,-6);g.closePath();g.fill();g.stroke();
    disc(g,dx,-10,3,'#f8c45f');
   }
   for(let k=0;k<5;k++){
    const phase=animate?(t*.28+k/5)%1:k/5;
    disc(g,phase*16+Math.sin(k*4)*4,-23-phase*46,7+phase*10,'rgba(84,73,65,'+(.30*(1-phase))+')');
   }
  }else if(e.kind==='grave'){
   // Faint, local wisps above the existing grave/shrine art.
   for(let k=0;k<4;k++){
    const phase=animate?(t*.32+k/4)%1:k/4;
    const dx=Math.sin(k*2.5+phase*3)*11;
    disc(g,dx,-3-phase*20,2+phase,'rgba(169,211,177,'+(.7*(1-phase))+')');
   }
  }else if(e.kind==='wreck'&&e.available!==false){
   // A small warm glint over the existing cart, not another loot icon.
   for(let k=0;k<3;k++){
    const phase=animate?(t*.55+k/3)%1:.4;
    const dx=(k-1)*7,dy=-5-phase*10;
    g.globalAlpha=.7*(1-phase);g.fillStyle='#ffda83';
    g.fillRect(dx-1,dy-3,2,6);g.fillRect(dx-3,dy-1,6,2);
   }
  }else if(e.kind==='distress'){
   // Distress signal at the door: warm light and brief rising wisps.
   disc(g,0,-12,8,'rgba(245,173,76,.20)');
   disc(g,0,-12,3,'#ffd38a');
   for(let k=0;k<3;k++){
    const phase=animate?(t*.45+k/3)%1:k/3;
    disc(g,Math.sin(k*3)*4,-19-phase*22,2,'rgba(242,195,111,'+(.55*(1-phase))+')');
   }
  }
  g.restore();
 }
 g.restore();
}
