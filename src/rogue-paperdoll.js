import {ROGUE_V2_PARTS,paintRogueV2,rogueV2WeaponPoint} from './rogue-v2-rig.js?v=2026-12-01-rogue-attacks-5320';
// Illustrated rogue appearances; cosmetic only. Source cells are 32 × 40.
import {tintAccent,PAPERDOLL_PADDING} from './bruiser-paperdoll.js?v=2026-12-01-rogue-attacks-5320';
import {lightPaperdollPose} from './standee-art.js?v=2026-12-01-rogue-attacks-5320';
export const ROGUE_ATLASES=['rogue-duelist.webp','rogue-hooded.webp','rogue-v2.webp'];
// Match seed and fighter ID provide stable independent-looking cosmetic choices (half v2, quarter each legacy) without RNG draws.
export function rogueAppearance(id=0,seed=0){
 let n=(Number(seed)^Math.imul(Number(id)+1,0x9e3779b1))|0;
 n=Math.imul(n^(n>>>16),0x7feb352d);
 n=Math.imul(n^(n>>>15),0x846ca68b);
 return Math.min(2,(n^(n>>>16))&3);
}
// Destination bounds and pivots: head, torso, cape, rear arm, lead arm, sash, legs, shoulder.
const PARTS=[
 [25,8,47,43,48,43],[32,43,32,30,48,57],[11,39,42,25,49,44],
 [23,47,18,31,35,49],[57,46,18,32,62,49],[33,65,32,24,48,69],
 [31,71,19,27,40,74],[48,71,19,27,55,74],[22,44,22,18,34,49]
];
function pivot(g,x,y,angle,draw){
 g.save();g.translate(x,y);g.rotate(angle);g.translate(-x,-y);draw();g.restore();
}
export function rogueWeaponPoint(index=0,distance=16,rear=false,appearance=0){
 if(appearance===2)return rogueV2WeaponPoint(index,distance,rear);
 const pose=lightPaperdollPose('rogue',index),a=rear?pose.rear:pose.lead,angle=rear?2.1:.8;
 const dx=(rear?-2:6)+distance*Math.cos(angle),dy=25+distance*Math.sin(angle);
 const x=(rear?35:62)+dx*Math.cos(a)-dy*Math.sin(a)-48,y=49+dx*Math.sin(a)+dy*Math.cos(a)-78;
 return {x:x*Math.cos(pose.body)-y*Math.sin(pose.body),y:x*Math.sin(pose.body)+y*Math.cos(pose.body)+pose.lift-18};
}
// Small stylized decorative blades share the hand's transform; not separate spinning sprites.
function blade(g,x,y,angle){
 g.save();g.translate(x,y);g.rotate(angle);
 const poly=(points,fill,outline=true)=>{
  g.beginPath();g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);
  g.closePath();g.fillStyle=fill;g.fill();
  if(outline){g.strokeStyle='#29242a';g.lineWidth=1.5;g.lineJoin='round';g.stroke();}
 };
 poly([[-5,-1.5],[4,-1.5],[4,1.5],[-5,1.5]],'#554338');
 poly([[3,-3.5],[5,-3.5],[5,3.5],[3,3.5]],'#d5a65d');
 poly([[5,-3],[17,-2.5],[22,0],[17,2.5],[5,3]],'#c1c4cb');
 poly([[6,-2],[17,-1.5],[20,0],[6,0]],'#f1e9d8',false);
 g.restore();
}
export function createRoguePaperdolls({makeCanvas,sources=null,onReady=()=>{}}){
 const atlases=sources?[...sources]:[null,null,null],teams=new Map();
 if(!sources&&typeof Image==='function')ROGUE_ATLASES.forEach((name,i)=>{
  const im=new Image();
  im.onload=()=>{if(im.naturalWidth===(i===2?124:96)&&im.naturalHeight===(i===2?174:120)){atlases[i]=im;onReady();}};
  im.src=new URL('../assets/art/'+name+'?v=2026-12-01-rogue-attacks-5320',import.meta.url).href;
 });
 function team(appearance,color){
  const atlas=atlases[appearance];if(!atlas)return null;
  const hex=/^#[0-9a-f]{6}$/i.test(color||'')?color.toLowerCase():'#64b3ff';
  const key=appearance+':'+hex;
  if(teams.has(key))return teams.get(key);
  const w=appearance===2?124:96,h=appearance===2?174:120;
  const c=makeCanvas(w,h),g=c.getContext('2d',{willReadFrequently:true});if(!g)return null;
  g.drawImage(atlas,0,0);
  const image=g.getImageData(0,0,w,h),d=image.data,rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  for(let i=0;i<d.length;i+=4)if(d[i+3]){
   const v=tintAccent(d[i],d[i+1],d[i+2],rgb);
   d[i]=v[0];d[i+1]=v[1];d[i+2]=v[2];
  }
  g.putImageData(image,0,0);
  if(teams.size>=12)teams.delete(teams.keys().next().value);
  const entry={atlas:c,frames:new Map()};teams.set(key,entry);return entry;
 }
 function frame(appearance,color,index=0){
  if(!atlases[appearance])return null;
  try{
   const t=team(appearance,color);if(!t)return null;
   if(t.frames.has(index))return t.frames.get(index);
   const pad=PAPERDOLL_PADDING,c=makeCanvas(96+2*pad,112+2*pad),g=c.getContext('2d');
   if(!g)return null;
   g.translate(pad,pad);
   if(appearance===2){paintRogueV2(g,t.atlas,index);t.frames.set(index,c);return c;}
   const pose=lightPaperdollPose('rogue',index);
   const part=i=>{const [x,y,w,h]=PARTS[i];g.drawImage(t.atlas,i%3*32,Math.floor(i/3)*40,32,40,x,y,w,h);};
   const joint=(i,angle,draw=()=>part(i))=>pivot(g,PARTS[i][4],PARTS[i][5],angle,draw);
   joint(2,pose.cape);
   joint(6,pose.stride*.09);joint(7,-pose.stride*.09);
   g.save();g.translate(0,pose.lift);
   pivot(g,48,78,pose.body,()=>{
    joint(3,pose.rear,()=>{blade(g,33,74,2.1);part(3);});
    part(1);part(5);part(0);
    joint(4,pose.lead,()=>{blade(g,68,74,.8);part(4);});
    joint(8,pose.rear);
   });
   g.restore();
   t.frames.set(index,c);return c;
  }catch{return null;}
 }
 function fragments(appearance,color){
  const t=team(appearance,color);if(!t)return [];
  if(appearance===2)return ROGUE_V2_PARTS.filter(p=>['cape','waist','nearShoulder'].includes(p[0])).map(([,sx,sy,sw,sh,x,y,w,h])=>({atlas:t.atlas,src:[sx,sy,sw,sh],dest:[x,y,w,h]}));
  return [2,5,8].map(i=>({atlas:t.atlas,src:[i%3*32,Math.floor(i/3)*40,32,40],dest:PARTS[i].slice(0,4)}));
 }
 function resolveAppearance(requested){return atlases[requested]?requested:atlases[0]?0:atlases[1]?1:atlases[2]?2:0;}
 return {frame,fragments,resolveAppearance};
}
