import {BRUISER_V2_PARTS,paintBruiserV2,bruiserV2WeaponPoint} from './bruiser-v2-rig.js?v=2026-12-02-authored-placements-5334';
// The approved articulated Bruiser is the only illustrated model.
export const BRUISER_ATLASES=['bruiser-v2.webp'];
export const PAPERDOLL_PADDING=16;
export const bruiserWeaponPoint=bruiserV2WeaponPoint;
const TINT=new Set(['cape','plume','shield','tabard','torso']);
export function tintAccent(r,g,b,color){
 const mask=Math.max(0,Math.min(1,(b-r-7)/24,(b-g-3)/15));
 if(!mask)return [r,g,b];
 const max=Math.max(...color,1),value=Math.min(255,b*1.10);
 const sat=Math.max(0,Math.min(1,(b-Math.min(r,g))/Math.max(1,b)));
 const t=color.map(c=>value*(1-sat+sat*c/max));
 return [r,g,b].map((c,i)=>Math.round(Math.max(0,Math.min(255,c+(t[i]-c)*mask))));
}
export function paperdollFrame(p,time,animate=true,variant=0){
 if(!animate)return 0;
 const offset=(variant===1||variant===2?variant:0)*6;
 if(p.attackPhase==='windup'){const t=p.attackElapsed||0;return offset+(t<.06?11:t<.12?12:7);}
 if(p.attackPhase==='recovery'){const t=p.attackElapsed||0;return offset+(t<.075?8:t<.15?9:10);}
 const step=Math.round(Math.sin(time*(p.moving?13:3)+(p.id||0)*.7))+1;
 return (p.moving?4:1)+step;
}

export function createBruiserPaperdoll({makeCanvas,source=null,onReady=()=>{}}){
 const teams=new Map();let atlas=source;
 if(!atlas&&typeof Image==='function'){
  const im=new Image();
  im.onload=()=>{if(im.naturalWidth===128&&im.naturalHeight===224){atlas=im;onReady();}};
  im.src=new URL('../assets/art/bruiser-v2.webp?v=2026-12-02-authored-placements-5334',import.meta.url).href;
 }
 function team(color){
  if(!atlas)return null;
  const hex=/^#[0-9a-f]{6}$/i.test(color||'')?color.toLowerCase():'#64b3ff';
  if(teams.has(hex))return teams.get(hex);
  const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const c=makeCanvas(128,224),g=c.getContext('2d',{willReadFrequently:true});
  if(!g)return null;
  g.drawImage(atlas,0,0);
  for(const [name,x,y,w,h] of BRUISER_V2_PARTS){
   if(!TINT.has(name))continue;
   const im=g.getImageData(x,y,w,h),d=im.data;
   for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const v=tintAccent(d[i],d[i+1],d[i+2],rgb);d[i]=v[0];d[i+1]=v[1];d[i+2]=v[2];}
   g.putImageData(im,x,y);
  }
  const entry={atlas:c,frames:new Map()};
  if(teams.size>=4)teams.delete(teams.keys().next().value);
  teams.set(hex,entry);return entry;
 }
 function frame(color,index=0){
  try{
   const t=team(color);if(!t)return null;
   if(t.frames.has(index))return t.frames.get(index);
   const c=makeCanvas(96+2*PAPERDOLL_PADDING,112+2*PAPERDOLL_PADDING),g=c.getContext('2d');if(!g)return null;
   g.translate(PAPERDOLL_PADDING,PAPERDOLL_PADDING);paintBruiserV2(g,t.atlas,index);
   t.frames.set(index,c);return c;
  }catch{return null;}
 }
 function fragments(color){
  const t=team(color);if(!t)return [];
  return BRUISER_V2_PARTS.filter(p=>['cape','shield','nearShoulder'].includes(p[0])).map(([,sx,sy,sw,sh,x,y,w,h])=>({atlas:t.atlas,src:[sx,sy,sw,sh],dest:[x,y,w,h]}));
 }
 return {frame,fragments};
}
