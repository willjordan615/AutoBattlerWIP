import {BRUISER_V2_PARTS,paintBruiserV2,bruiserV2WeaponPoint} from './bruiser-v2-rig.js?v=2026-12-01-character-motion-5312';
import {blendedPose} from './browser/animation-motion.js?v=2026-12-01-character-motion-5312';
// Original illustrated Bruiser components. Source and destination rectangles in pixels.
export const PAPERDOLL_PARTS=[
 ['cape',0,0,32,34,24,41,43,46],['far',32,0,24,22,56,37,27,25],
 ['arm',64,0,20,31,12,54,21,37],['skirt',0,40,30,23,26,75,43,27],
 ['chest',32,40,31,28,29,45,40,36],['gorget',64,40,21,14,39,39,26,17],
 ['shoulder',0,80,25,21,14,38,31,26],['plume',32,80,28,23,23,9,34,28],
 ['helm',64,80,25,29,39,23,32,38],['shield',0,120,26,38,55,47,32,48]
];
export const BRUISER_ATLASES=['bruiser-paperdoll.webp','bruiser-dark.webp','bruiser-v2.webp'];
export function bruiserAppearance(id=0,seed=0){
 let n=(Number(seed)^0x51d4c33b^Math.imul(Number(id)+1,0x9e3779b1))|0;
 n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);
 return Math.min(2,(n^(n>>>16))&3);
}
// Dark armor has the same local base anchor and arm pivot as the original.
// The one-pixel ink contour is baked into each component; include its padding.
export const DARK_BRUISER_PARTS=[
 ['head',1,7,30,26,25,6,51,45],
 ['chest',33,6,30,28,29,39,42,39],
 ['cape',65,6,30,28,9,35,53,50],
 ['arm',3,41,25,38,12,54,21,37],
 ['far',38,41,20,38,57,43,22,40],
 ['skirt',65,43,30,33,24,67,48,25],
 ['rear-leg',8,81,15,38,30,76,20,23],
 ['lead-leg',39,81,18,38,49,76,20,23],
 ['shield',67,81,26,38,55,47,32,48],
 ['shoulder',1,129,30,21,14,38,31,26]
];
const TINT=new Set(['cape','skirt','plume','shield']);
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
// Cached stylized animation poses: lift, plume, arm, shield, torso tilt, blade angle.
// Arm movement drives the grip position; the blade stays fixed to the illustrated hand.
const POSES=[
 [0,0,0,0,0,1.94],[0,-.03,0,0,0,1.94],[0,0,0,0,0,1.94],[0,.03,0,0,0,1.94],
 [-1,-.16,-.07,-.08,-.035,1.94],[0,-.07,0,0,.025,1.94],[-1,.13,.07,.08,-.035,1.94],
 [0,-.18,1.88,-.13,-.10,-1.12], // held anticipation
 [-1,.20,-1.38,.14,.16,.06], // release: arm across the chest
 [0,.12,-1.62,.10,.12,.65], // follow-through
 [0,.04,-.50,.03,.04,1.45], // settle
 [0,-.06,.58,-.05,-.04,-2.10], // anticipation starts
 [0,-.12,1.28,-.10,-.08,-1.66], // rising silhouette
 // Alternate A: compact rising gesture, same six frame layout.
 [-1,-.14,.85,-.10,-.13,2.55],[-2,.18,-1.15,.18,.15,-.48],[-1,.13,-1.48,.11,.10,-.91],
 [0,.03,-.35,.02,.02,1.62],[0,-.04,.25,-.03,-.04,2.15],[-1,-.09,.54,-.07,-.08,2.38],
 // Alternate B: high silhouette and heavier visual settle.
 [-2,-.19,1.65,-.22,-.15,-1.48],[-3,.22,-.88,.24,.20,.71],[-2,.16,-1.12,.16,.16,1.12],
 [0,.07,-.30,.04,.05,1.72],[0,-.06,.47,-.08,-.06,-2.35],[-1,-.12,1.05,-.14,-.11,-1.94]
];
export function slashPose(index){
 const [lift,plume,arm,shield,body,blade]=blendedPose(POSES,index,[5]);
 return {lift,plume,arm,shield,body,blade};
}
// Compensate for shoulder rotation so the sprite's sword is never a free-spinning prop.
export function swordPose(index){const p=slashPose(index);return p.blade-p.arm;}
export const SWORD_ART_MULTIPLIER=1.20;
export const PAPERDOLL_PADDING=16;
// Cosmetic socket in the same local art space as paintSword.
export function bruiserWeaponPoint(index=0,distance=22,appearance=0){
 if(appearance===2)return bruiserV2WeaponPoint(index,distance);
 const {lift,arm,body,blade}=slashPose(index);
 const x=27.75-9.75*Math.cos(arm)-27*Math.sin(arm)+distance*SWORD_ART_MULTIPLIER*Math.cos(blade);
 const y=58+lift-9.75*Math.sin(arm)+27*Math.cos(arm)+distance*SWORD_ART_MULTIPLIER*Math.sin(blade);
 return {x:(x-48)*Math.cos(body)-(y-86)*Math.sin(body),y:(x-48)*Math.sin(body)+(y-86)*Math.cos(body)-10};
}
function paintSword(g,index,lift,arm){
 g.save();g.translate(27.75,58+lift);g.rotate(arm);g.translate(18-27.75,85-58);g.rotate(swordPose(index));g.scale(SWORD_ART_MULTIPLIER,SWORD_ART_MULTIPLIER);
 const poly=(pts,fill,stroke=null,width=1)=>{g.beginPath();g.moveTo(...pts[0]);for(const v of pts.slice(1))g.lineTo(...v);g.closePath();g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.lineJoin='round';g.stroke();}};
 // Contrasting metal planes, gold trim and a broad icon silhouette.
 poly([[-7,-2],[1,-2],[1,2],[-7,2]],'#554338','#211c23',1.6);
 poly([[2,-5],[5,-5],[5,5],[2,5]],'#d9a657','#2d252a',1.5);
 poly([[5,-3.7],[20,-3.7],[27,0],[20,3.7],[5,3.7]],'#b7b9c5','#29252c',1.8);
 poly([[6,-2.5],[20,-2.5],[25,0],[6,0]],'#f0e4dc');
 poly([[6,0],[25,0],[20,2.5],[6,2.5]],'#737486');
 g.restore();
}
export function createBruiserPaperdoll({makeCanvas,source=null,sources=null,onReady=()=>{}}){
 const teams=new Map(),atlases=sources?[...sources]:[source,null,null];
 if(!sources&&typeof Image==='function')BRUISER_ATLASES.forEach((name,i)=>{
  if(atlases[i])return;const im=new Image();
  im.onload=()=>{if(im.naturalWidth===(i===2?128:96)&&im.naturalHeight===(i===2?224:160)){atlases[i]=im;onReady();}};
  im.src=new URL('../assets/art/'+name+'?v=2026-12-01-character-motion-5312',import.meta.url).href;
 });
 function team(color,appearance){
  const atlas=atlases[appearance];if(!atlas)return null;
  const hex=/^#[0-9a-f]{6}$/i.test(color||'')?color.toLowerCase():'#64b3ff',key=appearance+':'+hex;
  if(teams.has(key))return teams.get(key);
  const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const c=makeCanvas(appearance===2?128:96,appearance===2?224:160),g=c.getContext('2d',{willReadFrequently:true});
  if(!g)return null;
  g.drawImage(atlas,0,0);
  for(const [name,x,y,w,h] of appearance===2?BRUISER_V2_PARTS:appearance===1?DARK_BRUISER_PARTS:PAPERDOLL_PARTS){
   if(!TINT.has(name)&&!(appearance===1&&name==='head')&&!(appearance===2&&['tabard','torso'].includes(name)))continue;
   const im=g.getImageData(x,y,w,h),d=im.data;
   for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const v=tintAccent(d[i],d[i+1],d[i+2],rgb);d[i]=v[0];d[i+1]=v[1];d[i+2]=v[2];}
   g.putImageData(im,x,y);
  }
  const entry={atlas:c,frames:new Map()};
  if(teams.size>=12)teams.delete(teams.keys().next().value);
  teams.set(key,entry);return entry;
 }
 function frame(color,index=0,appearance=0){
  if(!atlases[appearance])return null;
  try{
   const t=team(color,appearance);if(!t)return null;
   if(t.frames.has(index))return t.frames.get(index);
   const c=makeCanvas(96+2*PAPERDOLL_PADDING,112+2*PAPERDOLL_PADDING),g=c.getContext('2d');if(!g)return null;
   g.translate(PAPERDOLL_PADDING,PAPERDOLL_PADDING);
   if(appearance===2){paintBruiserV2(g,t.atlas,index);t.frames.set(index,c);return c;}
   const {lift,plume,arm,shield,body}=slashPose(index);
   const drawPart=(part)=>{
    let [name,sx,sy,sw,sh,x,y,w,h]=part;
    const dark=appearance===1;
    // Expand the source and destination equally so the original pixels keep their position.
    const dx=dark?w/sw:0,dy=dark?h/sh:0;
    const draw=(px,py)=>g.drawImage(t.atlas,sx-(dark?1:0),sy-(dark?1:0),sw+(dark?2:0),sh+(dark?2:0),x-px-dx,y-py-dy,w+2*dx,h+2*dy);
    const offset=name==='skirt'?0:lift;
    const angle=name==='plume'?plume:name==='arm'?arm:name==='shield'?shield:dark&&name==='head'?plume*.25:name==='cape'?plume*.85:dark&&name==='rear-leg'?body*.9:dark&&name==='lead-leg'?-body*.9:0;
    if(angle){const px=name==='plume'?x+w*.85:name==='arm'?x+w*.75:x+w*.48;const py=name==='plume'?y+h*.83:name==='arm'?y+4:name==='cape'?y+h*.12:name.endsWith('-leg')?y+h*.15:y+h*.4;
     g.save();g.translate(px,py+offset);g.rotate(angle);draw(px,py);g.restore();
    }else draw(0,-offset);
   };
   const part=name=>(appearance===1?DARK_BRUISER_PARTS:PAPERDOLL_PARTS).find(p=>p[0]===name);
   // The lower mount stays fixed while the upper figure tilts and the hand travels.
   if(appearance===1){drawPart(part('rear-leg'));drawPart(part('lead-leg'));}
   drawPart(part('skirt'));
   g.save();g.translate(48,86);g.rotate(body);g.translate(-48,-86);
   for(const name of appearance===1?['cape','far','chest','head','shield']:['cape','far','chest','gorget','plume','helm','shield'])drawPart(part(name));
   // On release the illustrated arm crosses in front of the chest and shield.
   // Sword first, hand over grip, shoulder plate over the arm connection.
   paintSword(g,index,lift,arm);
   drawPart(part('arm'));drawPart(part('shoulder'));
   g.restore();
   t.frames.set(index,c);return c;
  }catch{return null;}
 }
 function fragments(color,appearance=0){
  const t=team(color,appearance);if(!t)return [];
  return (appearance===2?BRUISER_V2_PARTS:appearance===1?DARK_BRUISER_PARTS:PAPERDOLL_PARTS).filter(p=>['cape','shield','shoulder','nearShoulder'].includes(p[0])).map(([,sx,sy,sw,sh,x,y,w,h])=>({atlas:t.atlas,src:[sx,sy,sw,sh],dest:[x,y,w,h]}));
 }
 function resolveAppearance(requested){return atlases[requested]?requested:atlases[0]?0:atlases[1]?1:atlases[2]?2:0;}
 return {frame,fragments,resolveAppearance};
}
