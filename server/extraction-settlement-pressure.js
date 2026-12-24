// Local settlement population: resident groups use the same spawn
// classifier, ordinary shambler budget and combat engine as field patrols.
import {distance} from '../src/simulation.js';
import {W} from '../src/expedition/world.js';
import {deploy} from '../src/expedition/travel.js';
import {classifySpawn,offset} from './extraction-spawning.js';
export function nearbySettlement(run,anchor){
 return (run.world.settlements??[]).map(s=>({s,d:Math.min(...s.rooms.map(id=>distance(anchor,deploy(id))))}))
  .filter(q=>q.d<850).sort((a,b)=>a.d-b.d||a.s.id-b.s.id)[0]?.s;
}
export function settlementPlan(n,clock){
 const quiet=clock%90<15||clock%90>=65;
 return {interval:quiet?13:10,size:quiet?3:5,cap:Math.min(20,(quiet?8:12)+4*(n-1)),settlement:true};
}
export function findSettlementPatrol(run,settlement,anchor,count,heroes,zombies){
 const result=[],rooms=settlement.rooms.map(id=>run.roomLots.get(id-W)).filter(Boolean)
  .filter(r=>distance(anchor,r.center)<1700).sort((a,b)=>distance(anchor,a.center)-distance(anchor,b.center));
 // A resident pack is split into rooms and nearby street groups, rather
 // than putting five bodies in a doorway. Never repopulate visited rooms.
 for(const r of rooms){
  for(const [x,y] of [[0,0],[-75,0],[75,0]]){
   if(result.length>=count)return result;
   const pos={x:r.center.x+x,y:r.center.y+y};
   const safe=classifySpawn(run,pos,heroes,[...zombies,...result]);
   if(safe?.tier===3)result.push({...pos,...safe,resident:true});
   if(result.filter(p=>distance(p,r.center)<200).length>=2)break;
  }
 }
 // Fill out the group on hidden streets near other doors.
 for(const r of rooms)for(const exit of r.exits){
  if(result.length>=count)return result;
  for(let k=0;k<3;k++){
   if(result.length>=count)return result;
   const p=offset(exit,run.random()*Math.PI*2,80+run.random()*90);
   const safe=classifySpawn(run,p,heroes,[...zombies,...result]);
   if(safe&&safe.tier<3)result.push({...p,...safe,resident:true});
  }
 }
 return result;
}
