import {containers} from './furniture.js?v=discoveries1';
import {collect} from './loot.js?v=discoveries1';

export function cancelSweep(bag){
 bag.search=null;
 for(const cache of bag.jobs??[]){
  if(cache.workerToken===bag.sweepToken)release(cache);
 }
 bag.jobs=[];
}

function release(c){c.worker=null;c.search=null;c.workerToken=null;}

// Reserve one object per idle fighter. Shared navigation handles all motion.
export function sweep(bag,b,room){
 bag.sweepToken??={};
 const list=containers(bag.caches.get(room.id));
 // Only rank unclaimed stock. Keep reservations stable during a search.
 if(b.priority){
  const score=c=>{
   if(b.priority==='Value')return Math.max(0,...c.items.map(i=>i.value));
   if(b.priority==='Healing')return Number(c.items.some(i=>i.kind==='potion'));
   if(b.priority==='Gear')return Number(c.items.some(i=>['damage','speed'].includes(i.kind)));
   return -Math.min(...b.team.map(u=>Math.hypot(u.x-c.center.x,u.y-c.center.y)));
  };
  list.sort((a,b)=>score(b)-score(a));
 }
 const {goals}=b.state.exploration;
 const idle=u=>u.hp>0&&u.focus==null&&!u.attack&&!u.cast&&!(u.stasisUntil>b.state.time);
 const finds=[];
 for(const c of list){
  if(c.worker&&(c.worker.hp<=0||c.workerToken===bag.sweepToken&&!idle(c.worker)))release(c);
 }
 for(const c of list){
  if(c.refillAt!=null)continue;
  const {x,y}=c.center;
  const distance=u=>Math.hypot(u.x-x,u.y-y);
  if(!c.worker){
   const free=b.team.filter(u=>idle(u)&&!list.some(a=>a.worker===u));
   c.worker=free.sort((a,b)=>distance(a)-distance(b))[0];
   if(c.worker)c.workerToken=bag.sweepToken;
  }
  if(!c.worker||!b.team.includes(c.worker))continue;
  const u=c.worker;
  goals[u.id]=c.stand??{x,y:y+(c.slot?40:-40)};
  const items=collect(bag,b,room,u,c);
  if(items){
   finds.push(...items);release(c);
  }
 }
 bag.jobs=list.filter(c=>c.workerToken===bag.sweepToken);
 bag.search=bag.jobs.find(c=>c.search)?.search??null;
 return finds;
}

