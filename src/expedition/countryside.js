import {drawRuin} from './ruins.js?v=events1';
import {drawContainers} from "./props.js?v=loot1";
import {drawLootDrops} from './loot-visual.js?v=loot1';
import {scale} from './travel.js?v=events1';
import {X,Y,paint} from './map.js?v=events1';
import {W,H,mapWidth,mapHeight,randomStream,open} from './world.js?v=events1';

import {drawStoryProp,drawClues} from "./story-visual.js?v=events1";

export function prepareCountry(w,art,base){
 base.width=1440;base.height=1920;
 // Reuse the original 10.55 MiB background allocation on phones.
 const density=base.width/mapWidth;
 const g=base.getContext('2d');g.scale(density,density);paint(g,w,art,true);
 const rand=randomStream(w.seed^9861),patches=Array.from({length:H},()=>[]);
 for(let id=0;id<W*H;id++){
  if(!open(w,id)||w.water.has(id))continue;
  for(let k=0;k<5;k++)patches[Math.floor(id/W)].push({x:X(id)+rand()*19-9.5,y:Y(id)+rand()*19-9.5,flower:rand()<.09});
 }
 const scenery=w.props.map(p=>({x:X(p.id),y:Y(p.id)+6,sprite:p.sprite,story:p.story,size:p.size*12}));
 for(const s of [...w.sites,...w.cottages]){
  const lot=w.blocked.has(s.id-W);
  scenery.push({site:s.id,ruin:s.kind==='ruin',x:X(s.id),y:Y(s.id)-(lot?13:9),sprite:s.sprite,size:s.kind==='start'?15:28});
 }
 return {base,density,patches,scenery,fields:w.fields,roofs:[]};
}
export function renderCountry(g,view,country,art,actors,room,goal){
 g.save();g.setTransform(1,0,0,1,0,0);
 const {left,top,z}=view,width=view.width/z,height=view.height/z;
 const d=country.density;
 g.drawImage(country.base,left*d,top*d,width*d,height*d,0,0,view.width,view.height);
 const visible=(p,pad)=>p.x>left-pad&&p.x<left+width+pad&&p.y>top-pad&&p.y<top+height+pad;
 g.save();g.scale(z,z);g.translate(-left,-top);
 g.lineCap='round';
 const first=Math.max(0,Math.floor((top-2)/20)),last=Math.min(H-1,Math.floor((top+height+2)/20));
 for(let row=first;row<=last;row++)for(const p of country.patches[row]){
  if(!visible(p,2))continue;
  const {x,y}=p;
  g.strokeStyle='#18391699';g.lineWidth=.28;g.beginPath();
  g.moveTo(x-.7,y-.6);g.lineTo(x,y);g.lineTo(x+.45,y-.86);g.stroke();
  if(p.flower){g.fillStyle='#fff2ae';g.beginPath();g.arc(x,y-.85,.34,0,7);g.fill();}
 }
 if(goal!=null){
  g.strokeStyle='#fff1a7';g.lineWidth=.34;g.beginPath();g.arc(X(goal),Y(goal),5,0,7);g.stroke();
 }
 drawClues(g,country.clues??[],visible,scale);
 const layers=country.scenery.filter(p=>visible(p,36));
 country.roofs.length=0;country.detail=art;
 if(room!=null){
  const stone=country.scenery.find(p=>p.site===room).sprite>=6;
  g.drawImage(country.harvest,stone?384:0,376,384,414,X(room)-13,Y(room)-34,26,26);
 }
 for(const p of layers.sort((a,b)=>a.y-b.y)){
  const {x,y,size,sprite}=p;
  g.save();g.translate(x,y);
  const r=size*.35;
  g.fillStyle='#30201152';g.beginPath();g.ellipse(0,0,r,r*.26,0,0,7);g.fill();

  if(room!=null&&p.site===room){g.restore();continue;}
  if(p.story){drawStoryProp(g,p.story,0,0,size);g.restore();continue;}
  if(p.ruin){drawRuin(g,0,0,size);g.restore();continue;}
  if(actors.some(a=>a.y<y&&y-a.y<size&&Math.abs(a.x-x)<size*.55)){
   country.roofs.push(p);g.restore();continue;
  }
   g.drawImage(art,sprite%4*264,Math.floor(sprite/4)*235,264,235,-size/2,-size*.89,size,size*.89);
  g.restore();
 }
 if(country.drops?.length)drawLootDrops(g,country.drops,visible);
 for(const cache of country.stashes??[]){
  if(visible({x:cache.center.x/scale,y:cache.center.y/scale},5))drawContainers(g,cache,country.time,drawChest);
 }
 if(country.chest)drawContainers(g,country.chest,country.time,drawChest);
 g.restore();g.restore();
}

function drawChest(g,{center,refillAt},progress){
 const empty=refillAt!=null;
 const lift=empty?1:Math.max(0,(progress-.65)/.35);
 const box=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
 const ink='#321909',gold=empty?'#ad7744':'#fac751';
 g.save();g.translate(center.x/scale,center.y/scale);
 g.fillStyle='#28140980';g.beginPath();g.ellipse(0,.08,1.95,.48,0,0,7);g.fill();
 // Raised lid with brass bands and a dark interior after collection.
 g.save();g.translate(0,-1.05-lift*.65);
 g.scale(1,1+lift*.28);
 box(-1.65,-.94,3.3,1.03,ink);
 box(-1.49,-.79,2.98,.73,empty?'#5c3020':'#bd5f22');
 box(-1.42,-.77,2.84,.16,empty?'#86462a':'#ffa344');
 for(const x of [-1.24,.94])box(x,-.8,.3,.76,gold);
 g.restore();
 box(-1.6,-1.08-lift*.7,3.2,1.23+lift*.7,ink);
 if(lift>0)box(-1.36,-1.08-lift*.53,2.72,lift*.53,empty?'#190f0b':'#ffdc63');
 box(-1.43,-.93,2.86,.91,empty?'#67351f':'#91411c');
 for(const x of [-1.22,.92]){
  box(x,-.94,.3,.94,gold);
  box(x+.08,-.3,.14,.14,ink);
 }
 if(!empty){
  box(-.35,-1.29,.7,.72,'#ffe483');
  box(-.09,-1.09,.18,.32,ink);
 }
 if(progress>0){
  box(-2,.45,4,.55,ink);
  box(-1.9,.55,3.8*progress,.35,'#ffe179');
 }
 g.restore();
}
