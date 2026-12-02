// Shared-rig cosmetic Rogue renderer. No changes to simulation or RNG.
import {BASE_RIG,MODULAR_ATLAS_SIZES} from './modular-bruiser-data.js?v=2026-12-02-rogue-default-5332';
import {ROGUE_MODULAR_CATALOG,ROGUE_MODULAR_NAMES,ROGUE_MODULAR_SIZES,resolveRogueParts} from './modular-rogue-data.js?v=2026-12-02-rogue-default-5332';
import {lightPaperdollPose} from './standee-art.js?v=2026-12-02-rogue-default-5332';
import {tintAccent} from './bruiser-paperdoll.js?v=2026-12-02-rogue-default-5332';
import {identityAtlases} from './identity-tint.js?v=2026-12-02-rogue-default-5332';
export const ROGUE_MODULAR_PADDING=24;
const sizes={'universal-base':MODULAR_ATLAS_SIZES['universal-base'],'illustrated-identity':MODULAR_ATLAS_SIZES['illustrated-identity'],...ROGUE_MODULAR_SIZES};
const lookup=ROGUE_MODULAR_CATALOG.items;
const parents={pelvis:null,torso:'pelvis',head:'torso',nearUpper:'torso',nearFore:'nearUpper',nearHand:'nearFore',farUpper:'torso',farFore:'farUpper',farHand:'farFore',nearThigh:'pelvis',nearShin:'nearThigh',nearFoot:'nearShin',farThigh:'pelvis',farShin:'farThigh',farFoot:'farShin'};
const point=(t,x,y)=>({x:t.x+x*Math.cos(t.a)-y*Math.sin(t.a),y:t.y+x*Math.sin(t.a)+y*Math.cos(t.a)});
function joint(p,x,y,a){const q=point(p,x,y),v=p.a+a;return{x:q.x-x*Math.cos(v)+y*Math.sin(v),y:q.y-x*Math.sin(v)-y*Math.cos(v),a:v};}
export function modularRogueTransforms(index=0,override=null){
 const p=lightPaperdollPose('rogue',index),s=p.stride;
 const angles={torso:p.body,head:-p.body*.5,nearUpper:p.rear*.78,nearFore:p.rear*.22,farUpper:p.lead*.78,farFore:p.lead*.22,nearThigh:s*.14,farThigh:-s*.14,nearShin:Math.max(0,s)*.12,farShin:Math.max(0,-s)*.12,nearFoot:-Math.max(0,s)*.08,farFoot:-Math.max(0,-s)*.08,...override},out={};
 function visit(k){if(out[k])return out[k];const q=parents[k]?visit(parents[k]):{x:0,y:0,a:0};return out[k]=joint(q,...BASE_RIG.parts[k].pivot,angles[k]||0);}
 Object.keys(parents).forEach(visit);return out;
}
export function rogueAttachmentPoint(p,x,y,t){
 const [jx,jy]=BASE_RIG.parts[p.joint].pivot,[w,h]=lookup[p.asset].dest.slice(2),a=p.rotation*Math.PI/180;
 const dx=(x-p.pinX*w)*p.scaleX*(p.mirrorX?-1:1),dy=(y-p.pinY*h)*p.scaleY*(p.mirrorY?-1:1);
 return point(t[p.joint],jx+p.x+dx*Math.cos(a)-dy*Math.sin(a),jy+p.y+dx*Math.sin(a)+dy*Math.cos(a));
}
export function modularRogueWeaponPoint(appearance,index=0,rear=false,look=null){
 const p=resolveRogueParts(appearance,look).find(p=>p.id.endsWith(rear?'nearDagger':'farDagger'));
 if(!p){const q=point(modularRogueTransforms(index)[rear?'nearHand':'farHand'],...(BASE_RIG.parts[rear?'nearHand':'farHand'].pivot));return{x:q.x-48,y:q.y-96};}
 const q=rogueAttachmentPoint(p,22,5.5,modularRogueTransforms(index));return{x:q.x-48,y:q.y-96};
}
export function paintModularRogue(g,atlases,appearance,index=0,look=null,options={}){
 const t=modularRogueTransforms(index,options.angles),parts=resolveRogueParts(appearance,look,options);let headDrawn=false;
 function head(){const a=BASE_RIG.parts.head,q=t.head;g.save();g.translate(q.x,q.y);g.rotate(q.a);g.drawImage(atlases['universal-base'],...a.source,...a.dest);g.restore();headDrawn=true;}
 for(const p of parts){
  if(!headDrawn&&p.layer>=65)head();
  const a=lookup[p.asset],q=t[p.joint],[jx,jy]=BASE_RIG.parts[p.joint].pivot,[w,h]=a.dest.slice(2);
  g.save();g.translate(q.x,q.y);g.rotate(q.a);g.translate(jx+p.x,jy+p.y);g.rotate(p.rotation*Math.PI/180);
  g.scale(p.scaleX*(p.mirrorX?-1:1),p.scaleY*(p.mirrorY?-1:1));g.translate(-p.pinX*w,-p.pinY*h);g.globalAlpha=p.opacity;g.drawImage(atlases[a.atlas],...a.source,0,0,w,h);g.restore();
 }
 if(!headDrawn)head();
}
export function createModularRogues({makeCanvas,onReady=()=>{},enabled=false,sources=null}){
 let images=sources,failed=false,pending=enabled&&!sources;const cache=new Map();
 if(pending&&typeof Image==='function')Promise.all(Object.entries(sizes).map(([n,[w,h]])=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>im.naturalWidth===w&&im.naturalHeight===h?resolve([n,im]):reject(Error(n+' dimensions'));im.onerror=()=>reject(Error(n+' load'));im.src=new URL('../assets/art/'+n+'.webp?v=2026-12-02-rogue-default-5332',import.meta.url).href;}))).then(xs=>{images=Object.fromEntries(xs);pending=false;onReady();}).catch(e=>{pending=false;failed=true;console.warn('Modular Rogue fallback:',e.message);onReady();});
 else if(pending){pending=false;failed=true;}
 function team(appearance,color,look){
  if(!enabled||!images||failed)return null;
  const hex=/^#[0-9a-f]{6}$/i.test(color||'')?color.toLowerCase():'#64b3ff',key=JSON.stringify([appearance,hex,look]);if(cache.has(key))return cache.get(key);
  const name=ROGUE_MODULAR_NAMES[appearance===1?1:0],atlas=images[name];if(!atlas)return null;const [w,h]=sizes[name],c=makeCanvas(w,h),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(atlas,0,0);
  const im=g.getImageData(0,0,w,h),d=im.data,rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  for(let i=0;i<d.length;i+=4)if(d[i+3]){const v=tintAccent(d[i],d[i+1],d[i+2],rgb);d[i]=v[0];d[i+1]=v[1];d[i+2]=v[2];}g.putImageData(im,0,0);
  const result={images:look?identityAtlases({...images,[name]:c},look,makeCanvas):{...images,[name]:c},frames:new Map()};
  if(cache.size>=8)cache.delete(cache.keys().next().value);cache.set(key,result);return result;
 }
 function frame(appearance,color,index=0,look=null,portrait=false){try{const t=team(appearance,color,look);if(!t)return null;const key=index+':'+portrait;if(t.frames.has(key))return t.frames.get(key);
  const p=ROGUE_MODULAR_PADDING,c=makeCanvas(96+2*p,112+2*p),g=c.getContext('2d');g.translate(p,p);paintModularRogue(g,t.images,appearance,index,look,{portrait});if(t.frames.size>=50)t.frames.delete(t.frames.keys().next().value);t.frames.set(key,c);return c;
 }catch(e){if(!failed)console.warn('Modular Rogue draw fallback:',e.message);failed=true;return null;}}
 function fragments(appearance,color,look=null){try{const t=team(appearance,color,look);if(!t)return [];return resolveRogueParts(appearance,look).filter(p=>/-(cape|waist|shoulder)$/.test(p.id)).map(p=>{const a=lookup[p.asset];return{atlas:t.images[a.atlas],src:a.source,dest:a.dest};});}catch{return [];}}
 return{frame,fragments,get ready(){return enabled&&!!images&&!failed;},get pending(){return pending;}};
}
