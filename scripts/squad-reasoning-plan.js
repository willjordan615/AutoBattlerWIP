// Harness-only live reasoning overlay. Never mutate draft/saved chassis.
// Sample living carriers at each tick boundary. No shared weights or stats,
// no physical ability duplication, and no extra equipment.
import {TACTIC_DEFINITIONS} from '../src/engine/module-registry.js?v=engine-360-r16';
export const SHAREABLE=['vanguard','coordinator','skirmish','combatsense','sentinel','opportunist'];
export function squadReasoning(b,owner){
 const originals=new Map(b.units.map(u=>[u.id,u.chassis]));
 let previous=null;
 return function refresh(){
  const alive=b.units.filter(u=>u.owner===owner&&u.hp>0);
  const signature=alive.map(u=>u.id).join(',');
  if(signature===previous)return false;
  previous=signature;
  const gates={};
  for(const u of alive)for(const key of SHAREABLE)gates[key]=Math.max(gates[key]||0,originals.get(u.id).tactics?.[key]||0);
  for(const u of b.units.filter(u=>u.owner===owner)){
   const own=originals.get(u.id),tactics={...own.tactics},profile={...own.tacticsProfile};
   for(const key of SHAREABLE)if(u.hp>0&&gates[key]>(tactics[key]||0)){
    tactics[key]=gates[key];Object.assign(profile,TACTIC_DEFINITIONS[key].maneuver);
   }
   u.chassis={...own,tactics,...(Object.keys(profile).length?{tacticsProfile:profile}:{})};
   // Reassess discretionary plans on a carrier change, not physical attacks,
   // utility cooldowns, or committed movement.
   if(u.hp>0){u.objectivePlan=null;u.tacticalManeuver=null;}
  }
  return true;
 };
}
