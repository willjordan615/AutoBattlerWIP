import {distance} from '../src/simulation.js';

// Freeze the departure point throughout combat, including target swaps.
// Return goals live only in this tick's merged map, never in the order queue.
export function prepareLeash(p,goals){
 for(const u of p.team){
  if(u.extractionRun||u.hp<=0){delete u.pursuit;continue;}
  let leash=u.pursuit;
  const goal=goals[u.id];
  if(!leash){
   leash=u.pursuit={x:u.x,y:u.y,engaged:false,returning:false};
  }
  if(u.focus!=null||u.attack?.phase==='windup')leash.engaged=true;
  const away=distance(u,leash);
  if(leash.engaged&&(away>u.orderRange||u.focus==null&&!u.attack))leash.returning=true;
  if(leash.returning&&away<=20){
   leash.engaged=false;leash.returning=false;
  }
  if(leash.returning){
   goals[u.id]={x:leash.x,y:leash.y};
  }else if(!leash.engaged&&goal){
   const home=distance(goal,u)<=32?goal:u;
   leash.x=home.x;leash.y=home.y;
  }
 }
}

// This is an acquisition filter only. Diplomacy still governs damage from
// shots already in flight, and sight checks still govern every candidate.
export function mayPursue(u,e,time){
 const leash=u.pursuit;
 if(!leash)return true;
 if(u.guardUntil>time&&(e.attack?.targetId===u.id||u.lastAttacker===e.id))return true;
 return !leash.returning&&distance(leash,e)<=u.orderRange&&distance(u,e)<=u.orderRange;
}
