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

export const ARMORY_CHASSIS=Object.freeze(['bruiser','rogue','ranged']);
export const ARMORY_PROFILE_KEY='ab.armory.outfits.v2';
export const STARTER_OUTFITS=Object.freeze({
 bruiser:Object.freeze({head:'head-01',armor:'armor-01',outer:''}),
 rogue:DEFAULT_OUTFIT,
 ranged:Object.freeze({head:'head-03',armor:'armor-12',outer:''})
});
export function validateArmoryProfile(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==3)return null;
 const result={};
 for(const type of ARMORY_CHASSIS){
  if(!Object.hasOwn(value,type))return null;
  const fit=validateWireOutfit(value[type]);if(!fit)return null;result[type]=fit;
 }
 return result;
}
// Accept earlier clients and existing live matches as well as three-spec profiles.
export function validateSeatOutfits(value){return validateArmoryProfile(value)||validateWireOutfit(value);}
export function outfitForChassis(value,type){
 if(!ARMORY_CHASSIS.includes(type)||!value)return null;
 return Object.hasOwn(value,type)?value[type]:validateWireOutfit(value);
}
export function defaultArmoryProfile(){return Object.fromEntries(ARMORY_CHASSIS.map(type=>[type,{...STARTER_OUTFITS[type]}]));}
export function readArmoryProfile(storage){
 try{
  const raw=storage.getItem(ARMORY_PROFILE_KEY);
  if(raw){const profile=validateArmoryProfile(JSON.parse(raw));if(profile)return profile;}
 }catch{}
 const old=readOutfit(storage);
 return old?Object.fromEntries(ARMORY_CHASSIS.map(type=>[type,{...old}])):null;
}
export function saveArmoryProfile(storage,value){
 const clean=validateArmoryProfile(value);if(!clean)return false;
 try{storage.setItem(ARMORY_PROFILE_KEY,JSON.stringify(clean));return true;}catch{return false;}
}
