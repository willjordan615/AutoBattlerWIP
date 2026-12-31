import {scaledPieceDest,pieceScale} from './armory-piece-scale.js?v=2026-12-20-population-rate-6122';
// Original illustrated transparent raster personal cosmetics. Material tags are intentionally independent of team fabric.
export const FACE_SLOTS=Object.freeze(['hair','eyes','mouth','beard']);
export const FACE_COLORS=Object.freeze({hair:'#785237',eyes:'#765137',mouth:'#df858a',beard:'#785237'});
export const NATURAL_HAIR_COLORS=Object.freeze([
 ['Black','#161616'],['Soft black','#2a211c'],['Dark brown','#4a2f1f'],
 ['Brown','#785237'],['Light brown','#8a5a35'],['Dark blond','#a97a42'],
 ['Blond','#d3ad63'],['Pale blond','#ead28b'],['Auburn','#8a3b24'],
 ['Red','#b24a2a'],['Ginger','#c97a4a'],['Gray','#9c9892'],['White','#e9e6df']
].map(([name,color])=>Object.freeze({name,color})));
export const isNaturalHairSlot=slot=>slot==='hair'||slot==='beard';
export const FACE_ATLAS_EXT='webp';
export const FACE_ATLASES=Object.freeze({"hair":[1246,1206],"eyes":[398,258],"mouth":[302,178],"beard":[678,608],"crew":[282,254]});
const RECTS={"hair":[[2,2,282,250],[288,2,282,254],[574,2,290,252],[868,2,276,232],[2,260,294,276],[300,260,280,290],[584,260,290,254],[878,260,296,238],[2,554,284,302],[290,554,318,322],[612,554,330,234],[946,554,296,328],[2,886,302,298],[308,886,286,246],[598,886,296,296],[898,886,282,316]],"eyes":[[2,2,86,52],[92,2,96,52],[192,2,94,42],[290,2,98,52],[2,58,96,48],[102,58,90,60],[196,58,94,34],[294,58,94,52],[2,122,94,32],[100,122,96,36],[200,122,94,68],[298,122,96,52],[2,194,96,56],[102,194,94,60],[200,194,94,42],[298,194,94,56]],"mouth":[[2,2,60,20],[66,2,72,32],[142,2,76,40],[222,2,76,36],[2,46,68,28],[74,46,72,32],[150,46,72,52],[226,46,72,44],[2,102,68,24],[74,102,64,24],[142,102,72,32],[218,102,52,32],[2,138,68,32],[74,138,72,36],[150,138,68,32],[222,138,48,24]],"beard":[[2,2,158,94],[164,2,166,106],[334,2,166,108],[504,2,170,130],[2,136,162,182],[168,136,164,206],[336,136,162,100],[502,136,88,82],[2,346,100,112],[106,346,100,34],[210,346,112,42],[326,346,104,58],[2,462,160,104],[166,462,158,80],[328,462,112,128],[444,462,170,142]]};
const NAMES={
hair:['Short textured','Side swept','Tousled','Straight fringe','Wild spikes','Pompadour','Swept back','Bob','Long straight','Long wavy','Ponytail','Side braid','High bun','Curly','Mohawk','Twin braids'],
eyes:['Bright','Determined','Calm','Fierce','Focused','Wide','Cheerful','Skeptical','Sleepy','Unimpressed','Surprised','Worried','Bold','Sparkle','Squeezed shut','Arcane'],
mouth:['Neutral','Smile','Laugh','Toothy grin','Smirk','Confident','Shout','Open smile','Frown','Uneasy','Clenched','Surprise','Grimace','Fanged grin','Wry smile','Pout'],
beard:['Stubble','Short full beard','Squared beard','Bushy beard','Long pointed beard','Braided beard','Chinstrap','Small goatee','Van Dyke','Classic mustache','Handlebar','Walrus','Full sideburns','Short sideburns','Imperial goatee','Rugged beard']};
// Illustrated raster portraits are anchored directly in the shared head rig.
const FACE_DEST={"hair":[[59,3,141,125],[58,1,141,127],[56,1,145,126],[59,10,138,116],[50,-10,147,138],[59,-15,140,145],[51,3,145,127],[50,7,148,119],[57,8,142,151],[43,3,159,161],[33,9,165,117],[48,4,148,164],[48,-21,151,149],[54,1,143,123],[50,-16,148,148],[56,9,141,158]],"eyes":[[141,71,43,26],[138,69,48,26],[139,71,47,21],[137,68,49,26],[138,70,48,24],[140,68,45,30],[139,74,47,17],[139,70,47,26],[139,73,47,16],[138,72,48,18],[139,65,47,34],[138,68,48,26],[138,69,48,28],[139,67,47,30],[139,70,47,21],[139,68,47,28]],"mouth":[[152,107,15,5],[151,106,18,8],[150,105,19,10],[150,105,19,9],[151,106,17,7],[151,106,18,8],[151,103,18,13],[151,104,18,11],[151,107,17,6],[152,107,16,6],[151,106,18,8],[153,106,13,8],[151,106,17,8],[151,105,18,9],[151,106,17,8],[154,107,12,6]],"beard":[[111,83,79,47],[109,82,83,53],[109,82,83,54],[108,82,85,65],[110,82,81,91],[110,82,82,103],[111,82,81,50],[139,97,44,41],[133,96,50,56],[135,98,50,17],[132,95,56,21],[135,97,52,29],[110,82,80,52],[110,82,79,40],[131,93,56,64],[108,82,85,71]]};
function dest(slot,i){return FACE_DEST[slot][i];}
const items=FACE_SLOTS.flatMap(slot=>RECTS[slot].map((rect,i)=>Object.freeze({id:slot+'-'+String(i+1).padStart(2,'0'),slot,atlas:slot,name:NAMES[slot][i],rect,dest:dest(slot,i,rect)})));
items.push(Object.freeze({id:'hair-17',slot:'hair',atlas:'crew',name:'Crew cut',rect:[2,2,276,248],dest:[59,6,138,124]}));
export const FACE_ITEMS=Object.freeze(items);
const byId=new Map(items.map(x=>[x.id,x]));
export const faceItem=id=>byId.get(id);
const isRecord=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
const limit=24;
const bound=v=>Number.isFinite(v)?Math.max(-limit,Math.min(limit,Math.round(v))):0;
// Normalize legacy unrestricted colors to the nearest natural swatch instead of discarding saved outfits.
export function naturalHairColor(value){
 const c=hex(value)?value.toLowerCase():FACE_COLORS.hair;
 const exact=NATURAL_HAIR_COLORS.find(p=>p.color===c);if(exact)return exact;
 const rgb=v=>[1,3,5].map(i=>parseInt(v.slice(i,i+2),16)),target=rgb(c);
 const distance=p=>rgb(p.color).reduce((sum,n,i)=>sum+(n-target[i])**2,0);
 return NATURAL_HAIR_COLORS.reduce((a,b)=>distance(b)<distance(a)?b:a);
}
export function cycleHairColor(value,step){
 const i=NATURAL_HAIR_COLORS.indexOf(naturalHairColor(value)),n=NATURAL_HAIR_COLORS.length;
 return NATURAL_HAIR_COLORS[(i+(step<0?-1:1)+n)%n];
}
export function faceColor(value,slot){
 const c=value?.face?.colors?.[slot];
 return isNaturalHairSlot(slot)?naturalHairColor(c).color:hex(c)?c.toLowerCase():FACE_COLORS[slot];
}
export function faceOffset(value,slot){const p=value?.face?.offsets?.[slot];return Array.isArray(p)&&p.length===2?p.map(bound):[0,0];}
export function normalizeFace(value){
 if(!isRecord(value))return null;
 const result={},colors={},offsets={};
 for(const slot of FACE_SLOTS){
  if(faceItem(value[slot])?.slot===slot)result[slot]=value[slot];
  if(hex(value.colors?.[slot])){const color=faceColor({face:value},slot);if(color!==FACE_COLORS[slot])colors[slot]=color;}
  if(result[slot]){const p=faceOffset({face:value},slot);if(p[0]||p[1])offsets[slot]=p;}
 }
 if(Object.keys(colors).length)result.colors=colors;
 if(Object.keys(offsets).length)result.offsets=offsets;
 return Object.keys(result).length?result:null;
}
export function validateFace(value){
 if(!isRecord(value)||Object.keys(value).some(k=>!FACE_SLOTS.includes(k)&&k!=='colors'&&k!=='offsets'))return false;
 for(const slot of FACE_SLOTS)if(Object.hasOwn(value,slot)&&faceItem(value[slot])?.slot!==slot)return false;
 if(Object.hasOwn(value,'colors')&&(!isRecord(value.colors)||Object.entries(value.colors).some(([k,v])=>!FACE_SLOTS.includes(k)||!hex(v))))return false;
 if(Object.hasOwn(value,'offsets')&&(!isRecord(value.offsets)||Object.entries(value.offsets).some(([k,v])=>!FACE_SLOTS.includes(k)||!value[k]||!Array.isArray(v)||v.length!==2||!v.every(n=>Number.isInteger(n)&&Math.abs(n)<=limit))))return false;
 return true;
}
export function updateFace(value,slot,patch){
 if(!FACE_SLOTS.includes(slot))return normalizeFace(value?.face);
 const face={...value?.face,colors:{...value?.face?.colors},offsets:{...value?.face?.offsets}};
 if(Object.hasOwn(patch,'id')){if(face[slot]!==patch.id)delete face.offsets[slot];if(faceItem(patch.id)?.slot===slot)face[slot]=patch.id;else delete face[slot];}
 if(hex(patch.color))face.colors[slot]=patch.color;
 if(patch.offset&&face[slot])face.offsets[slot]=patch.offset;
 return normalizeFace(face);
}
export const faceKey=value=>JSON.stringify(normalizeFace(value?.face)||null);
const OPEN_HAIR=new Set(['head-03','head-04','head-09','head-15','head-18','head-20','head-21','head-22','head-26','head-30','head-32','head-34','head-35','head-38','head-39','head-40','head-44','head-46','head-49','head-50','head-52','head-53','head-55','head-57','head-58','head-60','head-61','head-62','head-63','head-65']);
// Closed coverings occlude facial hair by their actual alpha. Open hats and bare
// heads retain the independent foreground beard; saved selections are unchanged.
export function beardBehindHeadwear(value){
 // Masks and chin-tied headwear may show hair but still occlude facial hair.
 return ['outer-01','outer-02'].includes(value?.outer)||!!value?.head&&(['head-35','head-55','head-57','head-60'].includes(value.head)||!OPEN_HAIR.has(value.head));
}
export function faceSlotVisible(value,slot){
 if(value?.bodyMod&&value.bodyMod!=='default')return false;
 const combined=['outer-01','outer-02'].includes(value?.outer);
 if(slot==='hair')return !combined&&(!value?.head||OPEN_HAIR.has(value.head));
 // Eyes and mouth sit underneath the actual alpha silhouette of headwear.
 // Facial hair under closed headwear is occluded by the foreground covering.
 return true;
}
export function faceParts(value,layer='all'){
 const f=normalizeFace(value?.face);if(!f||value?.bodyMod&&value.bodyMod!=='default')return [];
 return ['eyes','mouth','hair','beard'].flatMap(slot=>{
  const foreground=slot==='beard'&&!beardBehindHeadwear(value);
  if(layer==='under'&&foreground||layer==='over'&&!foreground)return [];
  if(!faceSlotVisible(value,slot))return [];
  const item=faceItem(f[slot]);if(!item)return [];
  const [dx,dy]=faceOffset(value,slot);let [x,y,w,h]=item.dest;
  if(item.id==='beard-04'&&value?.head==='head-01'&&!['outer-01','outer-02'].includes(value?.outer)){x+=18;y+=3;w-=18;h=Math.round(h*.86);}
  return [{...item,dest:scaledPieceDest([x,y,w,h],pieceScale(value,slot),[dx,dy])}];
 });
}
