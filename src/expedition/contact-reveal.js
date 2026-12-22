// A visible contact is never invisible, and a combatant is never faded.
// Track only the current snapshot: no hidden positions or lifetime ID cache.
import {contactRadius} from './cover.js?v=discoveries1';
export const revealDuration=220;
export function createContactReveal(){
 let contacts=new Map();
 return {
  observe(units,now,baseline=false){
   const team=units.filter(u=>u.owner===0&&u.hp>0),next=new Map();
   for(const u of units){
    if(u.owner!==1||u.hp<=0)continue;
    const threat=u.attack||u.cast||u.focus!=null||u.hp<u.maxHp||team.some(h=>
     h.focus===u.id||h.attack?.targetId===u.id||Math.hypot(h.x-u.x,h.y-u.y)<=contactRadius+60);
    next.set(u.id,baseline||threat?now-revealDuration:contacts.get(u.id)??now);
   }
   contacts=next;
  },
  opacity(u,now,reduced=false){
   const since=contacts.get(u.id);
   if(reduced||u.owner!==1||since==null||u.attack||u.cast||u.focus!=null)return 1;
   const t=Math.min(1,Math.max(0,(now-since)/revealDuration));
   return .78+.22*t*t*(3-2*t);
  },
  size(){return contacts.size;}
 };
}
