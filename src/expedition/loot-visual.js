import {scale} from './travel.js?v=navmesh1';
import {lootCursor} from './loot-events.js?v=rooms1';

// Atlas order matches scripts/art/extraction-loot.py. One image, no per-item cache.
const names=['Copper clasp','Bone comb','Tin cup','Brass key','Worn brooch','Quartz chip','Silver pin','Clay idol','Amber bead',
 'Sunstone seal','Ivory rook','Amber scarab','Silver astrolabe','Gilded locket','Glass rose','Moon dial','Jade fox','Royal signet',
 'Health potion','Iron gauntlets','Wayfarer boots','Sunfire crown','Ember crown'];
const cells=new Map(names.map((name,i)=>[name,i]));
// New value/weight variants reuse recognizable existing relic silhouettes.
cells.set('Ruby',cells.get('Amber bead'));cells.set('Iron idol',cells.get('Clay idol'));
// A small thematic salvage vocabulary uses the existing bounded loot atlas.
for(const [name,shape] of Object.entries({
 'Travel journal':'Bone comb','Merchant token':'Copper clasp','Fabric scrap':'Worn brooch',
 'Bent arrowheads':'Brass key','Iron buckle':'Copper clasp','Shield fitting':'Clay idol',
 'Grain sack':'Tin cup','Farm tool':'Brass key','Burial token':'Amber bead',
 'Fishing tackle':'Bone comb','Coiled rope':'Bone comb','Scrap iron':'Quartz chip',
 'Broken clasp':'Copper clasp','Pottery shard':'Clay idol','Funerary medallion':'Gilded locket',
 'Caravan manifest':'Bone comb','Mint token':'Amber bead','Scale weights':'Clay idol','Hunting bow':'Bone comb'
}))cells.set(name,cells.get(shape));
export const lootCell=name=>cells.get(name)??null;
let atlas;
function prepareAtlas(){
 if(!atlas&&typeof Image!=='undefined'){
  atlas=new Image();atlas.src=new URL('../../assets/art/extraction-loot.webp?v=loot1',import.meta.url).href;
 }
}
function sprite(g,item,x,y,size){
 prepareAtlas();
 const i=cells.get(item.name)??0;
 if(atlas?.complete&&atlas.naturalWidth){
  g.drawImage(atlas,i%6*48,Math.floor(i/6)*48,48,48,x-size/2,y-size/2,size,size);
 }else{
  g.fillStyle=rarity(item);g.strokeStyle='#36212a';g.lineWidth=size*.09;
  g.beginPath();g.moveTo(x,y-size*.42);g.lineTo(x+size*.42,y);g.lineTo(x,y+size*.42);g.lineTo(x-size*.42,y);g.closePath();g.fill();g.stroke();
 }
}
const rarity=item=>item.kind==='treasure'?'#ffcf60':item.value>=50?'#d9aaff':item.kind==='potion'?'#8ce8a6':'#f0cd91';
const clamp=n=>Math.min(1,Math.max(0,n));
function shadow(g,x,y,size,item){
 g.fillStyle='#261b2570';g.beginPath();g.ellipse(x,y,size*.43,size*.16,0,0,7);g.fill();
 if(item.kind==='treasure'||item.value>=50){
  g.globalAlpha*=.35;g.fillStyle=rarity(item);
  g.beginPath();g.ellipse(x,y,size*.57,size*.28,0,0,7);g.fill();g.globalAlpha/=.35;
 }
}
export function drawLootDrops(g,drops,visible){
 for(const d of drops){
  const x=d.x/scale,y=d.y/scale;
  if(!visible({x,y},5))continue;
  const items=d.items?.length?d.items:[{kind:'relic',value:d.value}];
  for(let i=items.length-1;i>=0;i--){
   const item=items[i],dx=x+(i%2?1:-1)*i*.55,dy=y+Math.floor(i/2)*.65;
   shadow(g,dx,dy+.6,2.8,item);sprite(g,item,dx,dy-.4,2.8);
  }
 }
}
export function createLootVisual(){
 prepareAtlas();
 const cursor=lootCursor();
 let effects=[];
 return {
  receive(run,frame,baseline,now){
   if(baseline)effects=[];
   const fresh=cursor(run,frame,baseline);
   effects.push(...fresh.map(e=>({...e,born:now})));
   effects=effects.slice(-12);return fresh;
  },
  clear(){effects=[];},
  draw(g,now,z,actors,visible,reducedMotion){
   effects=effects.filter(e=>now-e.born<1800);
   for(const e of effects){
    const t=(now-e.born)/1000,x=e.x/scale,y=e.y/scale;
    if(!visible({x,y},12))continue;
    const target=actors.find(a=>a.id===e.looterId);
    const tx=target?.x??e.tx/scale,ty=target?.y??e.ty/scale;
    const items=e.items.slice(0,8);
    g.save();
    if(t<1.25||reducedMotion){
     for(let i=0;i<items.length;i++){
      const angle=i*2.399963+e.id*.67,dist=2.1+i%3*.78;
      const out=reducedMotion?1:clamp(t/.38),pickup=reducedMotion?0:clamp((t-.74)/.46);
      const dx=x+Math.cos(angle)*dist*out,dy=y+Math.sin(angle)*dist*out;
      const px=dx+(tx-dx)*pickup,py=dy+(ty-dy)*pickup;
      const bounce=reducedMotion?0:Math.abs(Math.sin(out*Math.PI*1.65))*Math.max(0,1-out)*5;
      const item=items[i];g.globalAlpha=reducedMotion?1:1-pickup*.82;
      shadow(g,px,py,2.85,item);sprite(g,item,px,py-bounce-.75,2.85*(1-pickup*.46));
     }
    }
    const value=e.items.reduce((sum,item)=>sum+item.value,0);
    const gear=e.items.filter(i=>i.kind==='damage'||i.kind==='speed'||i.kind==='potion').map(i=>i.kind==='damage'?'+2 damage':i.kind==='speed'?'+18 speed':'Potion');
    const font=Math.max(2,15/z);
    g.globalAlpha=clamp((1.8-t)/.32);g.font='bold '+font+'px system-ui';g.textAlign='center';g.textBaseline='bottom';
    g.lineWidth=font*.22;g.strokeStyle='#301f21';g.fillStyle=e.items.some(i=>i.kind==='treasure')?'#ffdc75':e.items.some(i=>i.value>=50)?'#e3c8ff':'#ffe5a2';
    const text='+'+value+' Crowns',labelY=y-5-(reducedMotion?0:Math.min(1,t)*2);
    g.strokeText(text,x,labelY);g.fillText(text,x,labelY);
    if(gear.length){g.fillStyle='#d9ffd0';g.strokeText(gear.join(' · '),x,labelY-font*1.1);g.fillText(gear.join(' · '),x,labelY-font*1.1);}
    g.restore();
   }
  }
 };
}
