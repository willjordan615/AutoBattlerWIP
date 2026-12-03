// Device-local appearance data. No engine, network or gameplay dependency.
import {BASE_RIG,ASSET_CATALOG} from './modular-bruiser-data.js?v=2026-12-02-authored-placements-5334';
import {BRUISER_PLACEMENTS,BRUISER_EQUIPMENT_PLACEMENTS} from './modular-bruiser-placements.js?v=2026-12-02-authored-placements-5334';
export const PERSONALIZATION_KEY='autobattler.personalization.v1';
export const IDENTITY_PALETTES=Object.freeze({hairColor:['natural','black','brown','auburn','blond','silver'],beardColor:['natural','match','black','brown','auburn','blond','silver'],skinColor:['natural','fair','warm','tan','deep'],accessoryColor:['natural','crimson','forest','violet','ivory']});
export const DEFAULT_BRUISER=Object.freeze({hairColor:'natural',beardColor:'natural',skinColor:'natural',accessoryColor:'natural',accessory:'none',model:'original',hair:0,eyes:0,brows:0,mouth:0,beard:-1,mustache:-1,headwear:'none',cape:true,shield:'shield',implement:'sword'});
export const DEFAULT_ROGUE_LOOK=Object.freeze({...DEFAULT_BRUISER,model:'modular',modelExplicit:false,headwear:'default',mask:false,pouch:false,daggers:true});
export const DEFAULT_RANGED_LOOK=Object.freeze({...DEFAULT_BRUISER,model:'modular',modelExplicit:false,headwear:'default',quiver:true,book:true,held:true});
export const DEFAULT_PERSONALIZATION=Object.freeze({bruiser:DEFAULT_BRUISER,rogue:-1,ranged:-1,rogueLook:DEFAULT_ROGUE_LOOK,rangedLook:DEFAULT_RANGED_LOOK});
const choose=(value,allowed,def)=>allowed.includes(value)?value:def;
const integer=(value,min,max,def)=>Number.isInteger(value)&&value>=min&&value<=max?value:def;
function normalizeBruiser(b={}){
 const legacyAccessory=['headband-0','circlet-0'].includes(b.headwear)?b.headwear:null;
 return {model:choose(b.model,['original','modular'],'original'),hair:integer(b.hair,-1,5,0),eyes:integer(b.eyes,0,5,0),brows:integer(b.brows,0,5,0),mouth:integer(b.mouth,0,4,0),beard:integer(b.beard,-1,3,-1),mustache:integer(b.mustache,-1,3,-1),headwear:choose(b.headwear,['none','helmet'],'none'),accessory:legacyAccessory||choose(b.accessory,['none','headband-0','circlet-0','laurel-0'],'none'),hairColor:choose(b.hairColor,IDENTITY_PALETTES.hairColor,'natural'),beardColor:choose(b.beardColor,IDENTITY_PALETTES.beardColor,'natural'),skinColor:choose(b.skinColor,IDENTITY_PALETTES.skinColor,'natural'),accessoryColor:choose(b.accessoryColor,IDENTITY_PALETTES.accessoryColor,'natural'),cape:b.cape!==false,shield:choose(b.shield,['shield','roundShield','none'],'shield'),implement:choose(b.implement,['sword','mace'],'sword')};
}
export function normalizeRogueLook(input={}){const b=input||{};return {...normalizeBruiser(b),model:choose(b.model,['original','modular'],'modular'),modelExplicit:b.modelExplicit===true,headwear:choose(b.headwear,['default','none'],'default'),mask:b.mask===true,pouch:b.pouch===true,daggers:b.daggers!==false};}
export function normalizeRangedLook(input={}){const b=input||{};return {...normalizeBruiser(b),model:choose(b.model,['original','modular'],'modular'),modelExplicit:b.modelExplicit===true,headwear:choose(b.headwear,['default','none'],'default'),quiver:b.quiver!==false,book:b.book!==false,held:b.held!==false};}
export function normalizePersonalization(input){return {bruiser:normalizeBruiser(input?.bruiser||{}),rogue:integer(input?.rogue,-1,1,-1),ranged:integer(input?.ranged,-1,3,-1),rogueLook:normalizeRogueLook(input?.rogueLook?.modelExplicit?input.rogueLook:{...input?.rogueLook,model:'modular'}),rogueModelVersion:2,rangedLook:normalizeRangedLook(input?.rangedLook?.modelExplicit?input.rangedLook:{...input?.rangedLook,model:'modular'}),rangedModelVersion:1};}
export function loadPersonalization(storage){try{return normalizePersonalization(JSON.parse((storage??globalThis.localStorage).getItem(PERSONALIZATION_KEY)));}catch{return normalizePersonalization(null);}}
export function savePersonalization(value,storage){try{(storage??globalThis.localStorage).setItem(PERSONALIZATION_KEY,JSON.stringify(normalizePersonalization(value)));return true;}catch{return false;}}
export function bruiserLookKey(look){return JSON.stringify(normalizePersonalization({bruiser:look}).bruiser);}
const catalog=ASSET_CATALOG.items;
export function resolveBruiserParts(input){
 const b=normalizePersonalization({bruiser:input}).bruiser,closed=b.headwear==='helmet',out=[];
 for(const original of BRUISER_PLACEMENTS.parts){
  const p={...original};
  if(p.id==='helmet'){p.visible=closed;}
  else if(p.id==='cape'){p.visible=b.cape;}
  else if(p.id==='shield'){p.visible=b.shield!=='none';if(p.visible)p.asset=b.shield;}
  else if(p.id==='sword'&&b.implement==='mace'){Object.assign(p,BRUISER_EQUIPMENT_PLACEMENTS.mace);}
  else if(p.id.startsWith('hair-')){p.visible=!closed&&b.hair>=0;if(p.visible)p.asset=p.id.replace('hair-0','hair-'+b.hair);}
  else if(p.id.startsWith('eyes-')){p.visible=!closed;p.asset=p.id.replace('eyes-0','eyes-'+b.eyes);}
  else if(p.id.startsWith('brows-')){p.visible=!closed;p.asset=p.id.replace('brows-0','brows-'+b.brows);}
  else if(p.id.startsWith('mouth-')){p.visible=!closed;p.asset='mouth-'+b.mouth;}
  // Same physical pin in local sprite units when variants have different dimensions.
  if(p.visible&&p.asset!==original.asset&&p.id!=='mace'){const a=catalog[original.asset].dest,n=catalog[p.asset].dest;if(catalog[p.asset].atlas==='illustrated-identity'){const j=BASE_RIG.parts[p.joint].pivot;p.pinX=(j[0]-n[0])/n[2];p.pinY=(j[1]-n[1])/n[3];}else{p.pinX*=a[2]/n[2];p.pinY*=a[3]/n[3];}}
  if(p.visible)out.push(p);
 }
 function add(asset){const a=catalog[asset],j=BASE_RIG.parts[a.joint].pivot,[x,y,w,h]=a.dest;
  out.push({id:asset,asset,joint:a.joint,x:0,y:0,pinX:(j[0]-x)/w,pinY:(j[1]-y)/h,rotation:0,scaleX:1,scaleY:1,mirrorX:false,mirrorY:false,opacity:1,layer:a.layer,visible:true});
 }
 if(!closed){if(b.beard>=0)add('beard-'+b.beard);if(b.mustache>=0)add('mustache-'+b.mustache);if(b.accessory!=='none')add(b.accessory);}
 return out.sort((a,b)=>a.layer-b.layer);
}

// Portrait editing ignores a closed helmet without changing the saved loadout.
export function portraitSelection(input){
 const s=normalizePersonalization(input);
 return {...s,bruiser:{...s.bruiser,model:'modular',headwear:'none',shield:'none'}};
}
export function identityColorKey(look){const b=normalizePersonalization({bruiser:look}).bruiser;return [b.hairColor,b.beardColor,b.skinColor,b.accessoryColor].join(':');}
