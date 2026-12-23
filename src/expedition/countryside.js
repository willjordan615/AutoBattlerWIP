import {drawBuilding} from './building-art.js?v=paint1';
import {drawRuin} from './ruins.js?v=rooms1';
import {treeVariant,drawScenerySprite} from './woodland-art.js?v=rooms1';
import {drawContainers} from "./props.js?v=land1";
import {drawLootDrops} from './loot-visual.js?v=land1';
import {scale} from './travel.js?v=land1';
import {X,Y} from './map.js?v=bridge-depth6';
import {prepareWaterLight,paintWaterLight} from './water-light.js?v=bridge-depth6';
import {prepareBridgeForeground} from './crossing-art.js?v=bridge-depth6';
import {paintTerrain} from './terrain-art.js?v=bridge-depth6';
import {W,mapWidth} from './world.js?v=land1';

import {createTerrainCache,terrainBaseSize} from './terrain-cache.js?v=bridge-depth6';
import {storyArtwork} from './story-art.js?v=land1';
import {drawStoryProp,drawClues} from "./story-visual.js?v=land1";

export function prepareCountry(w,art,base,landscapeArt=null){
 [base.width,base.height]=terrainBaseSize;
 // The overview is the stable fallback; local tiles supply gameplay detail.
 const density=base.width/mapWidth;
 const g=base.getContext('2d');g.scale(density,density);paintTerrain(g,w,{detail:true,fine:false,art:landscapeArt,bridgeForeground:false});
 const artwork=storyArtwork(w);
 const scenery=w.props.filter(p=>!p.settlement||p.settlement==='orchard').map(p=>({x:X(p.id),y:Y(p.id)+6,sprite:p.settlement==='orchard'?0:p.sprite,story:artwork.props.get(p.id),size:p.size*12,variant:treeVariant(w.seed,p.id,p.settlement==='orchard'?0:p.sprite)}));
 for(const s of [...w.sites,...w.cottages]){
  const lot=w.blocked.has(s.id-W);
  scenery.push({plan:s.plan,site:s.id,ruin:s.kind==='ruin',x:X(s.id),y:s.plan?Y(s.plan.lot):Y(s.id)-(lot?13:9),sprite:s.sprite,size:s.kind==='start'?15:28,variant:treeVariant(w.seed,s.id,s.sprite)});
 }
 return {base,density,bridges:prepareBridgeForeground(w,landscapeArt),waterLight:prepareWaterLight(w),scenery,fields:w.fields,roofs:[],hiddenArt:artwork.hidden,terrain:createTerrainCache(w,{paint:(ctx,world,opts)=>paintTerrain(ctx,world,{...opts,art:landscapeArt,bridgeForeground:false})})};
}
export function renderCountry(g,view,country,art,actors,room,goal,waterTime=null){
 g.save();g.setTransform(1,0,0,1,0,0);
 const {left,top,z}=view,width=view.width/z,height=view.height/z;
 const d=country.density;
 g.drawImage(country.base,left*d,top*d,width*d,height*d,0,0,view.width,view.height);
 country.terrain?.draw(g,view);
 const visible=(p,pad)=>p.x>left-pad&&p.x<left+width+pad&&p.y>top-pad&&p.y<top+height+pad;
 g.save();g.scale(z,z);g.translate(-left,-top);
 if(waterTime!=null)paintWaterLight(g,country.waterLight,view,waterTime);
 if(goal!=null){
  g.strokeStyle='#fff1a7';g.lineWidth=.34;g.beginPath();g.arc(X(goal),Y(goal),5,0,7);g.stroke();
 }
 drawClues(g,country.clues??[],visible,scale);
 if(country.tracks?.length)drawClues(g,country.tracks,visible,scale);
 const layers=country.scenery.filter(p=>visible(p,36));
 country.roofs.length=0;country.detail=art;
 for(const p of layers.sort((a,b)=>a.y-b.y)){
  const {x,y,size}=p;
  g.save();g.translate(x,y);
  if(p.plan){
   g.scale(1/scale,1/scale);
   drawBuilding(g,p.plan,p.site===room||actors.some(a=>Math.abs(a.x-x)<10&&Math.abs(a.y-y)<10),country.architecture);
   g.restore();continue;
  }
  if(p.story&&drawStoryProp(g,p.story.kind,0,0,size,p.story.art)){g.restore();continue;}
  if(p.ruin){drawRuin(g,0,0,size);g.restore();continue;}
  if(actors.some(a=>a.y<y&&y-a.y<size&&Math.abs(a.x-x)<size*.55)){
   country.roofs.push(p);g.restore();continue;
  }
  drawScenerySprite(g,country,p,0,0);
  g.restore();
 }
 if(country.drops?.length)drawLootDrops(g,country.drops,visible);
 for(const cache of country.stashes??[]){
  if(visible({x:cache.center.x/scale,y:cache.center.y/scale},5)){
   const art=country.hiddenArt?.get(cache.center.id);
   if(art!=null)drawStoryProp(g,'hidden',cache.center.x/scale,cache.center.y/scale,6,art);
   drawContainers(g,cache,country.time,drawChest);
  }
 }
 if(country.chest)drawContainers(g,country.chest,country.time,drawChest,country.architecture?.interiors);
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
