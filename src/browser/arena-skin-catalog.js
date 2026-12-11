import glassmire from './arena-skin-glassmire.js?v=arena-skin-stage-4';
// Data-only registry: add a manifest here, not a renderer per collection.
import infernalFoundry from './arena-skin-infernal-foundry.js?v=arena-skin-stage-4';
import kagiFort from './arena-skin-kagi-fort.js?v=arena-skin-stage-4';
export const ARENA_SKINS=Object.freeze([glassmire,infernalFoundry,kagiFort]);
const ID=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const number=(x)=>typeof x==='number'&&Number.isFinite(x);
const rect=(a)=>Array.isArray(a)&&a.length===4&&a.every(number)&&a[2]>0&&a[3]>0;
const range=(a,lo,hi)=>number(a)&&a>=lo&&a<=hi;
const color=(v)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
const xy=(a)=>Array.isArray(a)&&a.length===2&&a.every(number);
function need(ok,message){if(!ok)throw new Error('Arena skin: '+message);}
export function validateSkin(m){
 need(m?.schema===1&&ID.test(m.id)&&m.id!=='courtyard'&&typeof m.label==='string','invalid identity');
 need(m.assetDirectory==='glassmire'||/^arena-skins\/[a-z0-9-]+$/.test(m.assetDirectory),'invalid asset directory');
 need(m.geometry?.field?.join(',')==='720,520'&&m.geometry?.headroom===112&&m.geometry?.playable?.join(',')==='20,20,680,480','incompatible geometry');
 need(m.assets&&Object.keys(m.assets).length>0&&Object.keys(m.assets).length<=96,'asset budget');
 for(const [id,file] of Object.entries(m.assets))need(ID.test(id)&&/^[a-z0-9-]+\.webp$/.test(file),'invalid asset '+id);
 const asset=id=>need(Object.hasOwn(m.assets,id),'missing asset '+id);
 function layer(l,depth=0){
  need(l&&depth<=2,'invalid layer');
  if(l.mode==='parts'){need(Array.isArray(l.parts)&&l.parts.length>0&&l.parts.length<=64,'invalid part count');for(const p of l.parts)layer(p,depth+1);return;}
  need(['image','tile'].includes(l.mode)&&rect(l.rect),'invalid layer rectangle');asset(l.asset);
  if(l.mode==='tile')need(range(l.tileWidth,8,720),'invalid tile width');
  if(l.crop)need(rect(l.crop)&&l.crop[0]>=0&&l.crop[1]>=0&&l.crop[0]+l.crop[2]<=1.000001&&l.crop[1]+l.crop[3]<=1.000001&&l.mode==='image','invalid normalized crop');
 }
 const slots=m.slots;
 need(slots&&Object.keys(slots).length<=16,'invalid slots');
 for(const [key,s] of Object.entries(slots)){
  need(/^[a-z][a-zA-Z0-9]*$/.test(key)&&key!=='skin'&&typeof s.label==='string'&&Array.isArray(s.values)&&s.values.length>0&&s.values.length<=32&&new Set(s.values).size===s.values.length&&s.values.every(v=>ID.test(v))&&s.values.includes(s.default),'invalid slot '+key);
 }
 for(const key of ['floor','wall','obstacle'])need(Object.hasOwn(slots,key),'missing slot '+key);
 for(const key of ['floor','wall'])for(const v of slots[key].values)layer(m[key]?.[v]);
 layer(m.perimeter);
 const o=m.obstacle;need(o&&range(o.tileWidth,8,720)&&color(o.color)&&color(o.stroke)&&/^\d{1,3},\d{1,3},\d{1,3}$/.test(o.shade),'invalid obstacle recipe');
 for(const id of [o.surface,o.top,o.trim])asset(id);
 for(const v of slots.obstacle.values)asset(o.insets?.[v]);
 for(const a of [o.topCrop,o.insetCrop])need(rect(a)&&a[0]>=0&&a[1]>=0&&a[0]+a[2]<=1.000001&&a[1]+a[3]<=1.000001,'invalid obstacle crop');
 need(Array.isArray(m.placements)&&m.placements.length<=16,'placement budget');
 for(const p of m.placements){
  need(Object.hasOwn(slots,p.slot)&&range(p.x,0,720)&&range(p.bottom,-112,20)&&range(p.height,4,112),'invalid prop placement');
  for(const id of slots[p.slot].values)if(id!=='none'){asset(id);need(Object.hasOwn(m.props,id),'missing prop behavior '+id);}
 }
 for(const [id,p] of Object.entries(m.props||{})){
  asset(id);
  if(p.motion)need(['hanging','plant'].includes(p.motion.kind)&&range(p.motion.amplitude,0,10)&&range(p.motion.reactivity,0,10),'invalid motion '+id);
  if(p.light){const l=p.light;need(xy(l.anchor)&&l.anchor.every(v=>range(v,0,1))&&color(l.color)&&xy(l.wallRadius)&&xy(l.floorRadius)&&[...l.wallRadius,...l.floorRadius].every(v=>range(v,4,180))&&[l.wallAlpha,l.floorAlpha,l.coreAlpha].every(v=>range(v,0,.8))&&range(l.coreRadius,1,30),'invalid light '+id);}
  if(p.reflect){const l=p.reflect;need(xy(l.anchor)&&l.anchor.every(v=>range(v,0,1))&&color(l.color)&&range(l.radius,1,30)&&range(l.alpha,0,.8),'invalid reflection '+id);}
 }
 if(m.ambient){const a=m.ambient;need(color(a.color)&&range(a.count,0,16)&&range(a.highCount,a.count,24)&&range(a.alpha,0,.4)&&rect(a.bounds),'invalid ambient');}
 return m;
}
export function makeArenaCatalog(manifests=ARENA_SKINS){
 const list=manifests.map(validateSkin),byId=new Map(list.map(m=>[m.id,m]));
 need(byId.size===list.length&&list.length>0,'duplicate or empty registry');
 return {list,byId,defaultId:list[0].id};
}
export function normalizeSkinSelection(v,catalog){
 const skin=v?.skin==='courtyard'||catalog.byId.has(v?.skin)?v.skin:catalog.defaultId;
 const m=catalog.byId.get(skin)||catalog.byId.get(catalog.defaultId);
 return {skin,...Object.fromEntries(Object.entries(m.slots).map(([k,s])=>[k,s.values.includes(v?.[k])?v[k]:s.default]))};
}
