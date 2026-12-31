import {createWeaponSkinRenderer} from './armory-weapon-renderer.js?v=b3-626';
import {createExpansionGear} from './armory-expansion-renderer.js?v=portrait-fit-644';
import {RESOURCE_BUDGETS} from './browser/resource-governor.js?v=2026-12-20-population-rate-6122';
import {rasterStats,trimOldest,RasterCache,rgbaBytes} from './browser/asset-lifecycle.js?v=2026-12-20-population-rate-6122';
import {faceSlotVisible,beardBehindHeadwear} from './armory-face-data.js?v=portrait-fit-644';
import {skinToneId,recolorClassicSkin} from './armory-skin-tones.js?v=2026-12-20-population-rate-6122';
import {scaledPieceDest,pieceScale} from './armory-piece-scale.js?v=2026-12-20-population-rate-6122';
import {createFaceRenderer} from './armory-face-renderer.js?v=portrait-fit-644';
import {BODY_MODS,bodyModFor,bodyModId} from './armory-body-mods.js?v=b3-627';
import {resolveBodyPart,bodyAttachments,recolorBodyPixels} from './paperdoll-body-mods.js?v=2026-12-20-population-rate-6122';
import {ARMORY} from './armory-data.js?v=portrait-fit-644';
import {PROP_ATLAS,PROP_MASK,armoryPropNames,drawArmoryProp,drawArmoryBow} from './armory-props.js?v=b3-621';
import {ARMOR_SLEEVES,OUTER_TAILS,applyArmoryClip} from './armory-layers.js?v=b3-fit-639';
import {normalizeArmoryPose,ARMORY_LEG_STANCES,armoryLimbPose,armoryRollTransform} from './character-motion.js?v=b3-621';
import {ARMORY_GROUPS,armoryItem,normalizeOutfit,outfitKey,outfitOffset} from './armory-outfit.js?v=portrait-fit-644';
export {ARMORY_GROUPS,DEFAULT_OUTFIT,ARMORY_STORAGE_KEY,armoryItem,normalizeOutfit,outfitKey,readOutfit,saveOutfit} from './armory-outfit.js?v=portrait-fit-644';
// Match the original miniature atlas nominal height (76px * 1.27).
export const ARMORY_BATTLE_SCALE=76*1.27/225;
const teamHex=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value.toLowerCase():'#64b3ff';
export function tintPixels(data,mask,hex){
 const color=teamHex(hex),rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
 for(let i=0;i<data.length;i+=4){
  const w=Math.max(0,(mask[i]-20)/235);if(!w||!data[i+3])continue;
  const peak=Math.max(data[i],data[i+1],data[i+2]),value=Math.min(255,peak*1.18);
  for(let k=0;k<3;k++)data[i+k]=Math.round(data[i+k]*(1-w)+value*rgb[k]/255*w);
 }
}
const loadImage=name=>new Promise((resolve,reject)=>{
 const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Could not load '+name));
 im.src=new URL('../assets/art/'+name+'?v='+(/^(armory-head-3\.webp|armory-head-3-mask\.png)$/.test(name)?'hardware-fit-643':name.startsWith('armory-face-')?'portrait-fit-644':'2026-12-20-population-rate-6122'),import.meta.url).href;
});
const defaultCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
// Local occlusion cuts, preserving original raster artwork and rig geometry.
// Hair-only brim clips keep the beard independent; the lower polygon edge
// extends beyond the headwear so visible side hair is not cut at the atlas box.
export const HEADWEAR_OCCLUSION=Object.freeze({
 // Retain far-side returns behind the skull, including former omitted regions.
 // Cut complete far-side returns along the actual opening; avoid the narrow
 // triangular remnants left by partial cuts. Preserve real forehead rims.
 // Owner-approved exception: knight far cheek lies over skull, under beard.
 'head-01':{head:[[.30,.18],[1,.18],[1,1],[.28,1],[.28,.78],[.30,.60],[.34,.42]],mid:[[[.83,.61],[1,.57],[1,1],[.78,1],[.81,.82]]]},
 'head-02':{"rear":[[[0.79,0.35],[1,0.34],[1,0.83],[0.68,0.83],[0.72,0.74],[0.76,0.61],[0.79,0.49]]]},
 'head-03':{"head":[[-1,0.92],[0,0.83],[0.52,0.67],[1,0.53],[2,0.53],[2,2],[-1,2]],"hair":[[-1,0.92],[0,0.83],[0.52,0.67],[1,0.53],[2,0.53],[2,2],[-1,2]],"rear":[[[0.76,0.65],[1,0.57],[1,1],[0.69,1],[0.71,0.81]]]},
 // Keep the gold band; retain its two underside returns behind the skull.
 'head-04':{"rear":[[[0,0.8],[0.22,0.69],[0.34,0.77],[0.34,1],[0,1]],[[0.77,0.66],[1,0.62],[1,1],[0.67,1],[0.7,0.82]]]},
 'head-05':{},
 'head-06':{"rear":[[[0.8,0.55],[1,0.49],[1,1],[0.73,1],[0.76,0.77]]]},
 'head-07':{},
 'head-08':{"head":[[0.35,0.11],[0.55,0.07],[0.82,0.1],[1,0.2],[1,1],[0,1],[0,0.61],[0.24,0.48],[0.23,0.32],[0.26,0.17]],"rear":[[[0.87,0.32],[1,0.3],[1,0.48],[0.84,0.48]]]},
 'head-09':{"hair":[[-1,0.94],[0,0.9],[0.3,0.77],[0.65,0.57],[1,0.55],[2,0.55],[2,2],[-1,2]],"rear":[[[0.72,0.54],[0.84,0.54],[0.95,0.55],[1,0.59],[1,1],[0.71,1]]]},
 'head-10':{rear:[[[.77,.49],[1,.45],[1,1],[.62,1],[.65,.81],[.72,.67]]]},
 'head-11':{rear:[[[.72,.60],[1,.59],[1,1],[.58,1],[.61,.82],[.67,.69]]]},
 'head-12':{"rear":[[[0.7,0.45],[0.87,0.44],[0.99,0.47],[1,0.52],[1,1],[0.7,1]]]},
 'head-13':{"rear":[[[0.7,0.4],[0.87,0.38],[1,0.4],[1,1],[0.71,1]]]},
 'head-14':{rear:[[[.78,.32],[1,.32],[1,1],[.62,1],[.66,.80],[.72,.58]]]},
 'head-15':{head:[[-1,.94],[0,.85],[.50,.62],[1,.45],[2,.45],[2,2],[-1,2]],hair:[[-1,.94],[0,.85],[.50,.62],[1,.45],[2,.45],[2,2],[-1,2]],rear:[[[.78,.50],[1,.44],[1,.80],[.72,.80]]]},
 'head-16':{"rear":[[[0.8,0.34],[1,0.3],[1,0.68],[0.71,0.68],[0.75,0.59],[0.78,0.47]]]},
 // New front-only overlays inspected at zero nudges; open brims have rear cuts.
 'head-17':{},'head-18':{"hair":[[-1,0.78],[0,0.76],[0.3,0.62],[0.52,0.53],[1,0.56],[2,0.56],[2,2],[-1,2]],"rear":[[[0.73,0.59],[0.87,0.58],[1,0.61],[1,1],[0.71,1]]]},'head-19':{"rear":[[[0.73,0.56],[0.85,0.57],[1,0.62],[1,1],[0.7,1]]]},'head-20':{"rear":[[[0.77,0.57],[0.88,0.5],[0.95,0.48],[1,0.56],[1,1],[0.73,1]]]},'head-22':{"rear":[[[0.77,0.58],[0.89,0.59],[1,0.62],[1,1],[0.7,1]]]},'head-23':{},'head-24':{},'head-25':{"rear":[[[0.73,0.53],[0.88,0.51],[1,0.52],[1,1],[0.68,1]]]},'head-26':{"hair":[[-1,0.94],[0,0.9],[0.28,0.72],[0.65,0.53],[1,0.55],[2,0.55],[2,2],[-1,2]],"rear":[[[0.66,0.53],[0.74,0.53],[0.8,0.59],[0.79,0.73],[0.67,0.76]]]},
 // New open brims pass behind the face; the upper brim stays in front.
 'head-21':{"hair":[[-1,0.94],[0,0.9],[0.32,0.84],[0.65,0.62],[1,0.47],[2,0.47],[2,2],[-1,2]],"rear":[[[0.78,0.56],[0.85,0.5],[0.94,0.48],[1,0.49],[1,1],[0.68,1]]]},
 'head-27':{rear:[[[.79,.55],[1,.49],[1,1],[.71,1],[.79,.77],[.81,.65]]]},
 'head-28':{head:[[.38,.09],[1,.09],[1,1],[.18,1],[.18,.72],[.24,.60],[.25,.45],[.30,.24]]},
 'head-29':{},'head-31':{},'head-34':{"rear":[[[0.79,0.57],[0.88,0.52],[1,0.52],[1,1],[0.73,1]]]},'head-35':{"rear":[[[0.85,0.74],[1,0.73],[1,1],[0.79,1]]]},'head-36':{},'head-37':{},'head-38':{"rear":[[[0.74,0.52],[0.85,0.51],[0.95,0.54],[1,0.58],[1,1],[0.68,1]]]},'head-40':{"hair":[[-1,0.94],[0,0.9],[0.3,0.77],[0.65,0.6],[1,0.51],[2,0.51],[2,2],[-1,2]],"rear":[[[0.72,0.52],[0.88,0.52],[1,0.52],[1,1],[0.68,1]]]},'head-41':{},'head-42':{},'head-43':{},
 'head-30':{"hair":[[-1,0.94],[0,0.9],[0.3,0.8],[0.65,0.61],[1,0.45],[2,0.45],[2,2],[-1,2]],"rear":[[[0.72,0.56],[0.84,0.46],[0.97,0.44],[1,0.45],[1,1],[0.7,1]]]},
 'head-32':{"hair":[[-1,0.94],[0,0.9],[0.3,0.78],[0.65,0.58],[1,0.45],[2,0.45],[2,2],[-1,2]],"rear":[[[0.73,0.5],[0.88,0.46],[1,0.45],[1,1],[0.68,1]]]},
 'head-33':{rear:[[[.80,.52],[1,.47],[1,1],[.72,1],[.78,.78]]]},
 'head-39':{"hair":[[-1,0.94],[0,0.9],[0.3,0.83],[0.65,0.62],[1,0.53],[2,0.53],[2,2],[-1,2]],"rear":[[[0.73,0.54],[0.89,0.52],[1,0.5],[1,1],[0.71,1]]]},
 'head-44':{"hair":[[-1,0.94],[0,0.9],[0.3,0.81],[0.65,0.6],[1,0.43],[2,0.43],[2,2],[-1,2]],"rear":[[[0.63,0.5],[0.75,0.43],[0.86,0.39],[0.95,0.39],[1,0.42],[1,1],[0.63,1]]]},'head-45':{},'head-46':{"hair":[[-1,0.94],[0,0.9],[0.3,0.88],[0.65,0.68],[1,0.53],[2,0.53],[2,2],[-1,2]],"rear":[[[0.69,0.62],[0.85,0.62],[0.96,0.64],[1,0.65],[1,1],[0.68,1]]]},'head-47':{},'head-48':{},'head-49':{"hair":[[-1,0.87],[0,0.82],[0.5,0.67],[1,0.6],[2,0.6],[2,2],[-1,2]],"head":[[-1,0.87],[0,0.82],[0.5,0.67],[1,0.6],[2,0.6],[2,2],[-1,2]],"rear":[[[0.64,0.66],[0.79,0.62],[0.93,0.6],[1,0.63],[1,1],[0.65,1]]]},'head-50':{"hair":[[-1,0.94],[0,0.9],[0.3,0.76],[0.65,0.58],[1,0.5],[2,0.5],[2,2],[-1,2]],"rear":[[[0.72,0.52],[0.86,0.5],[1,0.51],[1,1],[0.69,1]]]},'head-51':{},'head-52':{"rear":[[[0.75,0.55],[0.88,0.52],[1,0.55],[1,1],[0.71,1]]]},'head-53':{"hair":[[-1,0.94],[0,0.9],[0.3,0.76],[0.65,0.56],[1,0.46],[2,0.46],[2,2],[-1,2]],"rear":[[[0.72,0.49],[0.86,0.44],[1,0.45],[1,1],[0.71,1]]]},'head-54':{},'head-55':{"hair":[[-1,0.94],[0,0.9],[0.3,0.79],[0.65,0.59],[1,0.44],[2,0.44],[2,2],[-1,2]],"rear":[[[0.66,0.43],[0.78,0.4],[0.9,0.4],[1,0.43],[1,1],[0.62,1]]]},'head-56':{omit:[[[.97,.58],[1,.58],[1,.70],[.97,.70]]]},'head-57':{hair:[[-1,0.94],[0,0.9],[0.3,0.7],[0.65,0.58],[1,0.51],[2,0.51],[2,2],[-1,2]],omit:[[[0,.42],[.025,.42],[.025,.50],[0,.50]]]},'head-58':{"hair":[[-1,0.94],[0,0.9],[0.3,0.76],[0.65,0.61],[1,0.54],[2,0.54],[2,2],[-1,2]],"rear":[[[0.67,0.56],[0.82,0.53],[0.96,0.53],[1,0.56],[1,1],[0.64,1]]]},'head-59':{"rear":[[[0.7,0.7],[0.86,0.67],[1,0.68],[1,1],[0.68,1]]]},'head-60':{hair:[[-1,0.94],[0,0.9],[0.3,0.77],[0.65,0.56],[1,0.39],[2,0.39],[2,2],[-1,2]]},'head-61':{"rear":[[[0.69,0.62],[0.79,0.56],[0.86,0.55],[1,0.58],[1,1],[0.67,1]]]},'head-62':{"hair":[[-1,0.87],[0,0.81],[0.5,0.61],[1,0.58],[2,0.58],[2,2],[-1,2]],"head":[[-1,0.87],[0,0.81],[0.5,0.61],[1,0.58],[2,0.58],[2,2],[-1,2]],"rear":[[[0.73,0.6],[0.88,0.62],[1,0.66],[1,1],[0.7,1]]]},'head-63':{"hair":[[-1,0.94],[0,0.9],[0.3,0.75],[0.65,0.59],[1,0.57],[2,0.57],[2,2],[-1,2]],"rear":[[[0.7,0.54],[0.87,0.53],[1,0.55],[1,1],[0.69,1]]]},'head-64':{},'head-65':{"hair":[[-1,0.79],[0,0.74],[0.5,0.58],[1,0.58],[2,0.58],[2,2],[-1,2]],"rear":[[[0.7,0.61],[0.87,0.58],[1,0.59],[1,1],[0.69,1]]]},
 'outer-01':{"head":[[0.5,0.035],[1.25,0.035],[1.25,1.2],[-0.2,1.2],[-0.2,0.6],[0.2,0.49],[0.2,0.38],[0.2,0.32],[0.23,0.22],[0.34,0.12]],"rear":[[[0.81,0.3],[1,0.29],[1,0.65],[0.73,0.65],[0.75,0.53],[0.79,0.4]]]},
 'outer-02':{head:[[.50,.035],[1.25,.035],[1.25,1.20],[-.2,1.20],[-.2,.60],[.20,.49],[.20,.38],[.20,.32],[.23,.22],[.34,.12]]}
});
export function armoryDrawList(value,pose='idle'){
 const outfit=normalizeOutfit(value),p=normalizeArmoryPose(pose),q={...ARMORY.base.poseExamples[p.name],near:armoryLimbPose(p,'near'),far:armoryLimbPose(p,'far')};
 const mod=bodyModFor(outfit),occupied=[...(outfit.head||armoryItem(outfit.outer)?.occupies.includes('head')?['head']:[]),...(outfit.outer?['outer']:[])];
 const result=bodyAttachments(mod,'back',occupied);
 const part=(id,dest,side)=>{
  const reach=side?p[side+'Reach']||1:1,pivot=side?ARMORY.base.slots[side+'Arm'].pivot:null,isHand=id.startsWith('hand-');
  if(side&&isHand&&reach!==1)dest=[dest[0]+(q[side].grip[0]-pivot[0])*(reach-1),...dest.slice(1)];
  result.push({kind:'base',partId:id,...resolveBodyPart(mod,id,ARMORY.base.parts[id],dest),...(side?{side,pivot,angle:p[side],...(!isHand&&reach!==1?{reach}:{})}:{})});
 };
 const item=(id,extra={})=>{const e=armoryItem(id);if(e){const [x,y]=outfitOffset(outfit,e.slot),[l,t,w,h]=e.dest;result.push({kind:e.slot,id,page:e.page||0,source:e.rect,dest:scaledPieceDest([l,t,w,h],pieceScale(outfit,e.slot),[x,y]),...extra});}};
 const tails=OUTER_TAILS[outfit.outer];if(tails)item(outfit.outer,{clip:tails,segment:'back',pivot:[120,135],angle:p.clothAngle||0});
 part(q.far.arm,q.far.armDest,'far');
 const legId=p.legs?'legs-'+p.legs:q.legs,legDest=p.legs?ARMORY_LEG_STANCES[p.legs]:q.legsDest;
 // The paired boot drawings share a waist seam. Split only for passing
 // strides, with overlapping upper edges hidden beneath the torso.
 if(p.nearLegLift||p.farLegLift||p.nearLegAngle||p.farLegAngle||p.nearLegX||p.farLegX){
  const [x,y,w,h]=legDest;
  for(const side of ['far','near']){
   part(legId,legDest);const e=result.at(-1),near=side==='near';
   e.clip=[near?[[0,0],[.53,0],[.51,.32],[.5,1],[0,1]]:[[.47,0],[1,0],[1,1],[.5,1],[.49,.32]]];
   e.pivot=[x+w*(near?.32:.68),y+h*.2];e.angle=p[side+'LegAngle']||0;e.lift=p[side+'LegLift']||0;e.slide=p[side+'LegX']||0;
  }
 }else part(legId,legDest);
 part('torso',ARMORY.base.slots.torso.dest);if(!p.front)part(q.near.arm,q.near.armDest,'near');
 const sleeves=ARMOR_SLEEVES[outfit.armor];
 item(outfit.armor,sleeves?{exclude:sleeves,segment:'torso'}:{});
 const sleeve=(side,i)=>{if(sleeves)item(outfit.armor,{clip:[sleeves[i]],segment:side+'Sleeve',pivot:ARMORY.base.slots[side+'Arm'].pivot,angle:p[side],...(p[side+'Reach']?{reach:p[side+'Reach']}:{} )});};
 // A foreground arm must be drawn before its own sleeve, not over it.
 if(!p.front)sleeve('near',0);sleeve('far',1);
 const combined=armoryItem(outfit.outer)?.occupies.includes('head');
 if(!combined)item(outfit.outer,tails?{exclude:tails,segment:'front'}:{});
 if(p.front){part(q.near.arm,q.near.armDest,'near');sleeve('near',0);}if(!p.freeFarHand)part(q.far.hand,q.far.handDest,'far');if(!p.front)part(q.near.hand,q.near.handDest,'near');const headStart=result.length;result.push(...bodyAttachments(mod,'headBack',occupied));
 const coverId=combined?outfit.outer:outfit.head,fit=HEADWEAR_OCCLUSION[coverId];
 if(fit?.rear?.length)item(coverId,{clip:fit.rear,segment:'headRear'});
 part('head-3q',ARMORY.base.slots.head.dest);
 if(fit?.head){const e=armoryItem(coverId),offset=outfitOffset(outfit,e.slot);result.at(-1).headFit={dest:scaledPieceDest(e.dest,pieceScale(outfit,e.slot),offset),clip:[fit.head]};}
 if(fit?.mid?.length)item(coverId,{clip:fit.mid,segment:'headMid'});
 if(mod.face!=='baked'){
  const under={kind:'face',layer:'under'};
  if(fit?.hair){const e=armoryItem(coverId);under.hairFit={dest:scaledPieceDest(e.dest,pieceScale(outfit,e.slot),outfitOffset(outfit,e.slot)),clip:[fit.hair]};}
  result.push(under);
 }
 const cuts=[...(fit?.rear||[]),...(fit?.mid||[]),...(fit?.omit||[])];
 item(coverId,cuts.length?{exclude:cuts,segment:'headFront'}:{});
 if(mod.face!=='baked'&&outfit.face?.beard&&!beardBehindHeadwear(outfit))result.push({kind:'face',layer:'over'});
 if(!combined)for(let i=headStart;i<result.length;i++)result[i].headGroup=true;
 if(p.front)part(q.near.hand,q.near.handDest,'near');if(p.freeFarHand)part(q.far.hand,q.far.handDest,'far');
 return result;
}
// Lazy atlas loading; callers share one renderer instance. No simulation state.
export function createArmoryRenderer({makeCanvas=defaultCanvas,load=loadImage,onReady=()=>{},teamLimit=4,frameLimit=64}={}){
 let base=null,loaded=null,loading=null,error=null,propAtlas=null,propMask=null;
 const teams=new RasterCache(RESOURCE_BUDGETS.teams,v=>Object.values(v).reduce((n,c)=>n+rgbaBytes(c),0)),frames=new RasterCache(RESOURCE_BUDGETS.frames),masks=[],bodyAssets=new Map(),bodyLoading=new Map(),skinAtlases=new RasterCache(RESOURCE_BUDGETS.skin);
 const weapons=createWeaponSkinRenderer({makeCanvas,load,tint:tintPixels,onReady:()=>{frames.clear();onReady();}});
 const expansion=createExpansionGear({makeCanvas,load,tint:tintPixels,onReady:()=>{frames.clear();onReady();}});
 const faces=createFaceRenderer({makeCanvas,load,onReady:()=>{frames.clear();onReady();}});
 const ready=()=>!!base&&!!loaded&&!error;
 function prepare(){
  if(!loading)loading=Promise.all([load('armory-base.webp'),...ARMORY_GROUPS.flatMap(g=>[load('armory-'+g+'.webp'),load('armory-'+g+'-mask.png')]),load(PROP_ATLAS),load(PROP_MASK)]).then(([b,...all])=>{
   const images=all.slice(0,6),[pa,pm]=all.slice(6);
   if([pa,pm].some(im=>im.naturalWidth!==576||im.naturalHeight!==240))throw Error('Unexpected prop atlas size');
   if(b.naturalWidth!==512||b.naturalHeight!==276||images.some(im=>im.naturalWidth!==384||im.naturalHeight!==384))throw Error('Unexpected atlas size');
   for(let i=0;i<ARMORY_GROUPS.length;i++){
    const c=makeCanvas(384,384),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(images[2*i+1],0,0);masks[i]=g.getImageData(0,0,384,384).data;
   }
   const c=makeCanvas(576,240),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(pm,0,0);propMask=g.getImageData(0,0,576,240).data;propAtlas=pa;
   base=b;loaded=images;onReady();return true;
  }).catch(e=>{error=e;throw e;});
  return loading;
 }
 function prepareBody(id){
  const mod=BODY_MODS.resolve(id);if(mod.id==='default')return prepare();
  if(!bodyLoading.has(mod.id))bodyLoading.set(mod.id,prepare().then(()=>load(mod.asset)).then(im=>{
   if(im.naturalWidth!==512||im.naturalHeight!==276)throw Error('Unexpected body mod atlas size');
   let body=base;
   if(mod.palette){body=makeCanvas(512,276);const g=body.getContext('2d',{willReadFrequently:true});g.drawImage(base,0,0);const image=g.getImageData(0,0,512,276);recolorBodyPixels(image.data,mod.palette);g.putImageData(image,0,0);}
   bodyAssets.set(mod.id,{body,overlay:im});onReady();return true;
  }).catch(()=>false));
  return bodyLoading.get(mod.id);
 }
 function effectiveOutfit(value){
  let result=value;const id=bodyModId(value);
  if(id!=='default'&&!bodyAssets.has(id)){prepareBody(id);result={...result,bodyMod:'default'};}
  for(const slot of ARMORY_GROUPS){const item=armoryItem(result?.[slot]);if(item?.page&&!expansion.ready(slot,item.page)){expansion.prepare(slot,item.page);result={...result,[slot]:slot==='armor'?'armor-02':''};}}
  return result;
 }
 function remember(map,key,value,limit){map.set(key,value);while(map.size>Math.max(1,limit))map.delete(map.keys().next().value);return value;}
 function hit(map,key){const value=map.get(key);if(value){map.delete(key);map.set(key,value);}return value;}
 function classicSkin(value){
  const id=skinToneId(value);if(id==='original')return base;
  const existing=hit(skinAtlases,id);if(existing)return existing;
  const c=makeCanvas(512,276),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(base,0,0);
  const image=g.getImageData(0,0,512,276);recolorClassicSkin(image.data,512,ARMORY.base.parts,id);g.putImageData(image,0,0);
  return remember(skinAtlases,id,c,6);
 }
 function tinted(color){
  const key=teamHex(color),cached=hit(teams,key);if(cached)return cached;
  const result={};
  for(let i=0;i<ARMORY_GROUPS.length;i++){
   const c=makeCanvas(384,384),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(loaded[2*i],0,0);
   const im=g.getImageData(0,0,384,384);tintPixels(im.data,masks[i],key);g.putImageData(im,0,0);result[ARMORY_GROUPS[i]]=c;
  }
  const c=makeCanvas(576,240),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(propAtlas,0,0);const im=g.getImageData(0,0,576,240);tintPixels(im.data,propMask,key);g.putImageData(im,0,0);result.props=c;
  return remember(teams,key,result,teamLimit);
 }
 function draw(ctx,value,color,pose='idle',{coin=false,type=null}={}){
  if(!ready())return false;
  value=effectiveOutfit(value);const bodyArt=bodyAssets.get(bodyModId(value))||{body:bodyModId(value)==='default'?classicSkin(value):base},atlases=tinted(color),propNames=armoryPropNames(type,value);
  const drawProp=kind=>{if(!weapons.draw(ctx,kind,value,teamHex(color),pose)){if(kind==='bow')drawArmoryBow(ctx,pose);else drawArmoryProp(ctx,atlases.props,kind,pose);}};
  ctx.save();
  try{
   if(coin){
    ctx.fillStyle='#29242b';ctx.beginPath();ctx.ellipse(120,225,57,17,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=teamHex(color);ctx.beginPath();ctx.ellipse(120,222,55,14,0,0,Math.PI*2);ctx.fill();
   }
   const motion=normalizeArmoryPose(pose),a=motion.bodyAngle||0;
   const roll=armoryRollTransform(motion);
   if(roll.angle||roll.scale!==1){ctx.translate(roll.x,roll.y+roll.drop);ctx.rotate(roll.angle);ctx.scale(roll.scale,roll.scale);ctx.translate(-roll.x,-roll.y);}
   const upper=()=>ctx.translate(motion.upperX||0,motion.upperY||0);
   const head=()=>{if(motion.headAngle){ctx.translate(120,130);ctx.rotate(motion.headAngle);ctx.translate(-120,-130);}};
   if(a||motion.bodyLift||motion.bodyScaleX||motion.bodyScaleY){const [x,y]=ARMORY.base.anchor;ctx.translate(x,y-(motion.bodyLift||0));ctx.rotate(a);ctx.scale(motion.bodyScaleX||1,motion.bodyScaleY||1);ctx.translate(-x,-y);}
   const parts=armoryDrawList(value,motion);
   for(const part of parts){
    ctx.save();try{if(!part.partId?.startsWith('legs-'))upper();if(part.headGroup)head();if(part.headFit)applyArmoryClip(ctx,part.headFit);if(part.lift||part.slide)ctx.translate(part.slide||0,-(part.lift||0));
    if(part.partId?.startsWith('hand-')){
     if(part.side==='near')for(const prop of propNames.filter(n=>n==='sword'||n==='dagger'))drawProp(prop);
     
    }
    if(part.kind==='face'){
     if(part.layer==='under'&&faceSlotVisible(value,'eyes')&&(!value?.face?.eyes||!faces.ready())){ctx.fillStyle='#281c18';for(const rect of [[148,81,7,14],[175,76,5,13],[143,77,16,4],[172,73,10,4]])ctx.fillRect(...rect);}
     faces.draw(ctx,value,part.layer,part.hairFit);
    }else{
     const image=part.page?expansion.art(armoryItem(part.id),teamHex(color)):part.kind==='base'||part.kind==='bodyAttachment'?bodyArt[part.atlas||'body']:atlases[part.kind];
     if(!image)continue;const source=part.page?[0,0,image.width,image.height]:part.source;
     if(part.angle||part.reach||part.clip||part.exclude){ctx.save();try{if(part.angle||part.reach){ctx.translate(...part.pivot);ctx.rotate(part.angle||0);if(part.reach)ctx.scale(part.reach,1);ctx.translate(-part.pivot[0],-part.pivot[1]);}applyArmoryClip(ctx,part);ctx.drawImage(image,...source,...part.dest);}finally{ctx.restore();}}
     else ctx.drawImage(image,...source,...part.dest);
     if(part.partId?.startsWith('hand-')&&part.side==='far'&&!motion.freeFarHand&&propNames.includes('shield'))drawProp('shield');
    }
    }finally{ctx.restore();}
   }
   if(!motion.freeFarHand&&(propNames.includes('staff')||propNames.includes('bow'))){ctx.save();try{upper();drawProp(propNames.includes('bow')?'bow':'staff');const p=parts.find(x=>x.partId?.startsWith('hand-')&&x.side==='far');if(p){ctx.save();try{ctx.translate(...p.pivot);ctx.rotate(p.angle);ctx.translate(-p.pivot[0],-p.pivot[1]);ctx.drawImage(bodyArt[p.atlas||'body'],...p.source,...p.dest);}finally{ctx.restore();}}}finally{ctx.restore();}}
   if(motion.interceptShield&&!propNames.includes('shield')){ctx.save();try{upper();drawArmoryProp(ctx,atlases.props,'shield',motion,.65);}finally{ctx.restore();}}
   return true;
  }finally{ctx.restore();}
 }
 // Transparent cached frame in the existing standee coordinate contract.
 // Both preview and battle sample the same finite shared poses.
 function frame(value,color,pose='idle',type=null){
  if(!ready()||!value)return null;
  value=effectiveOutfit(value);const p=normalizeArmoryPose(pose),key=outfitKey(value)+'|'+teamHex(color)+'|'+JSON.stringify(p)+'|'+(type||'')+'|'+(value?.face&&faces.ready()?'face-ready':'face-base');
  const existing=hit(frames,key);if(existing)return existing;
  const c=makeCanvas(128,144),g=c.getContext('2d');
  if(!g)return null;
  g.translate(64-120*ARMORY_BATTLE_SCALE,112-225*ARMORY_BATTLE_SCALE);g.scale(ARMORY_BATTLE_SCALE,ARMORY_BATTLE_SCALE);
  if(!draw(g,value,color,p,{type}))return null;
  return remember(frames,key,c,frameLimit);
 }
 function thumbnail(id,color){if(!ready())return null;const item=armoryItem(id);if(!item)return null;if(item.kind)return weapons.thumbnail(id,teamHex(color));const c=makeCanvas(80,80),g=c.getContext('2d'),[x,y,w,h]=item.rect,s=Math.min(70/w,70/h);const image=item.page?expansion.art(item,teamHex(color)):tinted(color)[item.slot];if(!image)return null;g.drawImage(image,item.page?0:x,item.page?0:y,w,h,(80-w*s)/2,(80-h*s)/2,w*s,h*s);return c;}
 function resourceStats(){return {frames:frames.stats(),teams:teams.stats(),skin:skinAtlases.stats(),bodies:rasterStats([...bodyAssets.values()].flatMap(v=>[v.body===base?null:v.body,v.overlay])),source:rasterStats([base,...(loaded||[]),propAtlas]),masksBytes:masks.reduce((n,m)=>n+(m?.byteLength||0),0)+(propMask?.byteLength||0),expansion:expansion.stats(),weapons:weapons.stats(),faces:faces.resourceStats(),pendingBodies:Math.max(0,bodyLoading.size-bodyAssets.size)};}
 function trim(level='warm'){trimOldest(frames,level==='pressure'?0:64);trimOldest(teams,level==='pressure'?0:4);trimOldest(skinAtlases,level==='pressure'?0:2);faces.trim(level);expansion.trim(level);weapons.trim(level);if(level==='pressure'){for(const key of bodyAssets.keys()){bodyAssets.delete(key);bodyLoading.delete(key);}}}
 return {resourceStats,trim,ready,prepare,prepareWeapons:weapons.prepareAll,weaponReady:weapons.ready,prepareExpansion:expansion.prepareAll,expansionReady:expansion.ready,prepareFaces:faces.prepare,facesReady:faces.ready,faceThumbnail:faces.thumbnail,prepareBody,bodyReady:id=>id==='default'||bodyAssets.has(id),draw,frame,thumbnail,error:()=>error,cacheSizes:()=>({teams:teams.size,frames:frames.size})};
}
