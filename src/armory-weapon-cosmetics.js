// Catalog of cosmetic held equipment. These IDs change presentation only.
import {WEAPON_SKINS} from './armory-weapon-data.js?v=b3-626';
export {WEAPON_SKINS};
const byId=new Map(WEAPON_SKINS.map(e=>[e.id,e]));
export const weaponSkinItem=id=>byId.get(id);
export const primaryWeapon=(type,value)=>type==='bruiser'?'sword':type==='rogue'?'dagger':type==='ranged'?(value?.weapon==='bow'?'bow':'staff'):null;
export function compatibleWeaponSkin(id,kind){return !!id&&byId.get(id)?.kind===kind;}
export function weaponSkinId(value,kind){
 const id=kind==='shield'?value?.shieldSkin:value?.weaponSkin;
 return compatibleWeaponSkin(id,kind)?id:'';
}
export function normalizeWeaponCosmetics(value){
 const result={},p=byId.get(value?.weaponSkin),s=byId.get(value?.shieldSkin);
 if(p&&p.kind!=='shield'&&(value?.weapon==='bow'?p.kind==='bow':p.kind!=='bow'))result.weaponSkin=p.id;
 if(s?.kind==='shield')result.shieldSkin=s.id;
 return result;
}
export function validWeaponCosmetics(value,type){
 const result=normalizeWeaponCosmetics(value);
 for(const k of ['weaponSkin','shieldSkin'])if(Object.hasOwn(value,k)&&value[k]!==result[k])return false;
 if(type&&result.weaponSkin&&!compatibleWeaponSkin(result.weaponSkin,primaryWeapon(type,value)))return false;
 if(type&&type!=='bruiser'&&result.shieldSkin)return false;
 return true;
}
export function equipWeaponCosmetic(value,kind,id){
 if(id&&!compatibleWeaponSkin(id,kind))return value;
 const key=kind==='shield'?'shieldSkin':'weaponSkin',next={...value};
 if(id)next[key]=id;else delete next[key];
 return next;
}
