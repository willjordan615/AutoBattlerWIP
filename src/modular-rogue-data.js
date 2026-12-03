// Measured production sprites from the approved Adventurer and Assassin sheets.
// Common neutral geometry uses the universal rig; source bounds are independent per atlas.
import {BASE_RIG,ASSET_CATALOG} from './modular-bruiser-data.js?v=2026-12-02-authored-placements-5334';
import {applyAuthoredPlacement} from './modular-author-placements.js?v=2026-12-02-authored-placements-5334';
import {resolveBruiserParts,DEFAULT_ROGUE_LOOK,normalizeRogueLook} from './personalization.js?v=2026-12-02-authored-placements-5334';
export const ROGUE_MODULAR_NAMES=['rogue-adventurer-modular','rogue-assassin-modular'];
export const ROGUE_MODULAR_SIZES=Object.freeze(Object.fromEntries(ROGUE_MODULAR_NAMES.map(n=>[n,[128,160]])));
export const ROGUE_MODULAR_HASHES=Object.freeze({
 'rogue-adventurer-modular':'44bf4f31d58bbe5df4c05c16062a2ac59f0c475ec2866a6e8af191eaf3c052b6',
 'rogue-assassin-modular':'0550b56cc486a00913ab0f793606ea4a085d502aea035b2124cc398c9756c88d'
});
const geometry={
 cape:['torso',13,35,39,38,1],chest:['torso',32,34,33,32,60],waist:['pelvis',32,58,34,24,45],
 hat:['head',28,-3,36,23,74],hood:['head',29,5,32,38,74],mask:['head',42,25,18,13,73],
 nearSleeve:['nearUpper',23,37,17,24,80],farSleeve:['farUpper',54,37,16,24,20],
 nearBracer:['nearFore',18,53,16,20,81],farBracer:['farFore',53,52,16,20,21],
 shoulder:['nearUpper',24,35,18,17,83],farShoulder:['farUpper',54,35,16,15,23],
 nearGlove:['nearHand',18,65,14,17,82],farGlove:['farHand',54,65,15,17,22],
 nearThigh:['nearThigh',31,64,17,22,11],farThigh:['farThigh',48,64,17,22,5],
 nearGreave:['nearShin',32,79,13,15,12],farGreave:['farShin',49,79,13,15,6],
 nearBoot:['nearFoot',31,86,19,10,13],farBoot:['farFoot',48,86,19,10,7],
 nearDagger:['nearHand',21,70,26,11,81.5],farDagger:['farHand',60,70,26,11,21.5],
 pouch:['pelvis',32,61,11,12,62]
};
const common={nearBracer:[1,67],farBracer:[19,67],shoulder:[37,67],nearGlove:[57,67],farGlove:[73,67],
 nearGreave:[90,67],farGreave:[105,67],farShoulder:[1,89],farBoot:[1,106]};
const sources=[
 {...common,cape:[1,1],chest:[42,1],waist:[77,1],nearSleeve:[1,41],farSleeve:[20,41],hat:[38,41],nearThigh:[76,41],farThigh:[95,41],pouch:[19,89],nearDagger:[32,89],farDagger:[60,89],nearBoot:[88,89]},
 {...common,hood:[1,1],cape:[35,1],chest:[76,1],waist:[1,41],nearSleeve:[37,41],farSleeve:[56,41],nearThigh:[74,41],farThigh:[93,41],mask:[19,89],pouch:[39,89],nearDagger:[52,89],farDagger:[80,89],nearBoot:[108,89]}
];
const identity=Object.fromEntries(Object.entries(ASSET_CATALOG.items).filter(([,a])=>a.atlas==='illustrated-identity'));
const items={...identity},groups=[];
for(let i=0;i<2;i++){
 const prefix=i?'assassin':'adventurer',atlas=ROGUE_MODULAR_NAMES[i],parts=[];
 for(const [name,xy] of Object.entries(sources[i])){
  const [joint,x,y,w,h,layer]=geometry[name],id=prefix+'-'+name,[jx,jy]=BASE_RIG.parts[joint].pivot,held=name.endsWith('Dagger');
  items[id]={atlas,source:[...xy,w,h],dest:[x,y,w,h],joint,layer};
  parts.push(applyAuthoredPlacement({id,asset:id,joint,x:0,y:held?5:0,pinX:held?.17:(jx-x)/w,pinY:held?.5:(jy-y)/h,rotation:held?(name==='nearDagger'?64:48):0,scaleX:1,scaleY:1,mirrorX:false,mirrorY:false,layer,opacity:1,visible:name!=='pouch'&&name!=='mask'},atlas));
 }
 groups.push(parts);
}
export const ROGUE_MODULAR_CATALOG=Object.freeze({items,armor:Object.keys(items).filter(k=>!identity[k]&&!k.endsWith('Dagger')),equipment:Object.keys(items).filter(k=>k.endsWith('Dagger')),identity:Object.keys(identity)});
export const ROGUE_MODULAR_PLACEMENTS=Object.freeze(groups);
export {DEFAULT_ROGUE_LOOK};
export function resolveRogueParts(appearance=0,look=null,{portrait=false}={}){
 const i=appearance===1?1:0,b=look?normalizeRogueLook(look):DEFAULT_ROGUE_LOOK,closed=i===1&&!portrait&&b.headwear!=='none';
 const parts=groups[i].map(p=>({...p})).filter(p=>{
  const n=p.id.split('-')[1];
  if(n==='hat'||n==='hood')return !portrait&&(!look||b.headwear!=='none');
  if(n==='mask')return !portrait&&b.mask!==false;
  if(n==='pouch')return b.pouch===true;
  if(n==='cape')return b.cape!==false;
  if(n.endsWith('Dagger'))return b.daggers!==false;
  return p.visible;
 });
 const face=resolveBruiserParts({...b,model:'modular',headwear:'none'}).filter(p=>identity[p.asset]&&(!closed||!p.id.startsWith('hair-'))&&(!(!portrait&&i===1&&b.mask!==false)||!(/^(beard|mustache|mouth)/.test(p.id))));
 return [...parts,...face].sort((a,b)=>a.layer-b.layer);
}
