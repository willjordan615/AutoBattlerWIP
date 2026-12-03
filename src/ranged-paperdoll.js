import {rangedFrameState} from './browser/animation-motion.js?v=2026-12-02-authored-placements-5334';
// Illustrated Ranged cosmetics. No gameplay state or random draws.
import {tintAccent,PAPERDOLL_PADDING} from './bruiser-paperdoll.js?v=2026-12-02-authored-placements-5334';
import {lightPaperdollPose} from './standee-art.js?v=2026-12-02-authored-placements-5334';
export const RANGED_ATLASES=['ranged-archer.webp','ranged-mage.webp','ranged-hooded.webp','ranged-dark-mage.webp'];
export function rangedAppearance(id=0,seed=0){
 let n=(Number(seed)^0x72e319ab^Math.imul(Number(id)+1,0x9e3779b1))|0;
 n=Math.imul(n^(n>>>16),0x7feb352d);
 n=Math.imul(n^(n>>>15),0x846ca68b);
 return ((n^(n>>>16))>>>0)%RANGED_ATLASES.length;
}
// Source rectangles from the atlas packer; destination and pivot coordinates in local art space.
export const RANGED_SOURCE=[
 [[1,6,30,28],[33,1,29,38],[65,7,30,26],[3,41,26,38],[34,41,27,38],[65,44,30,32],[6,81,20,38],[37,81,22,38],[65,87,30,25]],
 [[1,7,30,25],[33,1,30,38],[65,7,30,25],[2,41,28,38],[35,41,26,38],[65,46,30,28],[5,81,22,38],[37,81,22,38],[65,87,30,25]],
 [[1,5,30,29],[33,3,30,34],[65,3,30,34],[3,41,25,38],[37,41,21,38],[66,41,28,38],[4,81,24,38],[35,81,25,38],[65,87,30,26],[4,121,24,38]],
 [[1,3,30,34],[33,5,30,30],[65,1,30,37],[6,41,19,38],[40,41,16,38],[65,41,30,38],[5,81,22,38],[36,81,24,38],[65,82,30,36]]
];
export const RANGED_DEST=[
 [[23,7,47,43],[32,43,32,32],[12,35,40,35],[24,43,20,30],[57,43,20,30],[31,65,34,24],[31,70,17,27],[49,70,17,27],[23,42,19,17]],
 [[20,4,54,44],[32,41,32,33],[10,35,43,34],[22,43,20,30],[57,43,20,30],[29,63,38,29],[31,72,17,25],[49,72,17,25],[23,42,19,17]],
 [[22,5,49,46],[32,43,32,31],[10,36,43,43],[24,43,20,30],[57,43,20,30],[30,65,36,28],[31,70,17,27],[49,70,17,27],[23,42,19,17],[19,26,19,40]],
 [[22,5,49,46],[32,42,32,31],[9,35,44,43],[24,43,20,30],[57,43,20,30],[28,62,40,31],[31,72,17,25],[49,72,17,25],[30,59,16,18]]
];
// Darken the hooded archer's pale cutout edges and add a one-pixel ink contour.
 // Work within each atlas cell so adjacent components cannot bleed into one another.
