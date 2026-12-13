import {scaledPieceDest,pieceScale} from './armory-piece-scale.js?v=2026-12-13-headwear-fit-612';
// Source-derived transparent personal cosmetics. Material tags are intentionally independent of team fabric.
export const FACE_SLOTS=Object.freeze(['hair','eyes','mouth','beard']);
export const FACE_COLORS=Object.freeze({hair:'#785237',eyes:'#765137',mouth:'#df858a',beard:'#785237'});
export const NATURAL_HAIR_COLORS=Object.freeze([
 ['Black','#161616'],['Soft black','#2a211c'],['Dark brown','#4a2f1f'],
 ['Brown','#785237'],['Light brown','#8a5a35'],['Dark blond','#a97a42'],
 ['Blond','#d3ad63'],['Pale blond','#ead28b'],['Auburn','#8a3b24'],
 ['Red','#b24a2a'],['Ginger','#c97a4a'],['Gray','#9c9892'],['White','#e9e6df']
].map(([name,color])=>Object.freeze({name,color})));
export const isNaturalHairSlot=slot=>slot==='hair'||slot==='beard';
export const FACE_ATLASES=Object.freeze({hair:[224,224],eyes:[144,144],mouth:[96,96],beard:[192,192],crew:[64,43]});
const RECTS={
hair:[[1,4,54,48],[57,5,54,45],[113,5,54,45],[169,6,54,43],[1,59,54,50],[57,59,54,50],[113,60,54,47],[169,61,54,46],[4,113,48,54],[57,114,54,52],[113,117,54,46],[174,113,43,54],[1,170,54,51],[57,173,54,46],[113,169,54,53],[173,173,45,50]],
eyes:[[1,6,34,23],[37,7,34,21],[73,9,34,17],[109,8,34,20],[1,43,34,21],[37,41,34,26],[73,44,34,20],[109,42,34,24],[1,79,34,21],[37,79,34,21],[73,77,34,25],[109,79,34,22],[1,116,34,19],[37,114,34,23],[73,118,34,16],[109,114,34,24]],
mouth:[[1,9,22,6],[25,7,22,9],[49,5,22,14],[73,5,22,13],[1,31,22,10],[25,32,22,8],[49,27,22,18],[73,28,22,15],[1,56,22,8],[25,57,22,6],[49,54,22,12],[75,49,18,22],[1,77,22,13],[25,77,22,14],[49,79,22,10],[73,80,22,8]],
beard:[[1,7,46,33],[49,7,46,33],[97,6,46,36],[145,5,46,38],[3,49,41,46],[53,49,38,46],[97,54,46,35],[145,54,46,35],[1,101,46,38],[49,112,46,16],[97,110,46,19],[145,107,46,26],[1,152,46,32],[49,154,46,27],[97,150,46,36],[145,152,46,31]]};
const NAMES={
hair:['Short textured','Side swept','Tousled','Straight fringe','Wild spikes','Pompadour','Swept back','Bob','Long straight','Long wavy','Ponytail','Side braid','High bun','Curly','Mohawk','Twin braids'],
eyes:['Bright','Determined','Calm','Fierce','Focused','Wide','Cheerful','Skeptical','Sleepy','Unimpressed','Surprised','Worried','Bold','Sparkle','Squeezed shut','Arcane'],
mouth:['Neutral','Smile','Laugh','Toothy grin','Smirk','Confident','Shout','Open smile','Frown','Uneasy','Clenched','Surprise','Grimace','Fanged grin','Wry smile','Pout'],
beard:['Stubble','Short full beard','Squared beard','Bushy beard','Long pointed beard','Braided beard','Chinstrap','Small goatee','Van Dyke','Classic mustache','Handlebar','Walrus','Full sideburns','Short sideburns','Imperial goatee','Rugged beard']};
const HAIR_DEST=[[45,4,148,130],[45,4,148,123],[43,3,150,126],[45,0,148,119],[38,-3,155,143],[42,3,151,139],[42,3,151,131],[43,6,150,128],[49,6,144,161],[39,4,154,148],[16,-3,181,154],[48,4,145,184],[26,-12,171,161],[38,4,155,133],[32,-6,161,159],[40,15,156,169]];
// Far-side locks/tails retain original pixels behind the scalp and face.
// The complementary front remains above the head. No skin masks or atlas edits.
export const HAIR_REAR=Object.freeze({
 'hair-01':[[[.89,.47],[1,.43],[1,1],[.82,1],[.84,.72]]],
 'hair-02':[[[.87,.41],[1,.39],[1,1],[.81,1],[.82,.68]]],
 'hair-03':[[[.87,.46],[1,.40],[1,1],[.81,1],[.82,.70]]],
 'hair-04':[[[.89,.60],[1,.55],[1,1],[.80,1],[.85,.77]]],
 'hair-06':[[[.87,.37],[1,.35],[1,1],[.79,1],[.82,.68]]],
 'hair-07':[[[.89,.47],[1,.40],[1,1],[.82,1],[.85,.70]]],
 'hair-08':[[[.85,.39],[1,.38],[1,1],[.77,1],[.80,.66]]],
 'hair-09':[[[.81,.34],[1,.30],[1,1],[.73,1],[.76,.65]]],
 'hair-10':[[[.75,.30],[1,.28],[1,1],[.69,1],[.71,.64]]],
 'hair-11':[[[0,0],[.35,0],[.40,.29],[.34,.49],[.30,1],[0,1]],[[.88,.38],[1,.36],[1,1],[.80,1],[.84,.70]]],
 'hair-12':[[[.87,.32],[1,.30],[1,1],[.79,1],[.82,.62]]],
 'hair-13':[[[.89,.39],[1,.35],[1,1],[.80,1],[.85,.65]]],
 'hair-14':[[[.86,.40],[1,.36],[1,1],[.79,1],[.82,.69]]],
 'hair-15':[[[.91,.46],[1,.40],[1,1],[.85,1],[.87,.72]]],
 'hair-16':[[[.78,.29],[1,.28],[1,1],[.71,1],[.75,.62]]]
});
const BEARD_WIDTH=[100,100,100,110,110,105,94,90,61,49,49,51,105,100,59,101];
function dest(slot,i,rect){
 const [, ,sw,sh]=rect;
 if(slot==='hair')return HAIR_DEST[i];
 if(slot==='eyes')return [132,72,43,Math.round(43*sh/sw)];
 if(slot==='mouth'){const w=i===11?10:20;return [158-Math.floor(w/2),108,w,Math.round(w*sh/sw)];}
 const w=BEARD_WIDTH[i],small=[8,9,10,11,14].includes(i),h=Math.round(w*sh/sw*(small?1:.80));
 return [small?158-Math.floor(w/2):184-w,small?104:88,w,h];
}
const items=FACE_SLOTS.flatMap(slot=>RECTS[slot].map((rect,i)=>Object.freeze({id:slot+'-'+String(i+1).padStart(2,'0'),slot,atlas:slot,name:NAMES[slot][i],rect,dest:dest(slot,i,rect)})));
items.push(Object.freeze({id:'hair-17',slot:'hair',atlas:'crew',name:'Crew cut',rect:[0,0,64,43],dest:[61,17,131,89]}));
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
const OPEN_HAIR=new Set(['head-03','head-04','head-09','head-15']);
// Closed coverings occlude facial hair by their actual alpha. Open hats and bare
// heads retain the independent foreground beard; saved selections are unchanged.
export function beardBehindHeadwear(value){
 return ['outer-01','outer-02'].includes(value?.outer)||!!value?.head&&!OPEN_HAIR.has(value.head);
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
  if(layer==='rear'&&slot!=='hair'||layer==='under'&&foreground||layer==='over'&&!foreground)return [];
  if(!faceSlotVisible(value,slot))return [];
  const item=faceItem(f[slot]);if(!item)return [];
  const [dx,dy]=faceOffset(value,slot);let [x,y,w,h]=item.dest;
  if(item.id==='beard-04'&&value?.head==='head-01'&&!['outer-01','outer-02'].includes(value?.outer)){x+=18;y+=3;w-=18;h=Math.round(h*.86);}
  const rear=slot==='hair'?HAIR_REAR[item.id]:null;
  if(layer==='rear'&&!rear)return [];
  return [{...item,dest:scaledPieceDest([x,y,w,h],pieceScale(value,slot),[dx,dy]),...(layer==='rear'?{clip:rear}:layer==='under'&&rear?{exclude:rear}:{})}];
 });
}
