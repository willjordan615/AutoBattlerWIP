// Modular Ranged pose adapter. Uses the same shared rig and raster cache as Rogue.
import {BASE_RIG} from './modular-bruiser-data.js?v=2026-12-02-authored-placements-5334';
import {RANGED_MODULAR_CATALOG,RANGED_MODULAR_NAMES,RANGED_MODULAR_SIZES,RANGED_PROP_SOCKETS,resolveRangedParts,rangedIdentity,rangedIndex,isMage} from './modular-ranged-data.js?v=2026-12-02-authored-placements-5334';
import {rigTransforms,rigPoint,attachmentPoint,paintModularCharacter,createModularCharacters} from './modular-paperdoll.js?v=2026-12-02-authored-placements-5334';
import {lightPaperdollPose} from './standee-art.js?v=2026-12-02-authored-placements-5334';
import {rangedFrameState} from './browser/animation-motion.js?v=2026-12-02-authored-placements-5334';
export function modularRangedTransforms(appearance=0,index=0,override=null){
 const p=lightPaperdollPose('ranged',index),s=p.stride,{charge}=rangedFrameState(index),mage=isMage(appearance);
 const rear=mage?-.1-charge*.9:-.42+p.rear*.047,lead=mage?-.2-charge*.26:-.72+p.bowY*.04-p.lead*.025;
 const angles={torso:p.body,head:-p.body*.5,nearUpper:rear*.7,nearFore:rear*.3,farUpper:lead*.85,farFore:lead*.15,farHand:-lead,nearThigh:s*.14,farThigh:-s*.14,nearShin:Math.max(0,s)*.12,farShin:Math.max(0,-s)*.12,nearFoot:-Math.max(0,s)*.08,farFoot:-Math.max(0,-s)*.08,...override};
 return rigTransforms(angles,{x:0,y:p.lift,a:0});
}
export function rangedAttachmentPoint(p,x,y,t){return attachmentPoint(RANGED_MODULAR_CATALOG.items,p,x,y,t);}
export function modularRangedWeaponPoint(appearance,index=0,look=null){
 const i=rangedIndex(appearance),t=modularRangedTransforms(i,index),socket=RANGED_PROP_SOCKETS[i].main,p=resolveRangedParts(i,look).find(p=>p.id===socket.id);
 const q=p?rangedAttachmentPoint(p,...socket.tip,t):rigPoint(t.farHand,...BASE_RIG.parts.farHand.pivot);
 return {x:q.x-48,y:q.y-96};
}
export function paintModularRanged(g,atlases,appearance,index=0,look=null,options={}){
 const i=rangedIndex(appearance),parts=resolveRangedParts(i,look,options),t=modularRangedTransforms(i,index,options.angles);
 const bow=parts.find(p=>p.id.endsWith('-bow'));
 if(bow){const [w,h]=RANGED_MODULAR_CATALOG.items[bow.asset].dest.slice(2),a=rangedAttachmentPoint(bow,w*.34,h*.09,t),b=rangedAttachmentPoint(bow,w*.15,h*.91,t),charge=rangedFrameState(index).charge;
  g.save();g.beginPath();g.moveTo(a.x,a.y);g.lineTo((a.x+b.x)*.5-charge*8,(a.y+b.y)*.5);g.lineTo(b.x,b.y);g.strokeStyle='#d8c8a7';g.lineWidth=.85;g.lineCap='round';g.stroke();g.restore();}
 paintModularCharacter(g,atlases,RANGED_MODULAR_CATALOG.items,parts,t);
}
export function createModularRanged(options){return createModularCharacters({...options,names:RANGED_MODULAR_NAMES,atlasSizes:RANGED_MODULAR_SIZES,catalog:RANGED_MODULAR_CATALOG.items,resolve:resolveRangedParts,paint:paintModularRanged,lookFor:rangedIdentity,cacheLimit:12});}
