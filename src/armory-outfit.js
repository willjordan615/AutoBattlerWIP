import {weaponSkinItem,normalizeWeaponCosmetics,validWeaponCosmetics} from './armory-weapon-cosmetics.js?v=b3-626';
import {skinToneId,isSkinTone} from './armory-skin-tones.js?v=2026-12-20-population-rate-6122';
import {normalizePieceScales,validatePieceScales} from './armory-piece-scale.js?v=2026-12-20-population-rate-6122';
import {normalizeFace,validateFace,faceKey} from './armory-face-data.js?v=b3-621';
import {BODY_MODS,bodyModId} from './armory-body-mods.js?v=2026-12-20-population-rate-6122';
import {ARMORY} from './armory-data.js?v=b3-621';
import {normalizeEmotes,validateEmotes} from './armory-emotes.js?v=2026-12-20-population-rate-6122';
import {normalizeTeamTint} from './team-tints.js?v=tints622';
export const ARMORY_GROUPS=Object.freeze(['head','armor','outer']);
const byId=new Map(ARMORY.items.map(x=>[x.id,x]));
export const DEFAULT_OUTFIT=Object.freeze({head:'head-02',armor:'armor-02',outer:''});
export const ARMORY_STORAGE_KEY='ab.armory.preview.v1';
export const armoryItem=id=>byId.get(id)||weaponSkinItem(id);
export const ARMORY_NUDGE_LIMIT=24;
export const ARMORY_RANGED_WEAPONS=Object.freeze(['staff','bow']);
export const armoryRangedWeapon=value=>value?.weapon==='bow'?'bow':'staff';
export function setArmoryWeapon(value,weapon){const next={...value,weapon};if(weaponSkinItem(next.weaponSkin)?.kind!==weapon)delete next.weaponSkin;return normalizeOutfit(next);}
const bounded=n=>Number.isFinite(n)?Math.max(-ARMORY_NUDGE_LIMIT,Math.min(ARMORY_NUDGE_LIMIT,Math.round(n))):0;
export function outfitOffset(value,slot){
 const offset=value?.offsets?.[slot];
 return Array.isArray(offset)&&offset.length===2?[bounded(offset[0]),bounded(offset[1])]:[0,0];
}
export function nudgeOutfit(value,slot,dx=0,dy=0,{reset=false}={}){
 const next=normalizeOutfit(value);
 if(!ARMORY_GROUPS.includes(slot)||!next[slot])return next;
 const [x,y]=outfitOffset(next,slot);
 return normalizeOutfit({...next,offsets:{...next.offsets,[slot]:reset?[0,0]:[bounded(x+dx),bounded(y+dy)]}});
}
export function equipArmoryItem(value,slot,id){
 const next=normalizeOutfit(value);
 if(!ARMORY_GROUPS.includes(slot))return next;
 if(next[slot]!==id){next[slot]=id;if(next.offsets)delete next.offsets[slot];if(next.scales)delete next.scales[slot];}
 if(slot==='head'&&id&&armoryItem(next.outer)?.occupies.includes('head')){next.outer='';if(next.offsets)delete next.offsets.outer;if(next.scales)delete next.scales.outer;}
 return normalizeOutfit(next);
}
export function normalizeOutfit(value={}){
 const result={};
 for(const slot of ARMORY_GROUPS){
  const id=value?.[slot];
  result[slot]=typeof id==='string'&&byId.get(id)?.slot===slot?id:slot==='armor'?DEFAULT_OUTFIT.armor:'';
 }
 if(byId.get(result.outer)?.occupies.includes('head'))result.head='';
 const offsets={};for(const slot of ARMORY_GROUPS){if(!result[slot])continue;const p=outfitOffset(value,slot);if(p[0]||p[1])offsets[slot]=p;}
 if(Object.keys(offsets).length)result.offsets=offsets;
 if(value?.weapon==='bow')result.weapon='bow';
 Object.assign(result,normalizeWeaponCosmetics(value));
 const body=bodyModId(value);if(body!=='default')result.bodyMod=body;
 const skin=skinToneId(value);if(skin!=='original')result.skinTone=skin;
 const face=normalizeFace(value?.face);if(face)result.face=face;
 const scales=normalizePieceScales(value,result);if(scales)result.scales=scales;
 const emotes=normalizeEmotes(value?.emotes);if(emotes)result.emotes=emotes;
 return result;
}
export function outfitKey(value){const s=normalizeOutfit(value);return ARMORY_GROUPS.map(slot=>s[slot]+':'+outfitOffset(s,slot).join(',')).join(':')+'|'+armoryRangedWeapon(s)+'|'+(s.weaponSkin||'')+'|'+(s.shieldSkin||'')+'|'+bodyModId(s)+'|'+faceKey(s)+'|'+JSON.stringify(s.scales||null)+'|'+(bodyModId(s)==='default'?skinToneId(s):'original');}
export function readOutfit(storage){try{const raw=storage.getItem(ARMORY_STORAGE_KEY);return raw?normalizeOutfit(JSON.parse(raw)):null;}catch{return null;}}
export function saveOutfit(storage,value){try{storage.setItem(ARMORY_STORAGE_KEY,JSON.stringify(normalizeOutfit(value)));return true;}catch{return false;}}
// Wire input permits only catalog IDs and bounded integer cosmetic offsets, never stats or user text.
export function validateWireOutfit(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!ARMORY_GROUPS.includes(k)&&k!=='offsets'&&k!=='weapon'&&k!=='weaponSkin'&&k!=='shieldSkin'&&k!=='bodyMod'&&k!=='face'&&k!=='scales'&&k!=='skinTone'&&k!=='emotes'))return null;
 for(const slot of ARMORY_GROUPS){
  if(!Object.hasOwn(value,slot)||typeof value[slot]!=='string')return null;
  if(value[slot]===''&&slot!=='armor')continue;
  if(byId.get(value[slot])?.slot!==slot)return null;
 }
 if(Object.hasOwn(value,'emotes')&&!validateEmotes(value.emotes))return null;
 if(Object.hasOwn(value,'face')&&!validateFace(value.face))return null;
 if(Object.hasOwn(value,'skinTone')&&!isSkinTone(value.skinTone))return null;
 if(Object.hasOwn(value,'scales')&&!validatePieceScales(value))return null;
 if(Object.hasOwn(value,'bodyMod')&&!BODY_MODS.has(value.bodyMod))return null;
 if(Object.hasOwn(value,'weapon')&&!ARMORY_RANGED_WEAPONS.includes(value.weapon))return null;
 if(!validWeaponCosmetics(value))return null;
 if(Object.hasOwn(value,'offsets')){
  const offsets=value.offsets;if(!offsets||typeof offsets!=='object'||Array.isArray(offsets))return null;
  for(const [slot,p] of Object.entries(offsets))if(!ARMORY_GROUPS.includes(slot)||!value[slot]||!Array.isArray(p)||p.length!==2||!p.every(n=>Number.isInteger(n)&&Math.abs(n)<=ARMORY_NUDGE_LIMIT))return null;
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
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!ARMORY_CHASSIS.includes(k)&&k!=='tint'))return null;
 const result={};
 for(const type of ARMORY_CHASSIS){
  if(!Object.hasOwn(value,type))return null;
  const fit=validateWireOutfit(value[type]);if(!fit||type!=='ranged'&&Object.hasOwn(value[type],'weapon')||!validWeaponCosmetics(value[type],type))return null;result[type]=fit;
 }
 if(Object.hasOwn(value,'tint')){const tint=normalizeTeamTint(value.tint);if(!tint)return null;result.tint=tint;}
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
 return old?Object.fromEntries(ARMORY_CHASSIS.map(type=>{const fit={...old};if(type!=='ranged')delete fit.weapon;if(!validWeaponCosmetics(fit,type)){delete fit.weaponSkin;delete fit.shieldSkin;}return [type,fit];})):null;
}
export function saveArmoryProfile(storage,value){
 const clean=validateArmoryProfile(value);if(!clean)return false;
 try{storage.setItem(ARMORY_PROFILE_KEY,JSON.stringify(clean));return true;}catch{return false;}
}

