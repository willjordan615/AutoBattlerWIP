// Original illustrated Bruiser components. Source and destination rectangles in pixels.
export const PAPERDOLL_PARTS=[
 ['cape',0,0,32,34,24,41,43,46],['far',32,0,24,22,56,37,27,25],
 ['arm',64,0,20,31,12,54,21,37],['skirt',0,40,30,23,26,75,43,27],
 ['chest',32,40,31,28,29,45,40,36],['gorget',64,40,21,14,39,39,26,17],
 ['shoulder',0,80,25,21,14,38,31,26],['plume',32,80,28,23,23,9,34,28],
 ['helm',64,80,25,29,39,23,32,38],['shield',0,120,26,38,55,47,32,48]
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
export function paperdollFrame(p,time,animate=true){
 if(!animate)return 0;
 if(p.attackPhase==='windup')return 7;
 if(p.attackPhase==='recovery'){const t=p.attackElapsed||0;return t<.075?8:t<.15?9:10;}
 const step=Math.round(Math.sin(time*(p.moving?13:3)+(p.id||0)*.7))+1;
 return (p.moving?4:1)+step;
}
const OFFSETS=[[0,0,0,0],[0,-.03,0,0],[0,0,0,0],[0,.03,0,0],[-1,-.10,-.04,-.05],[0,0,0,0],[-1,.10,.04,.05],[-1,-.13,-.13,-.13],[-1,.12,.15,.14],[-1,.09,.11,.09],[0,.04,.04,.03]];
// Decorative, deliberately oversized fantasy sword. Its grip shares the arm pivot.
// Coordinates are logical sprite pixels; this has no simulation meaning.
export function swordPose(index){
 return [1.94,1.98,1.94,1.90,2.02,1.94,1.86,-1.76,-.38,.38,1.25][index]??1.94;
}
function paintSword(g,index,lift,arm){
 g.save();g.translate(27.75,58+lift);g.rotate(arm);g.translate(18-27.75,85-58);g.rotate(swordPose(index));
 const poly=(pts,fill,stroke=null,width=1)=>{g.beginPath();g.moveTo(...pts[0]);for(const v of pts.slice(1))g.lineTo(...v);g.closePath();g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.lineJoin='round';g.stroke();}};
 // Contrasting metal planes, gold trim and a broad icon silhouette.
 poly([[-7,-2],[1,-2],[1,2],[-7,2]],'#554338','#211c23',1.6);
 poly([[2,-5],[5,-5],[5,5],[2,5]],'#d9a657','#2d252a',1.5);
 poly([[5,-3.7],[20,-3.7],[27,0],[20,3.7],[5,3.7]],'#b7b9c5','#29252c',1.8);
 poly([[6,-2.5],[20,-2.5],[25,0],[6,0]],'#f0e4dc');
 poly([[6,0],[25,0],[20,2.5],[6,2.5]],'#737486');
 g.restore();
}
export function createBruiserPaperdoll({makeCanvas,source=null,onReady=()=>{}}){
 const teams=new Map();let atlas=source;
 if(!atlas&&typeof Image==='function'){
  const im=new Image();
  im.onload=()=>{if(im.naturalWidth===96&&im.naturalHeight===160){atlas=im;onReady();}};
  im.src=new URL('../assets/art/bruiser-paperdoll.webp?v=2026-11-28-sword-5014',import.meta.url).href;
 }
 function team(color){
  if(!atlas)return null;
  const key=/^#[0-9a-f]{6}$/i.test(color||'')?color.toLowerCase():'#64b3ff';
  if(teams.has(key))return teams.get(key);
  const rgb=[1,3,5].map(i=>parseInt(key.slice(i,i+2),16));
  const c=makeCanvas(96,160),g=c.getContext('2d',{willReadFrequently:true});
  if(!g)return null;
  g.drawImage(atlas,0,0);
  for(const [name,x,y,w,h] of PAPERDOLL_PARTS){
   if(!TINT.has(name))continue;
   const im=g.getImageData(x,y,w,h),d=im.data;
   for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const v=tintAccent(d[i],d[i+1],d[i+2],rgb);d[i]=v[0];d[i+1]=v[1];d[i+2]=v[2];}
   g.putImageData(im,x,y);
  }
  const entry={atlas:c,frames:new Map()};
  if(teams.size>=8)teams.delete(teams.keys().next().value);
  teams.set(key,entry);return entry;
 }
 function frame(color,index=0){
  if(!atlas)return null;
  try{
   const t=team(color);if(!t)return null;
   if(t.frames.has(index))return t.frames.get(index);
   const c=makeCanvas(96,112),g=c.getContext('2d');if(!g)return null;
   const [lift,plume,arm,shield]=OFFSETS[index]||OFFSETS[0];
   for(const [name,sx,sy,sw,sh,x,y,w,h] of PAPERDOLL_PARTS){
    const offset=name==='skirt'?0:lift;
    const angle=name==='plume'?plume:name==='arm'?arm:name==='shield'?shield:0;
    if(angle){const px=name==='plume'?x+w*.85:name==='arm'?x+w*.75:x+w*.48;const py=name==='plume'?y+h*.83:name==='arm'?y+4:y+h*.4;
     g.save();g.translate(px,py+offset);g.rotate(angle);g.drawImage(t.atlas,sx,sy,sw,sh,x-px,y-py,w,h);g.restore();
    }else g.drawImage(t.atlas,sx,sy,sw,sh,x,y+offset,w,h);
   }
   paintSword(g,index,lift,arm);
   // Redraw just the gauntlet over the grip, with the same arm transform.
   g.save();g.translate(27.75,58+lift);g.rotate(arm);g.drawImage(t.atlas,64,22,20,9,12-27.75,54+37*22/31-58,21,37*9/31);g.restore();
   t.frames.set(index,c);return c;
  }catch{return null;}
 }
 return {frame};
}
