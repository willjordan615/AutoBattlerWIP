// Device-local appearance data. No engine, network or gameplay dependency.
import {BASE_RIG,ASSET_CATALOG} from './modular-bruiser-data.js?v=2026-12-02-mace-5330';
import {BRUISER_PLACEMENTS,BRUISER_EQUIPMENT_PLACEMENTS} from './modular-bruiser-placements.js?v=2026-12-02-mace-5330';
export const PERSONALIZATION_KEY='autobattler.personalization.v1';
export const IDENTITY_PALETTES=Object.freeze({hairColor:['natural','black','brown','auburn','blond','silver'],beardColor:['natural','match','black','brown','auburn','blond','silver'],skinColor:['natural','fair','warm','tan','deep'],accessoryColor:['natural','crimson','forest','violet','ivory']});
export const DEFAULT_BRUISER=Object.freeze({hairColor:'natural',beardColor:'natural',skinColor:'natural',accessoryColor:'natural',accessory:'none',model:'original',hair:0,eyes:0,brows:0,mouth:0,beard:-1,mustache:-1,headwear:'none',cape:true,shield:'shield',implement:'sword'});
export const DEFAULT_ROGUE_AVATAR=Object.freeze({model:'original',armor:0,cape:true,hair:0,eyes:0,brows:0,mouth:0,beard:-1,mustache:-1,accessory:'none',hairColor:'natural',beardColor:'natural',skinColor:'natural',accessoryColor:'natural'});
export const DEFAULT_PERSONALIZATION=Object.freeze({bruiser:DEFAULT_BRUISER,rogue:-1,ranged:-1,rogueAvatar:DEFAULT_ROGUE_AVATAR});
const choose=(value,allowed,def)=>allowed.includes(value)?value:def;
const integer=(value,min,max,def)=>Number.isInteger(value)&&value>=min&&value<=max?value:def;
export function normalizeRogueAvatar(input){const a=input||{},r=DEFAULT_ROGUE_AVATAR;return {...r,model:choose(a.model,['original','modular'],r.model),armor:integer(a.armor,0,1,r.armor),cape:a.cape!==false,hair:integer(a.hair,-1,5,r.hair),eyes:integer(a.eyes,0,5,r.eyes),brows:integer(a.brows,0,5,r.brows),mouth:integer(a.mouth,0,4,r.mouth),beard:integer(a.beard,-1,3,r.beard),mustache:integer(a.mustache,-1,3,r.mustache),accessory:choose(a.accessory,['none','headband-0','circlet-0','laurel-0'],r.accessory),hairColor:choose(a.hairColor,IDENTITY_PALETTES.hairColor,r.hairColor),beardColor:choose(a.beardColor,IDENTITY_PALETTES.beardColor,r.beardColor),skinColor:choose(a.skinColor,IDENTITY_PALETTES.skinColor,r.skinColor),accessoryColor:choose(a.accessoryColor,IDENTITY_PALETTES.accessoryColor,r.accessoryColor)};}
export function normalizePersonalization(input){
 const b=input?.bruiser||{},legacyAccessory=['headband-0','circlet-0'].includes(b.headwear)?b.headwear:null;
 return {bruiser:{model:choose(b.model,['original','modular'],'original'),hair:integer(b.hair,-1,5,0),eyes:integer(b.eyes,0,5,0),brows:integer(b.brows,0,5,0),mouth:integer(b.mouth,0,4,0),beard:integer(b.beard,-1,3,-1),mustache:integer(b.mustache,-1,3,-1),headwear:choose(b.headwear,['none','helmet'],'none'),accessory:legacyAccessory||choose(b.accessory,['none','headband-0','circlet-0','laurel-0'],'none'),hairColor:choose(b.hairColor,IDENTITY_PALETTES.hairColor,'natural'),beardColor:choose(b.beardColor,IDENTITY_PALETTES.beardColor,'natural'),skinColor:choose(b.skinColor,IDENTITY_PALETTES.skinColor,'natural'),accessoryColor:choose(b.accessoryColor,IDENTITY_PALETTES.accessoryColor,'natural'),cape:b.cape!==false,shield:choose(b.shield,['shield','roundShield','none'],'shield'),implement:choose(b.implement,['sword','mace'],'sword')},rogue:integer(input?.rogue,-1,1,-1),ranged:integer(input?.ranged,-1,3,-1),rogueAvatar:normalizeRogueAvatar(input?.rogueAvatar)};
}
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
export function portraitSelection(input,type='bruiser'){
 const s=normalizePersonalization(input);
 if(type==='rogue')return {...s,rogueAvatar:{...s.rogueAvatar,model:'modular'}};
 return {...s,bruiser:{...s.bruiser,model:'modular',headwear:'none',shield:'none'}};
}
export function identityColorKey(look){const b=normalizePersonalization({bruiser:look}).bruiser;return [b.hairColor,b.beardColor,b.skinColor,b.accessoryColor].join(':');}
