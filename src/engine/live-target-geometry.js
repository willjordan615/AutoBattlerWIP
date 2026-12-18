// A tick-local, live geometry view for dense fights. Refresh before each full
// selection, not after guessed movement events: any utility may move or kill
// another actor, change its owner, or append a summoned unit. HP eligibility,
// member identity/order and coordinates are the only cached facts.
import {distance} from './geometry.js?v=engine-360-r16';

export function createLiveTargetGeometry(state){
 let teams=new Map();
 const rows=new Map(),empty={members:[],unique:true};
 let singletonRoster=null,stationary=false,intentReady=false;
 function refresh(){
  if(stationary){if(intentReady)return;intentReady=true;}
  // A singleton has no second teammate and its position is read live.
  // A stable singleton roster needs no position snapshots or group rebuilds.
  if(singletonRoster?.length===state.units.length&&singletonRoster.every((r,i)=>{
   const a=state.units[i];return a===r.actor&&a.owner===r.owner&&(a.hp>0)===r.alive;
  }))return;
  const next=new Map();
  for(const a of state.units)if(a.hp>0){
   let group=next.get(a.owner);
   if(!group){group=[];next.set(a.owner,group);}
   group.push(a);
  }
  if([...next.values()].every(members=>members.length===1)){
   singletonRoster=state.units.map(actor=>({actor,owner:actor.owner,alive:actor.hp>0}));
   for(const [owner,members] of next)next.set(owner,{members,unique:true});
   teams=next;return;
  }
  singletonRoster=null;
  for(const [owner,members] of next){
   const old=teams.get(owner);
   if(old?.ids&&old.members.length===members.length&&members.every((a,i)=>a===old.members[i]&&a.id===old.ids[i]&&a.x===old.xs[i]&&a.y===old.ys[i])){
    next.set(owner,old);continue;
   }
   const ids=members.map(a=>a.id);
   next.set(owner,{members,ids,xs:members.map(a=>a.x),ys:members.map(a=>a.y),unique:new Set(ids).size===ids.length});
  }
  teams=next;
 }
 const group=owner=>teams.get(owner)||empty;
 const team=owner=>group(owner).members;
 function direct(members,target,excludedId,fallback){
  let nearest=Infinity,found=false;
  for(const a of members)if(a.id!==excludedId){found=true;nearest=Math.min(nearest,distance(a,target));}
  return found?nearest:fallback;
 }
 function nearestOther(target,owner,excludedId,fallback){
  const g=group(owner);
  if(g.members.length<=1||!g.unique)return direct(g.members,target,excludedId,fallback);
  let row=rows.get(target);
  if(!row||row.x!==target.x||row.y!==target.y){
   row={x:target.x,y:target.y,owners:new Map()};rows.set(target,row);
  }
  let entry=row.owners.get(owner);
  if(!entry||entry.group!==g){
   let first=Infinity,second=Infinity,firstId,firstSet=false,secondSet=false,invalid=false;
   for(const a of g.members){
    const dx=Math.abs(a.x-target.x),dy=Math.abs(a.y-target.y);
    if(secondSet&&Number.isFinite(dx)&&Number.isFinite(dy)&&(dx>second||dy>second))continue;
    const dist=distance(a,target);
    if(!Number.isFinite(dist)){invalid=true;break;}
    if(!firstSet||dist<first){second=first;secondSet=firstSet;first=dist;firstId=a.id;firstSet=true;}
    else if(!secondSet||dist<second){second=dist;secondSet=true;}
   }
   entry={group:g,first,second,firstId,firstSet,secondSet,invalid};
   row.owners.set(owner,entry);
  }
  if(entry.invalid)return direct(g.members,target,excludedId,fallback);
  return entry.firstSet&&entry.firstId!==excludedId?entry.first:entry.secondSet?entry.second:fallback;
 }
 return {refresh,team,nearestOther,beginIntent(){stationary=true;intentReady=false;},endIntent(){stationary=false;}};
}
