import {WEAPON_SKINS} from './armory-weapon-cosmetics.js?v=b3-626';
// Stable gear identifiers. Facial features, bodies, voices and fit controls stay free.
import {ARMORY} from './armory-data.js?v=portrait-fit-644';
export const prices=Object.freeze(Object.fromEntries([...ARMORY.items,...WEAPON_SKINS].map(({id,price})=>{
 const n=Number(id.split('-')[1]);
 return [id,price??(n<=4||id==='armor-12'?0:n<=8?500:n<=12?1500:3000)];
})));
export function lockedGear(profile,owned){
 if(!profile)return [];
 const fits=profile.bruiser?[profile.bruiser,profile.rogue,profile.ranged]:[profile];
 return [...new Set(fits.flatMap(f=>[f.head,f.armor,f.outer,f.weaponSkin,f.shieldSkin]))].filter(id=>prices[id]>0&&!owned.includes(id));
}
