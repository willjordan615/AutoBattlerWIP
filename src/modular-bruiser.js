// Presentation only; all placements are independent illustrated tiles.
import {BASE_RIG,ASSET_CATALOG,MODULAR_ATLAS_SIZES} from './modular-bruiser-data.js?v=2026-12-02-authored-placements-5334';
import {BRUISER_PLACEMENTS} from './modular-bruiser-placements.js?v=2026-12-02-authored-placements-5334';
import {bruiserV2Transforms} from './bruiser-v2-rig.js?v=2026-12-02-authored-placements-5334';
import {tintAccent} from './bruiser-paperdoll.js?v=2026-12-02-authored-placements-5334';
import {identityAtlases} from './identity-tint.js?v=2026-12-02-authored-placements-5334';
import {resolveBruiserParts,bruiserLookKey,identityColorKey} from './personalization.js?v=2026-12-02-authored-placements-5334';
export const MODULAR_ATLASES=Object.keys(MODULAR_ATLAS_SIZES).map(n=>n+'.webp');
export const MODULAR_PADDING=24;
const parents={pelvis:null,torso:'pelvis',head:'torso',nearUpper:'torso',nearFore:'nearUpper',nearHand:'nearFore',farUpper:'torso',farFore:'farUpper',farHand:'farFore',nearThigh:'pelvis',nearShin:'nearThigh',nearFoot:'nearShin',farThigh:'pelvis',farShin:'farThigh',farFoot:'farShin'};
const point=(t,x,y)=>({x:t.x+x*Math.cos(t.a)-y*Math.sin(t.a),y:t.y+x*Math.sin(t.a)+y*Math.cos(t.a)});
function joint(p,x,y,a){const q=point(p,x,y),v=p.a+a;return{x:q.x-x*Math.cos(v)+y*Math.sin(v),y:q.y-x*Math.sin(v)-y*Math.cos(v),a:v};}
const parts=BRUISER_PLACEMENTS.parts.filter(p=>p.visible).sort((a,b)=>a.layer-b.layer),lookup=ASSET_CATALOG.items;
export function modularBruiserTransforms(index=0){
 const old=bruiserV2Transforms(index),out={};
 const angles={torso:old.torso.a,head:old.head.a-old.torso.a,nearUpper:(old.nearUpper.a-old.torso.a)*.78,nearFore:(old.nearFore.a-old.nearUpper.a)*.85,farUpper:old.farUpper.a-old.torso.a,farFore:old.farFore.a-old.farUpper.a,nearThigh:old.nearThigh.a,nearShin:old.nearShin.a-old.nearThigh.a,nearFoot:old.nearBoot.a-old.nearShin.a,farThigh:old.farThigh.a,farShin:old.farShin.a-old.farThigh.a,farFoot:old.farBoot.a-old.farShin.a};
 function visit(k){if(out[k])return out[k];const p=parents[k]?visit(parents[k]):{x:0,y:0,a:0};return out[k]=joint(p,...BASE_RIG.parts[k].pivot,angles[k]||0);}
 Object.keys(parents).forEach(visit);return out;
}
function localPartPoint(p,x,y,t){
 const [jx,jy]=BASE_RIG.parts[p.joint].pivot,[w,h]=lookup[p.asset].dest.slice(2),a=p.rotation*Math.PI/180;
 const dx=(x-p.pinX*w)*p.scaleX*(p.mirrorX?-1:1),dy=(y-p.pinY*h)*p.scaleY*(p.mirrorY?-1:1);
 return point(t[p.joint],jx+p.x+dx*Math.cos(a)-dy*Math.sin(a),jy+p.y+dx*Math.sin(a)+dy*Math.cos(a));
}
export function modularBruiserWeaponPoint(index=0,distance=22,look=null){
 const sword=(look?resolveBruiserParts(look):parts).find(p=>p.id==='sword'||p.id==='mace'),t=modularBruiserTransforms(index),d=Math.max(0,Math.min(1,distance/22)),p=localPartPoint(sword,sword.asset==='mace'?12:16-14*d,7+21*d,t);
 return{x:p.x-48,y:p.y-96};
}
export function modularBounds(index=0,look=null){
 const t=modularBruiserTransforms(index),coords=[];
 for(const p of (look?resolveBruiserParts(look):parts)){const [w,h]=lookup[p.asset].dest.slice(2);for(const x of [0,w])for(const y of [0,h])coords.push(localPartPoint(p,x,y,t));}
 return{left:Math.min(...coords.map(p=>p.x)),right:Math.max(...coords.map(p=>p.x)),top:Math.min(...coords.map(p=>p.y)),bottom:Math.max(...coords.map(p=>p.y))};
}
export function paintModularBruiser(ctx,atlases,index=0,look=null){
 const t=modularBruiserTransforms(index);let headDrawn=false;
 function head(){const b=BASE_RIG.parts.head,q=t.head;ctx.save();ctx.translate(q.x,q.y);ctx.rotate(q.a);ctx.drawImage(atlases['universal-base'],...b.source,...b.dest);ctx.restore();headDrawn=true;}
 for(const p of (look?resolveBruiserParts(look):parts)){
  if(!headDrawn&&p.layer>=65)head();
  const asset=lookup[p.asset],q=t[p.joint],[jx,jy]=BASE_RIG.parts[p.joint].pivot,[w,h]=asset.dest.slice(2);
  ctx.save();ctx.translate(q.x,q.y);ctx.rotate(q.a);ctx.translate(jx+p.x,jy+p.y);ctx.rotate(p.rotation*Math.PI/180);
  ctx.scale(p.scaleX*(p.mirrorX?-1:1),p.scaleY*(p.mirrorY?-1:1));ctx.translate(-p.pinX*w,-p.pinY*h);ctx.globalAlpha=p.opacity;
  ctx.drawImage(atlases[asset.atlas],...asset.source,0,0,w,h);ctx.restore();
 }
 if(!headDrawn)head();
}
export function createModularBruiser({makeCanvas,onReady=()=>{},enabled=false,sources=null}){
 let atlases=sources,pending=enabled&&!sources,failed=false;const teams=new Map();
 if(pending&&typeof Image==='function'){
  Promise.all(Object.entries(MODULAR_ATLAS_SIZES).map(([name,[w,h]])=>new Promise((resolve,reject)=>{
   const im=new Image();im.onload=()=>im.naturalWidth===w&&im.naturalHeight===h?resolve([name,im]):reject(Error(name+' dimensions'));im.onerror=()=>reject(Error(name+' load'));
   im.src=new URL('../assets/art/'+name+'.webp?v=2026-12-02-authored-placements-5334',import.meta.url).href;
  }))).then(images=>{atlases=Object.fromEntries(images);pending=false;onReady();}).catch(error=>{pending=false;failed=true;console.warn('Modular Bruiser fallback:',error.message);onReady();});
 }else if(pending){pending=false;failed=true;}
 function team(color){
  if(!enabled||!atlases||failed)return null;const hex=/^#[0-9a-f]{6}$/i.test(color||'')?color.toLowerCase():'#64b3ff';if(teams.has(hex))return teams.get(hex);
  const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)),images={...atlases};
  for(const name of ['bruiser-armor','bruiser-equipment']){
   const [w,h]=MODULAR_ATLAS_SIZES[name],c=makeCanvas(w,h),g=c.getContext('2d',{willReadFrequently:true});if(!g)return null;g.drawImage(atlases[name],0,0);
   for(const asset of Object.values(lookup))if(asset.atlas===name){const [x,y,a,b]=asset.source,im=g.getImageData(x,y,a,b),d=im.data;for(let i=0;i<d.length;i+=4)if(d[i+3]){const v=tintAccent(d[i],d[i+1],d[i+2],rgb);d[i]=v[0];d[i+1]=v[1];d[i+2]=v[2];}g.putImageData(im,x,y);}
   images[name]=c;
  }
  const result={images,frames:new Map(),identities:new Map()};if(teams.size>=4)teams.delete(teams.keys().next().value);teams.set(hex,result);return result;
 }
 function frame(color,index=0,look=null){try{const t=team(color);if(!t)return null;const key=look?bruiserLookKey(look)+':'+index:index;if(t.frames.has(key))return t.frames.get(key);
  const c=makeCanvas(96+2*MODULAR_PADDING,112+2*MODULAR_PADDING),g=c.getContext('2d');if(!g)return null;g.translate(MODULAR_PADDING,MODULAR_PADDING);
  let images=t.images;
  if(look){const id=identityColorKey(look);if(!t.identities.has(id)){if(t.identities.size>=6)t.identities.delete(t.identities.keys().next().value);t.identities.set(id,identityAtlases(t.images,look,makeCanvas));}images=t.identities.get(id);}
  paintModularBruiser(g,images,index,look);
  if(t.frames.size>=50)t.frames.delete(t.frames.keys().next().value);t.frames.set(key,c);return c;
 }catch(error){if(!failed)console.warn('Modular Bruiser drawing fallback:',error.message);failed=true;return null;}}
 function fragments(color,look=null){try{const t=team(color);if(!t)return [];const selected=look?resolveBruiserParts(look):parts;return selected.filter(p=>['cape','shield','nearShoulder'].includes(p.id)).map(p=>{const a=lookup[p.asset],[w,h]=a.dest.slice(2),q=localPartPoint(p,0,0,modularBruiserTransforms(0));return{atlas:t.images[a.atlas],src:a.source,dest:[q.x,q.y,w*p.scaleX,h*p.scaleY]};});}catch{return [];}}
 return {frame,fragments,get pending(){return pending;},get ready(){return enabled&&!!atlases&&!failed;}};
}
