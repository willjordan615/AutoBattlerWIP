// Stable gear identifiers. Facial features, bodies, voices and fit controls stay free.
import {ARMORY} from './armory-data.js?v=2026-12-20-population-rate-6122';
export const prices=Object.freeze(Object.fromEntries(ARMORY.items.map(({id})=>{
 const n=Number(id.split('-')[1]);
 return [id,n<=4||id==='armor-12'?0:n<=8?500:n<=12?1500:3000];
})));
export function lockedGear(profile,owned){
 if(!profile)return [];
 const fits=profile.bruiser?Object.values(profile):[profile];
 return [...new Set(fits.flatMap(f=>[f.head,f.armor,f.outer]))].filter(id=>prices[id]>0&&!owned.includes(id));
}
