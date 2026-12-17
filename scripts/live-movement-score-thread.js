// Persistent research helper. No message round trips on the hot path.
// The coordinator owns the state and runs its share of each sweep concurrently.
import {workerData} from 'node:worker_threads';
import {createSharedMovementReader} from './movement-score-shared-frame.js';
import {stats} from '../src/engine/stats.js?v=engine-360-r16';
import {distance,clamp,movementLine} from '../src/engine/geometry.js?v=engine-360-r16';
import {arenaRight,arenaBottom} from '../src/engine/world-bounds.js?v=engine-360-r16';
import {clearanceContext} from '../src/engine/navigation.js?v=engine-360-r16';
import {encirclementContext,encirclementRisk,positionScoreContext,positionScore,boundMovementScoreContexts} from '../src/engine/positioning.js?v=engine-360-r16';
const {buffer,metadata,arena,freezeTerrain,jobBuffer,resultBuffer,controlBuffer,index,total}=workerData;
if(freezeTerrain&&arena.terrain){for(const o of arena.terrain)Object.freeze(o);Object.freeze(arena.terrain);}
const read=createSharedMovementReader(buffer,metadata),job=new Float64Array(jobBuffer),out=new Float64Array(resultBuffer),control=new Int32Array(controlBuffer);
let last=0;
Atomics.store(control,total+index,1);Atomics.notify(control,total+index);
while(true){
 const seq=Atomics.load(control,0);
 if(seq<0)break;
 if(seq===last){Atomics.wait(control,0,last);continue;}
 last=seq;
 try{
  const [time,actor,targetIndex,r,step,dt,currentRisk,count]=job;
  const state=read({time,arena,zones:[]}),u=state.units[actor],target=state.units[targetIndex];
  const enemies=state.units.filter(e=>e.hp>0&&e.owner!==u.owner&&!(e.stasisUntil>time));
  const st=stats(u),raw=encirclementContext(state,u,enemies);
  const travel=Math.max(Math.abs(step),Math.abs(st.speed*.85),Math.abs(st.speed*.45));
  const shift=Math.max(Math.abs(clamp(u.x,20+r,arenaRight(arena)-r)-u.x),Math.abs(clamp(u.y,20+r,arenaBottom(arena)-r)-u.y));
  const {position,encirclement}=boundMovementScoreContexts(u,st,Math.max(travel,shift),positionScoreContext(state,u,enemies),raw);
  const clearance=clearanceContext(state,u),old=distance(u,target);
  for(let k=Math.floor(count*index/total);k<Math.floor(count*(index+1)/total);k++){
   const x=job[8+k*2],y=job[9+k*2],p={x:u.x+x*step,y:u.y+y*step};
   const pressure=clearance(p,dt*.8),d=distance(p,target);
   let projectedRisk=currentRisk,pRisk;
   if(raw&&(x||y)){
    const look={x:clamp(u.x+x*st.speed*.85,20+r,arenaRight(arena)-r),y:clamp(u.y+y*st.speed*.85,20+r,arenaBottom(arena)-r)};
    if(movementLine(u,look,arena,r))projectedRisk=encirclementRisk(encirclement,look);
    else projectedRisk=pRisk=encirclementRisk(encirclement,p);
   }
   pRisk??=encirclementRisk(encirclement,p);
   const j=k*4;
   out[j]=pressure;out[j+1]=projectedRisk;out[j+2]=pRisk;
   out[j+3]=positionScore(state,u,target,p,st,enemies,encirclement,position,d,old,pRisk);
  }
  Atomics.store(control,index,seq);Atomics.notify(control,index);
 }catch(error){
  Atomics.store(control,index,-seq);Atomics.notify(control,index);
  throw error;
 }
}
