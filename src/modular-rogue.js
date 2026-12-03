// Shared-rig cosmetic Rogue renderer. No changes to simulation or RNG.
import {BASE_RIG} from './modular-bruiser-data.js?v=2026-12-02-authored-placements-5334';
import {ROGUE_MODULAR_CATALOG,ROGUE_MODULAR_NAMES,ROGUE_MODULAR_SIZES,resolveRogueParts} from './modular-rogue-data.js?v=2026-12-02-authored-placements-5334';
import {lightPaperdollPose} from './standee-art.js?v=2026-12-02-authored-placements-5334';
import {MODULAR_CHARACTER_PADDING,rigTransforms,rigPoint,attachmentPoint,paintModularCharacter,createModularCharacters} from './modular-paperdoll.js?v=2026-12-02-authored-placements-5334';
export const ROGUE_MODULAR_PADDING=MODULAR_CHARACTER_PADDING;
export function modularRogueTransforms(index=0,override=null){
 const p=lightPaperdollPose('rogue',index),s=p.stride;
 return rigTransforms({torso:p.body,head:-p.body*.5,nearUpper:p.rear*.78,nearFore:p.rear*.22,farUpper:p.lead*.78,farFore:p.lead*.22,nearThigh:s*.14,farThigh:-s*.14,nearShin:Math.max(0,s)*.12,farShin:Math.max(0,-s)*.12,nearFoot:-Math.max(0,s)*.08,farFoot:-Math.max(0,-s)*.08,...override});
}
export function rogueAttachmentPoint(p,x,y,t){return attachmentPoint(ROGUE_MODULAR_CATALOG.items,p,x,y,t);}
export function modularRogueWeaponPoint(appearance,index=0,rear=false,look=null){
 const p=resolveRogueParts(appearance,look).find(p=>p.id.endsWith(rear?'nearDagger':'farDagger'));
 if(!p){const q=rigPoint(modularRogueTransforms(index)[rear?'nearHand':'farHand'],...BASE_RIG.parts[rear?'nearHand':'farHand'].pivot);return{x:q.x-48,y:q.y-96};}
 const q=rogueAttachmentPoint(p,22,5.5,modularRogueTransforms(index));return{x:q.x-48,y:q.y-96};
}
export function paintModularRogue(g,atlases,appearance,index=0,look=null,options={}){
 paintModularCharacter(g,atlases,ROGUE_MODULAR_CATALOG.items,resolveRogueParts(appearance,look,options),modularRogueTransforms(index,options.angles));
}
export function createModularRogues(options){return createModularCharacters({...options,names:ROGUE_MODULAR_NAMES,atlasSizes:ROGUE_MODULAR_SIZES,catalog:ROGUE_MODULAR_CATALOG.items,resolve:resolveRogueParts,paint:paintModularRogue});}
