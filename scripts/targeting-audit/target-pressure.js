// Offline observer. Call once immediately after each engine tick with combatLog enabled.
import {STEP} from "../../src/simulation.js";
import {inStasis} from '../../src/engine/cast-definitions.js';

export function createPressureObserver(state){
 if(!state.combatLog)throw Error('Enable combatLog before observing pressure');
 const rows=state.players.map((_,seat)=>({
  seat,slot:state.spawnSlots[seat],opening:null,liveTicks:0,focusTicks:0,tripleTicks:0,
  fighterFocusTicks:0,windupTicks:0,hitPairs:0,firstHit:null,damage:0
 }));
 const recent=rows.map(()=>new Map());
 let cursor=0;
 function sample(){
  const units=new Map(state.units.map(u=>[u.id,u]));
  const live=state.units.filter(u=>u.hp>0&&rows[u.owner]&&!inStasis(state,u));
  const active=new Set(live.map(u=>u.owner));
  const focus=rows.map(()=>new Set()),windup=rows.map(()=>new Set()),targets=new Map();
  for(const u of live){
   const target=units.get(u.focus);
   if(target?.hp>0&&target.owner!==u.owner&&rows[target.owner]&&!inStasis(state,target)){
    focus[target.owner].add(u.owner);
    if(!targets.has(target))targets.set(target,new Set());
    targets.get(target).add(u.owner);
   }
   const aim=u.attack?.phase==='windup'&&units.get(u.attack.targetId);
   if(aim?.hp>0&&aim.owner!==u.owner&&rows[aim.owner]&&!inStasis(state,aim))windup[aim.owner].add(u.owner);
  }
  if(active.size>=3)for(const i of active){
   const row=rows[i];
   if(state.tick===1)row.opening=focus[i].size;
   row.liveTicks++;
   if(focus[i].size>=2)row.focusTicks++;
   if(focus[i].size>=3)row.tripleTicks++;
   if(live.some(u=>u.owner===i&&targets.get(u)?.size>=2))row.fighterFocusTicks++;
   if(windup[i].size>=2)row.windupTicks++;
  }
  // Direct impacts also include the lethal tick and projectiles from a fallen team.
  // Count a hit with any other team's hit in the preceding second once.
  const log=state.combatLog;
  if(log.dropped)throw Error('Incomplete combat log');
  while(cursor<log.rows.length){
   const e=log.rows[cursor++];
   if(e.kind!=='hit'||!(e.value>0))continue;
   const i=units.get(e.targetId)?.owner,from=units.get(e.sourceId)?.owner;
   if(!rows[i]||!rows[from]||i===from)continue;
   const row=rows[i];
   row.firstHit??=state.tick;
   row.damage+=e.value;
   for(const [other,tick] of recent[i])if(other!==from&&state.tick-tick<=Math.round(1/STEP)){row.hitPairs++;break;}
   recent[i].set(from,state.tick);
  }
 }
 return {sample,rows};
}
