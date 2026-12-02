// First-pass shared illustrated head on the existing Rogue costume rig.
// No new or duplicated texture assets. The neck and face stay in universal rig space.
import {BASE_RIG,ASSET_CATALOG,MODULAR_ATLAS_SIZES} from './modular-bruiser-data.js?v=2026-12-02-mace-5330';
import {identityAtlases} from './identity-tint.js?v=2026-12-02-mace-5330';
import {normalizeRogueAvatar,resolveBruiserParts} from './personalization.js?v=2026-12-02-mace-5330';
const NAMES=['universal-base','illustrated-identity'];
export function rogueIdentityParts(look){
 const a=normalizeRogueAvatar(look);
 return resolveBruiserParts({...a,headwear:'none'}).filter(p=>p.joint==='head'&&ASSET_CATALOG.items[p.asset].atlas==='illustrated-identity');
}
export function paintRogueIdentity(g,images,look){
 const b=BASE_RIG.parts.head,[jx,jy]=b.pivot;
 let drawn=false;
 function head(){g.drawImage(images['universal-base'],...b.source,...b.dest);drawn=true;}
 for(const p of rogueIdentityParts(look)){
  if(!drawn&&p.layer>=65)head();
  const a=ASSET_CATALOG.items[p.asset],[w,h]=a.dest.slice(2);
  g.save();g.translate(jx+p.x,jy+p.y);g.rotate(p.rotation*Math.PI/180);g.scale(p.scaleX*(p.mirrorX?-1:1),p.scaleY*(p.mirrorY?-1:1));
  g.globalAlpha=p.opacity;g.drawImage(images[a.atlas],...a.source,-p.pinX*w,-p.pinY*h,w,h);g.restore();
 }
 if(!drawn)head();
}
export function createRogueIdentity({makeCanvas,enabled=false,sources=null,onReady=()=>{}}){
 let images=sources;const cache=new Map();
 if(enabled&&!images&&typeof Image==='function')Promise.all(NAMES.map(name=>new Promise((resolve,reject)=>{
  const im=new Image(),[w,h]=MODULAR_ATLAS_SIZES[name];
  im.onload=()=>im.naturalWidth===w&&im.naturalHeight===h?resolve([name,im]):reject(Error(name+' dimensions'));
  im.onerror=()=>reject(Error(name+' load'));
  im.src=new URL('../assets/art/'+name+'.webp?v=2026-12-02-mace-5330',import.meta.url).href;
 }))).then(list=>{images=Object.fromEntries(list);onReady();}).catch(error=>{console.warn('Rogue identity fallback:',error.message);onReady();});
 function frame(input){
  if(!enabled||!images)return null;
  try{const look=normalizeRogueAvatar(input),{model,armor,cape,...identity}=look,key=JSON.stringify(identity);
   if(cache.has(key))return cache.get(key);
   const c=makeCanvas(96,52),g=c.getContext('2d');if(!g)return null;
   paintRogueIdentity(g,identityAtlases(images,look,makeCanvas),look);
   if(cache.size>=12)cache.delete(cache.keys().next().value);cache.set(key,c);return c;
  }catch{return null;}
 }
 return {frame};
}
