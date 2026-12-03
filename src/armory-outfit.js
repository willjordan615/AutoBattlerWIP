import {ARMORY} from './armory-data.js?v=2026-12-03-armory-5338';
export const ARMORY_GROUPS=Object.freeze(['head','armor','outer']);
const byId=new Map(ARMORY.items.map(x=>[x.id,x]));
export const DEFAULT_OUTFIT=Object.freeze({head:'head-02',armor:'armor-02',outer:''});
export const ARMORY_STORAGE_KEY='ab.armory.preview.v1';
export const armoryItem=id=>byId.get(id);
export function normalizeOutfit(value={}){
 const result={};
 for(const slot of ARMORY_GROUPS){
  const id=value?.[slot];
  result[slot]=typeof id==='string'&&byId.get(id)?.slot===slot?id:slot==='armor'?DEFAULT_OUTFIT.armor:'';
 }
 if(byId.get(result.outer)?.occupies.includes('head'))result.head='';
 return result;
}
export function outfitKey(value){const s=normalizeOutfit(value);return ARMORY_GROUPS.map(slot=>s[slot]).join(':');}
export function readOutfit(storage){try{const raw=storage.getItem(ARMORY_STORAGE_KEY);return raw?normalizeOutfit(JSON.parse(raw)):null;}catch{return null;}}
export function saveOutfit(storage,value){try{storage.setItem(ARMORY_STORAGE_KEY,JSON.stringify(normalizeOutfit(value)));return true;}catch{return false;}}
// Wire input is intentionally tiny and contains only catalog IDs, never stats or user text.
export function validateWireOutfit(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==ARMORY_GROUPS.length)return null;
 for(const slot of ARMORY_GROUPS){
  if(!Object.hasOwn(value,slot)||typeof value[slot]!=='string')return null;
  if(value[slot]===''&&slot!=='armor')continue;
  if(byId.get(value[slot])?.slot!==slot)return null;
 }
 return normalizeOutfit(value);
}
