import {containers} from './furniture.js?v=orders1';
import {collect} from './loot.js?v=orders1';

export function cancelSweep(bag){
 bag.search=null;
 for(const cache of bag.jobs??[]){
  cache.search=null;cache.worker=null;
 }
 bag.jobs=[];
}

// Reserve one object per idle fighter. Shared navigation handles all motion.
export function sweep(bag,b,room){
 const list=containers(bag.caches.get(room.id));
 const {goals}=b.state.exploration;
 const idle=u=>u.hp>0&&u.focus==null&&!u.attack&&!u.cast&&!(u.stasisUntil>b.state.time);
 const finds=[];
 for(const c of list){
  if(c.worker&&(c.worker.hp<=0||b.team.includes(c.worker)&&!idle(c.worker))){c.worker=null;c.search=null;}
 }
 for(const c of list){
  if(c.refillAt!=null)continue;
  const {x,y}=c.center;
  const distance=u=>Math.hypot(u.x-x,u.y-y);
  if(!c.worker){
   const free=b.team.filter(u=>idle(u)&&!list.some(a=>a.worker===u));
   c.worker=free.sort((a,b)=>distance(a)-distance(b))[0];
  }
  if(!c.worker||!b.team.includes(c.worker))continue;
  const u=c.worker;
  goals[u.id]={x,y:y+(c.slot?40:-40)};
  const items=collect(bag,b,room,u,c);
  if(items){
   finds.push(...items);c.worker=null;
  }
 }
 bag.jobs=list.filter(c=>b.team.includes(c.worker));
 bag.search=bag.jobs.find(c=>c.search)?.search??null;
 return finds;
}

