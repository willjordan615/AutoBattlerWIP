// Shared illustrated modular rig, part drawing and bounded raster caches.
import {BASE_RIG,MODULAR_ATLAS_SIZES} from './modular-bruiser-data.js?v=2026-12-02-authored-placements-5334';
import {tintAccent} from './bruiser-paperdoll.js?v=2026-12-02-authored-placements-5334';
import {identityAtlases} from './identity-tint.js?v=2026-12-02-authored-placements-5334';
export const MODULAR_CHARACTER_PADDING=24;
const parents={pelvis:null,torso:'pelvis',head:'torso',nearUpper:'torso',nearFore:'nearUpper',nearHand:'nearFore',farUpper:'torso',farFore:'farUpper',farHand:'farFore',nearThigh:'pelvis',nearShin:'nearThigh',nearFoot:'nearShin',farThigh:'pelvis',farShin:'farThigh',farFoot:'farShin'};
export const rigPoint=(t,x,y)=>({x:t.x+x*Math.cos(t.a)-y*Math.sin(t.a),y:t.y+x*Math.sin(t.a)+y*Math.cos(t.a)});
export function rigTransforms(angles={},root={x:0,y:0,a:0}){
 const out={};function visit(k){if(out[k])return out[k];const p=parents[k]?visit(parents[k]):root,[x,y]=BASE_RIG.parts[k].pivot,q=rigPoint(p,x,y),a=p.a+(angles[k]||0);return out[k]={x:q.x-x*Math.cos(a)+y*Math.sin(a),y:q.y-x*Math.sin(a)-y*Math.cos(a),a};}
 Object.keys(parents).forEach(visit);return out;
}
export function attachmentPoint(catalog,p,x,y,t){
 const [jx,jy]=BASE_RIG.parts[p.joint].pivot,[w,h]=catalog[p.asset].dest.slice(2),a=p.rotation*Math.PI/180;
 const dx=(x-p.pinX*w)*p.scaleX*(p.mirrorX?-1:1),dy=(y-p.pinY*h)*p.scaleY*(p.mirrorY?-1:1);
 return rigPoint(t[p.joint],jx+p.x+dx*Math.cos(a)-dy*Math.sin(a),jy+p.y+dx*Math.sin(a)+dy*Math.cos(a));
}
export function paintModularCharacter(g,atlases,catalog,parts,t){
 let headDrawn=false;
 function head(){const a=BASE_RIG.parts.head,q=t.head;g.save();g.translate(q.x,q.y);g.rotate(q.a);g.drawImage(atlases['universal-base'],...a.source,...a.dest);g.restore();headDrawn=true;}
 for(const p of parts){if(!headDrawn&&p.layer>=65)head();const a=catalog[p.asset],q=t[p.joint],[jx,jy]=BASE_RIG.parts[p.joint].pivot,[w,h]=a.dest.slice(2);
  g.save();g.translate(q.x,q.y);g.rotate(q.a);g.translate(jx+p.x,jy+p.y);g.rotate(p.rotation*Math.PI/180);g.scale(p.scaleX*(p.mirrorX?-1:1),p.scaleY*(p.mirrorY?-1:1));g.translate(-p.pinX*w,-p.pinY*h);g.globalAlpha=p.opacity;g.drawImage(atlases[a.atlas],...a.source,0,0,w,h);g.restore();
 }if(!headDrawn)head();
}
export function createModularCharacters({makeCanvas,onReady=()=>{},enabled=false,sources=null,names,atlasSizes,catalog,resolve,paint,lookFor=(_appearance,look)=>look,cacheLimit=8}){
 const sizes={'universal-base':MODULAR_ATLAS_SIZES['universal-base'],'illustrated-identity':MODULAR_ATLAS_SIZES['illustrated-identity'],...atlasSizes};
 let images=sources,failed=false,pending=enabled&&!sources;const cache=new Map();
 if(pending&&typeof Image==='function')Promise.all(Object.entries(sizes).map(([n,[w,h]])=>new Promise((ok,fail)=>{const im=new Image();im.onload=()=>im.naturalWidth===w&&im.naturalHeight===h?ok([n,im]):fail(Error(n+' dimensions'));im.onerror=()=>fail(Error(n+' load'));im.src=new URL('../assets/art/'+n+'.webp?v=2026-12-02-authored-placements-5334',import.meta.url).href;}))).then(xs=>{images=Object.fromEntries(xs);pending=false;onReady();}).catch(e=>{pending=false;failed=true;console.warn('Modular artwork fallback:',e.message);onReady();});
 else if(pending){pending=false;failed=true;}
 function team(appearance,color,look){
  if(!enabled||!images||failed)return null;const hex=/^#[0-9a-f]{6}$/i.test(color||'')?color.toLowerCase():'#64b3ff',identity=lookFor(appearance,look),key=JSON.stringify([appearance,hex,identity]);if(cache.has(key))return cache.get(key);
  const name=names[appearance]||names[0],atlas=images[name];if(!atlas)return null;const [w,h]=sizes[name],c=makeCanvas(w,h),g=c.getContext('2d',{willReadFrequently:true});if(!g)return null;g.drawImage(atlas,0,0);
  const im=g.getImageData(0,0,w,h),d=im.data,rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));for(let i=0;i<d.length;i+=4)if(d[i+3]){const v=tintAccent(d[i],d[i+1],d[i+2],rgb);d[i]=v[0];d[i+1]=v[1];d[i+2]=v[2];}g.putImageData(im,0,0);
  const tinted={...images,[name]:c},result={images:identity?identityAtlases(tinted,identity,makeCanvas):tinted,frames:new Map()};if(cache.size>=cacheLimit)cache.delete(cache.keys().next().value);cache.set(key,result);return result;
 }
 function frame(appearance,color,index=0,look=null,portrait=false){try{const t=team(appearance,color,look);if(!t)return null;const key=index+':'+portrait;if(t.frames.has(key))return t.frames.get(key);const p=MODULAR_CHARACTER_PADDING,c=makeCanvas(96+2*p,112+2*p),g=c.getContext('2d');g.translate(p,p);paint(g,t.images,appearance,index,look,{portrait});if(t.frames.size>=50)t.frames.delete(t.frames.keys().next().value);t.frames.set(key,c);return c;}catch(e){if(!failed)console.warn('Modular artwork draw fallback:',e.message);failed=true;return null;}}
 function fragments(appearance,color,look=null){try{const t=team(appearance,color,look);if(!t)return [];return resolve(appearance,look).filter(p=>/-(cape|waist|shoulder|nearShoulder)$/.test(p.id)).map(p=>{const a=catalog[p.asset];return{atlas:t.images[a.atlas],src:a.source,dest:a.dest};});}catch{return [];}}
 return {frame,fragments,get ready(){return enabled&&!!images&&!failed;},get pending(){return pending;}};
}