// Online vanity is part of the illustrated presentation for every viewer.
// Classic remains a deliberate accessibility/performance fallback.
export function showArmoryOutfits(theme,mode,outfits){
 return theme==='armory'||theme==='standees';
}

export function setArmoryBody(value,id){return normalizeOutfit({...value,bodyMod:id});}

export function setPieceScale(value,slot,percent){const next=normalizeOutfit(value);if(!Object.hasOwn(next,slot)&&!next.face?.[slot]||!(next[slot]||next.face?.[slot]))return next;return normalizeOutfit({...next,scales:{...next.scales,[slot]:percent}});}

export function setSkinTone(value,id){return normalizeOutfit({...value,skinTone:id});}

// Presentation-only outfits for seats without a submitted Armory profile.
// Keep each seat's look stable across rounds, recruits, replays and clients.
// These are curated examples of the unrestricted catalog, not class locks.
const GENERATED_OUTFITS=Object.freeze({
 bruiser:[STARTER_OUTFITS.bruiser,{head:'head-06',armor:'armor-03',outer:'outer-07'},{head:'head-11',armor:'armor-08',outer:'outer-06'}],
 rogue:[STARTER_OUTFITS.rogue,{head:'head-16',armor:'armor-09',outer:'outer-09'},{head:'head-15',armor:'armor-14',outer:'outer-03'}],
 ranged:[STARTER_OUTFITS.ranged,{head:'head-13',armor:'armor-16',outer:'outer-15'},{head:'head-15',armor:'armor-14',outer:'',weapon:'bow'}]
});
export function generatedArmoryOutfit(seed,seat,type){
 if(!ARMORY_CHASSIS.includes(type)||!Number.isInteger(seat)||seat<0||seat>3)return null;
 let n=((Number(seed)||0)^Math.imul(seat+1,0x9e3779b1)^Math.imul(ARMORY_CHASSIS.indexOf(type)+1,0x85ebca6b))|0;
 n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);n=(n^(n>>>16))>>>0;
 const choices=GENERATED_OUTFITS[type];return normalizeOutfit(choices[n%choices.length]);
}
export function resolveArmoryOutfit(profiles,seed,seat,type){
 return outfitForChassis(profiles?.[seat],type)||generatedArmoryOutfit(seed,seat,type);
}
