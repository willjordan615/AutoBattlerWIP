// 24 original illustrated starter poses with independent fabric ownership mask.
import {frameParts} from './browser/animation-motion.js?v=2026-12-03-rogue-grip-5337';
export const MINIATURE_ATLAS='miniature-frames.webp',MINIATURE_MASK='miniature-fabric.png',MINIATURE_VERSION='2026-12-03-rogue-grip-5337';
const WIDTH=576,HEIGHT=240,SCALE=1.27,PAD=16;
const ROW=Object.freeze({bruiser:0,rogue:1,ranged:2});
const FEET=[[36,38,35,36,34,28,31,34],[39,36,38,35,39,27,31,35],[34,34,36,33,29,25,30,34]];
const WEAPON=[[[13,63],[18,60],[13,64],[13,64],[23,29],[57,45],[18,60],[14,63]],[[16,64],[54,54],[52,56],[47,55],[18,36],[64,50],[47,54],[15,64]],[[57,34],[57,35],[57,36],[57,32],[56,24],[64,35],[56,36],[57,34]]];
const clamp=x=>Math.max(0,Math.min(1,x));
// Rogue cells 0 and 7 reverse the grip. Use the planted forward-grip
// cell 2 instead, consistently for art, animation and effect sockets.
function poseIndex(type,index){
 const i=Number.isInteger(index)&&index>=0&&index<8?index:0;
 return type==='rogue'&&(i===0||i===7)?2:i;
}
export function miniaturePose(piece,time,animate=true){
 const resolve=i=>poseIndex(piece.type,i);
 if(!animate)return resolve(0);
 const t=clamp((piece.poseElapsed??piece.attackElapsed??0)/Math.max(.001,piece.attackDuration||.2));
 if(piece.attackPhase==='windup')return resolve(t<.25?0:4);
 if(piece.attackPhase==='recovery')return resolve(t<.38?5:t<.72?6:t<.94?7:0);
 if((piece.motionBlend??(piece.moving?1:0))<.25)return resolve(0);
 const gait=Number.isFinite(piece.gaitPhase)?piece.gaitPhase:time*12+(piece.id||0)*.7;
 return resolve(Math.floor(((gait/(2*Math.PI)%1+1)%1)*4));
}
export function miniatureFrame(type,index=0){
 const [a,b]=frameParts(index),i=b===a?a:b;
 if(i<4)return poseIndex(type,0);if(i<7)return poseIndex(type,i-3);
 return poseIndex(type,(type==='bruiser'?[4,5,6,7,0,4]:[0,4,4,5,6,7])[(i-7)%6]);
}
export function miniatureWeaponPoint(type,index=0){
 const row=ROW[type]??2,i=poseIndex(type,index);
 const [x,y]=WEAPON[row][i];return {x:(x-FEET[row][i])*SCALE,y:(y-76)*SCALE};
}
export function recolorFabric(data,mask,color){
 const rgb=/^#[0-9a-f]{6}$/i.test(color||'')?[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)):[100,179,255],max=Math.max(1,...rgb);
 for(let i=0;i<data.length;i+=4){const weight=mask[i]/255;if(!data[i+3]||!weight)continue;
  const peak=Math.max(data[i],data[i+1],data[i+2]),low=Math.min(data[i],data[i+1],data[i+2]),sat=(peak-low)/Math.max(1,peak);
  for(let k=0;k<3;k++)data[i+k]=Math.round(data[i+k]*(1-weight)+peak*(1-sat+sat*rgb[k]/max)*weight);
 }
}
export function createMiniatureFrames({makeCanvas,onReady=()=>{},enabled=true,source=null,maskSource=null}){
 let art=source,mask=maskSource,failed=!enabled,maskPixels=null;
 const teams=new Map(),ready=()=>!failed&&!!art&&!!mask;
 function load(name,assign){
  const image=new Image();
  image.onload=()=>{if(image.naturalWidth!==WIDTH||image.naturalHeight!==HEIGHT){failed=true;onReady();return;}assign(image);if(ready())onReady();};
  image.onerror=()=>{failed=true;onReady();};image.src=new URL('../assets/art/'+name+'?v='+MINIATURE_VERSION,import.meta.url).href;
 }
 if(enabled&&typeof Image==='function'){if(!art)load(MINIATURE_ATLAS,im=>{art=im;});if(!mask)load(MINIATURE_MASK,im=>{mask=im;});}
 else if(!art||!mask)failed=true;
 function team(color){
  if(!ready())return null;
  const key=(color||'#64b3ff').toLowerCase();if(teams.has(key))return teams.get(key);
  if(!maskPixels){const c=makeCanvas(WIDTH,HEIGHT),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(mask,0,0);maskPixels=g.getImageData(0,0,WIDTH,HEIGHT).data;}
  const c=makeCanvas(WIDTH,HEIGHT),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(art,0,0);
  const im=g.getImageData(0,0,WIDTH,HEIGHT);recolorFabric(im.data,maskPixels,key);g.putImageData(im,0,0);
  const entry={atlas:c,frames:new Map()};if(teams.size>=8)teams.delete(teams.keys().next().value);teams.set(key,entry);return entry;
 }
 function frame(type,color,index=0){
  if(!ready()||!(type in ROW))return null;
  const i=poseIndex(type,index),row=ROW[type],key=row*8+i;
  try{const t=team(color);if(!t)return null;if(t.frames.has(key))return t.frames.get(key);
   const c=makeCanvas(96+PAD*2,112+PAD*2),g=c.getContext('2d');
   g.drawImage(t.atlas,i*72,row*80,72,80,PAD+48-FEET[row][i]*SCALE,PAD+96-76*SCALE,72*SCALE,80*SCALE);t.frames.set(key,c);return c;
  }catch{return null;}
 }
 return {ready,pending:()=>!failed&&!ready(),frame};
}