export function inkHoodedEdges(data,width=96,height=160){
 if(width!==96||height!==160||data.length!==width*height*4)return;
 const original=new Uint8ClampedArray(data),ink=[35,30,33];
 for(let cell=0;cell<10;cell++){
  const left=cell%3*32,top=Math.floor(cell/3)*40;
  for(let y=top;y<top+40;y++)for(let x=left;x<left+32;x++){
   const p=(y*width+x)*4,a=original[p+3];
   const l=x>left?original[p-4+3]:0,r=x<left+31?original[p+4+3]:0;
   const u=y>top?original[p-width*4+3]:0,d=y<top+39?original[p+width*4+3]:0;
   const max=Math.max(l,r,u,d),min=Math.min(l,r,u,d);
   if(a<128&&max>a){
    for(let k=0;k<3;k++)data[p+k]=ink[k];
    data[p+3]=Math.max(a,Math.round(max*.78));
   }else if(a>=128&&min<128){
    for(let k=0;k<3;k++)data[p+k]=Math.round(original[p+k]*.37+ink[k]*.63);
   }
  }
 }
}
const PIVOTS=[[48,43],[48,55],[49,43],[34,46],[61,46],[48,69],[40,74],[56,74],[34,46]];
function pivot(g,x,y,a,draw){g.save();g.translate(x,y);g.rotate(a);g.translate(-x,-y);draw();g.restore();}
function turn(x,y,px,py,a){
 const dx=x-px,dy=y-py;return [px+dx*Math.cos(a)-dy*Math.sin(a),py+dx*Math.sin(a)+dy*Math.cos(a)];
}
// Shared release socket in the same local coordinates as the cached illustrated pose.
export function rangedWeaponPoint(appearance,index=10){
 const pose=lightPaperdollPose('ranged',index),mage=appearance===1||appearance===3;
 const {charge}=rangedFrameState(index);
 const angle=mage?-.2-charge*.26:-.72+pose.bowY*.04-pose.lead*.025;
 const [hx,hy]=turn(72,69,...PIVOTS[4],angle);
 const staffAngle=-.12+pose.bowY*.035;
 const x=mage?hx+34*Math.sin(staffAngle):hx+2,y=mage?hy-34*Math.cos(staffAngle):hy;
 const [px,py]=turn(x,y,48,78,pose.body);
 return {x:px-48,y:py+pose.lift-96};
}
// Decorative silhouettes are drawn in the same cached pose as their illustrated hands.
function stroke(g,points,color,width){
 g.beginPath();g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);
 g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.lineJoin='round';g.stroke();
}
function bow(g,hand,other,aim){
 const [x,y]=hand,shape=[[x-9,y-31],[x+1,y-24],[x+7,y-14],[x+2,y],[x+7,y+14],[x+1,y+24],[x-9,y+31]];
 stroke(g,shape,'#28222a',5);stroke(g,shape,'#ad8050',2.8);
 stroke(g,[shape[0],aim?other:[x-9,y],shape.at(-1)],'#eee2c9',1.1);
}
function staff(g,hand,angle,color,pulse){
 const [x,y]=hand;g.save();g.translate(x,y);g.rotate(angle);
 stroke(g,[[0,-28],[0,28]],'#27242a',5);stroke(g,[[0,-28],[0,28]],'#a87b4f',2.8);
 g.beginPath();g.ellipse(0,-34,8,10,0,0,Math.PI*2);g.strokeStyle='#c9a66b';g.lineWidth=3;g.stroke();
 g.beginPath();g.moveTo(0,-42);g.lineTo(5,-34);g.lineTo(0,-26);g.lineTo(-5,-34);g.closePath();g.fillStyle=color;g.fill();g.strokeStyle='#eee7d4';g.lineWidth=1;g.stroke();
 if(pulse>0){g.beginPath();g.ellipse(0,-34,10+pulse*3,12+pulse*3,0,0,Math.PI*2);g.globalAlpha=.3+.2*pulse;g.strokeStyle=color;g.lineWidth=1.6;g.stroke();}
 g.restore();
}
function glint(g,hand,color,amount){
 if(!amount)return;const [x,y]=hand;
 g.save();g.globalAlpha=.5+.4*amount;g.beginPath();g.moveTo(x+4,y-13);g.lineTo(x+9,y-5);g.lineTo(x+4,y+1);g.lineTo(x-1,y-5);g.closePath();g.fillStyle=color;g.fill();g.restore();
}
export function createRangedPaperdolls({makeCanvas,sources=null,onReady=()=>{}}){
 const atlases=sources?[...sources]:RANGED_ATLASES.map(()=>null),teams=new Map();
 const atlasHeight=i=>i===2?160:120;
 if(!sources&&typeof Image==='function')RANGED_ATLASES.forEach((name,i)=>{
  const im=new Image();im.onload=()=>{if(im.naturalWidth===96&&im.naturalHeight===atlasHeight(i)){atlases[i]=im;onReady();}};
  im.src=new URL('../assets/art/'+name+'?v=2026-12-02-authored-placements-5334',import.meta.url).href;
 });
 function team(appearance,color){
  const atlas=atlases[appearance];if(!atlas)return null;
  const hex=/^#[0-9a-f]{6}$/i.test(color||'')?color.toLowerCase():'#64b3ff',key=appearance+':'+hex;
  if(teams.has(key))return teams.get(key);
  const height=atlasHeight(appearance),c=makeCanvas(96,height),g=c.getContext('2d',{willReadFrequently:true});if(!g)return null;
  g.drawImage(atlas,0,0);
  const image=g.getImageData(0,0,96,height),d=image.data,rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  for(let i=0;i<d.length;i+=4)if(d[i+3]){const v=tintAccent(d[i],d[i+1],d[i+2],rgb);d[i]=v[0];d[i+1]=v[1];d[i+2]=v[2];}
  if(appearance===2)inkHoodedEdges(d,96,height);
  g.putImageData(image,0,0);
  if(teams.size>=16)teams.delete(teams.keys().next().value);
  const entry={atlas:c,frames:new Map(),color:hex};teams.set(key,entry);return entry;
 }
 function frame(appearance,color,index=0){
  if(!atlases[appearance])return null;
  try{
   const t=team(appearance,color);if(!t)return null;
   if(t.frames.has(index))return t.frames.get(index);
   const pad=PAPERDOLL_PADDING,c=makeCanvas(96+2*pad,112+2*pad),g=c.getContext('2d');if(!g)return null;
   g.translate(pad,pad);
   const pose=lightPaperdollPose('ranged',index),mage=appearance===1||appearance===3;
   const {charge,aim}=rangedFrameState(index);
   const part=i=>{
    const src=RANGED_SOURCE[appearance][i],dest=RANGED_DEST[appearance][i];
    if(appearance!==2&&appearance!==3){g.drawImage(t.atlas,...src,...dest);return;}
    // Include the one-pixel contour without shifting or enlarging the original art.
    const [sx,sy,sw,sh]=src,[x,y,w,h]=dest,dx=w/sw,dy=h/sh;
    g.drawImage(t.atlas,sx-1,sy-1,sw+2,sh+2,x-dx,y-dy,w+2*dx,h+2*dy);
   };
   const joint=(i,a,fn=()=>part(i))=>pivot(g,...PIVOTS[i],a,fn);
   const rearAngle=mage?-.1-charge*.9:-.42+pose.rear*.047;
   const leadAngle=mage?-.2-charge*.26:-.72+pose.bowY*.04-pose.lead*.025;
   const rearHand=turn(mage?38:40,69,...PIVOTS[3],rearAngle);
   const leadHand=turn(72,69,...PIVOTS[4],leadAngle);
   if(appearance===2)part(9);
   joint(2,pose.cape);joint(6,pose.stride*.09);joint(7,-pose.stride*.09);
   g.save();g.translate(0,pose.lift);
   pivot(g,48,78,pose.body,()=>{
    part(1);part(5);part(0);
    if(mage){staff(g,leadHand,-.12+pose.bowY*.035,t.color,charge);joint(3,rearAngle,()=>{if(appearance===3)part(8);part(3);});glint(g,rearHand,t.color,charge);}
    else{bow(g,leadHand,rearHand,aim);joint(3,rearAngle);}
    joint(4,leadAngle);if(appearance!==3)joint(8,rearAngle*.3);
   });
   g.restore();t.frames.set(index,c);return c;
  }catch{return null;}
 }
 function fragments(appearance,color){
  const t=team(appearance,color);if(!t)return [];
  return [2,5,8].map(i=>({atlas:t.atlas,src:RANGED_SOURCE[appearance][i],dest:RANGED_DEST[appearance][i]}));
 }
 return {frame,fragments};
}
