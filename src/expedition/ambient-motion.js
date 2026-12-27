// World-anchored analytic motion. No retained particles, extra canvases,
// hidden actor inputs or simulation RNG. All budgets are per draw.
import {terrainHash} from './terrain-region.js?v=land1';
import {W,mapWidth,mapHeight} from './world.js?v=land1';
const unit=n=>n/4294967295;
const hash=(seed,id)=>terrainHash(seed,id);
const wrap=(v,n)=>((v%n)+n)%n;
const pos=id=>({x:(id%W+.5)*20,y:(Math.floor(id/W)+.5)*20});
export const ambientBudget=Object.freeze({drift:18,cloud:3,lights:8,fires:4,flags:3});
export function windShear(id,time,strength=.019){
 return Number.isFinite(time)?Math.sin(time*1.45+id*.73)*strength+Math.sin(time*.48+id*.19)*strength*.35:0;
}
function inView(p,v,pad=0){
 return p.x>=v.left-pad&&p.x<=v.left+v.width/v.z+pad&&p.y>=v.top-pad&&p.y<=v.top+v.height/v.z+pad;
}
// Generate at most one mark per fixed cell, independent of camera movement.
// The cells move with the wind; their seeds are stable in world coordinates.
export function driftMarks(seed,view,seconds,region='field',light={}){
 if(view.z<3||!Number.isFinite(seconds))return [];
 const step=view.z>=7?21:35,wind=seconds*.75;
 // Use wrapped wind offset, not an ever-growing floating-point position.
 const shift=wrap(wind,step),offset=Math.floor(wind/step);
 const start=Math.floor((view.left-shift)/step)-1,end=Math.ceil((view.left+view.width/view.z-shift)/step)+1;
 const top=Math.floor(view.top/step)-1,bottom=Math.ceil((view.top+view.height/view.z)/step)+1;
 const marks=[];
 for(let cy=top;cy<=bottom&&marks.length<ambientBudget.drift;cy++)for(let cx=start;cx<=end&&marks.length<ambientBudget.drift;cx++){
  const n=hash(seed,(cx-offset)*73856093^cy*19349663);
  if(n%4!==0)continue;
  const x=cx*step+shift+unit(hash(n,2))*step,y=cy*step+unit(hash(n,3))*step+Math.sin(seconds*.8+unit(n)*7)*2;
  if(x<0||x>mapWidth||y<0||y>mapHeight||!inView({x,y},view))continue;
  const kind=light.phase==='night'&&region!=='interior'&&n%3===0?'firefly':region==='woodland'||region==='farmland'?'leaf':'dust';
  marks.push({x,y,kind,r:.16+unit(hash(n,4))*.2,alpha:.28+.26*Math.sin(seconds*1.6+unit(n)*7)**2,angle:seconds*.7+unit(n)*7});
 }
 return marks;
}
export function cloudMarks(seed,view,seconds){
 if(view.z<3||!Number.isFinite(seconds))return [];
 const step=145,wind=seconds*.48,shift=wrap(wind,step),offset=Math.floor(wind/step);
 const marks=[];
 for(let y=Math.floor((view.top-65)/step);y<=Math.ceil((view.top+view.height/view.z+65)/step)&&marks.length<ambientBudget.cloud;y++){
  for(let x=Math.floor((view.left-shift-70)/step);x<=Math.ceil((view.left+view.width/view.z-shift+70)/step)&&marks.length<ambientBudget.cloud;x++){
   const n=hash(seed^0x125ba,(x-offset)*73856093^y*19349663);
   if(n%3!==0)continue;
   const p={x:x*step+shift+unit(hash(n,1))*step,y:y*step+unit(hash(n,2))*step,rx:30+unit(hash(n,3))*34,ry:12+unit(hash(n,4))*20};
   if(inView(p,view,65))marks.push(p);
  }
 }
 return marks;
}
export function paintGroundAir(g,view,country,time){
 const light=country.light;
 if(!light||!Number.isFinite(time)||view.z<3)return;
 const seed=country.ambient?.seed??0;
 g.save();
 if(light.cloud>.03){
  // Two nested translucent ellipses soften a moving cloud's ground shadow.
  g.fillStyle='#47566b';
  for(const p of cloudMarks(seed,view,time)){
   g.globalAlpha=.065*light.cloud;g.beginPath();g.ellipse(p.x,p.y,p.rx,p.ry,0,0,Math.PI*2);g.fill();
   g.globalAlpha=.045*light.cloud;g.beginPath();g.ellipse(p.x,p.y,p.rx*.8,p.ry*.72,0,0,Math.PI*2);g.fill();
  }
 }
 if(light.mist>.08){
  g.fillStyle='#c8d8d8';
  for(const p of cloudMarks(seed^0x56caf,view,time*.55)){
   g.globalAlpha=.10*light.mist;g.beginPath();g.ellipse(p.x,p.y,p.rx*.75,p.ry*.35,0,0,Math.PI*2);g.fill();
  }
 }
 g.restore();
}
export function prepareAmbient(world){
 const lamps=(world.rooms??[]).flatMap(r=>{
  const d=r.plan?.doors?.[0];if(!d||!Number.isFinite(r.plan.lot))return [];
  const a=pos(r.plan.lot),b=pos(d.id);
  return [{x:(a.x+b.x)/2,y:(a.y+b.y)/2,id:r.id}];
 });
 const flags=(world.sites??[]).filter(s=>s.kind==='start').map(s=>{const p=pos(s.id);return {...p,y:p.y-(world.blocked?.has(s.id-W)?13:9),id:s.id};});
 const fires=new Map((world.fixtures??[]).filter(s=>s.fixture==='campfire').map(s=>[s.id,{...pos(s.lot),id:s.id}]));
 return {seed:world.seed,lamps,flags,fires};
}
export function localAmbientAnchors(country,view){
 const a=country.ambient;
 if(!a||view.z<3)return {lamps:[],fires:[],flags:[]};
 // Fires only come from the authorized visible fixture stream.
 const fires=[];
 for(const cache of country.stashes??[]){
  const f=a.fires.get(cache.center?.id);
  if(f&&inView(f,view,8))fires.push(f);
  if(fires.length>=ambientBudget.fires)break;
 }
 return {lamps:a.lamps.filter(p=>inView(p,view,8)).slice(0,ambientBudget.lights),fires,
  flags:a.flags.filter(p=>inView(p,view,10)).slice(0,ambientBudget.flags)};
}
function ellipse(g,x,y,rx,ry){g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill();}
export function paintAmbientProps(g,view,country,time){
 const light=country.light;if(!light||view.z<3)return;
 const animated=Number.isFinite(time),t=animated?time:0;
 const {lamps,fires,flags}=localAmbientAnchors(country,view);
 g.save();
 // Small warm pools at real entrances, never a marker for a hidden actor.
 if(light.lantern>.02)for(const p of lamps){
  const power=light.lantern*(.9+.1*Math.sin(t*3+p.id));
  g.fillStyle='#ffb866';g.globalAlpha=.07*power;ellipse(g,p.x,p.y,5.8,3.5);
  g.globalAlpha=.13*power;ellipse(g,p.x,p.y,4.1,2.45);
  g.globalAlpha=.21*power;ellipse(g,p.x,p.y,2.25,1.3);
  // A tiny framed warm light, not an oversized bright floating rectangle.
  g.globalAlpha=.8*power;g.fillStyle='#4d3324';g.fillRect(p.x-.42,p.y-.9,.84,1.05);
  g.fillStyle='#ffe2aa';g.fillRect(p.x-.25,p.y-.72,.5,.69);
 }
 for(const p of fires){
  // Existing campfire prop owns the location. Tiny flames and smoke are
  // decorative regardless of whether its healing cooldown is active.
  const y=p.y+3;
  g.fillStyle='#ef9b43';g.globalAlpha=.15+.12*light.lantern;ellipse(g,p.x,y,3.8,1.8);
  g.globalAlpha=.8;g.fillStyle='#e88a39';ellipse(g,p.x,y-.85,.75,.85+.22*Math.sin(t*6+p.id));
  g.fillStyle='#ffe3a1';ellipse(g,p.x,y-.52,.35,.5);
  if(animated)for(let i=0;i<3;i++){
   const q=wrap(t*.38+i/3+p.id*.13,1);
   g.globalAlpha=.24*(1-q);g.fillStyle='#786d62';ellipse(g,p.x+q*2,y-2-q*5,.7+q,.5+q*.35);
   g.globalAlpha=.75*(1-q);g.fillStyle='#ffc66a';ellipse(g,p.x+Math.sin(i+q*4)*.8,y-1-q*3,.15,.17);
  }
 }
 // Tiny cloth streamers are tied to the known watch posts.
 if(animated)for(const p of flags){
  const bend=Math.sin(t*2+p.id)*.7;
  g.globalAlpha=.88;g.fillStyle='#a99864';g.beginPath();g.moveTo(p.x,p.y-8);g.lineTo(p.x+3.4,p.y-7.8+bend);g.lineTo(p.x+2.1,p.y-6.9+bend);g.lineTo(p.x,p.y-7.15);g.closePath();g.fill();
 }
 g.restore();
}
export function paintDrift(g,view,country,time){
 if(country.region==='interior'||!Number.isFinite(time))return;
 const marks=driftMarks(country.ambient?.seed??0,view,time,country.region,country.light);
 if(!marks.length)return;
 g.save();
 for(const p of marks){
  g.globalAlpha=p.alpha;
  g.fillStyle=p.kind==='firefly'?'#e3e9a4':p.kind==='leaf'?'#d2c77c':'#eee1ba';
  g.beginPath();g.ellipse(p.x,p.y,p.r*(p.kind==='leaf'?1.9:1),p.r,p.angle,0,Math.PI*2);g.fill();
 }
 g.restore();
}
