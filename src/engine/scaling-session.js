// Worker-safe scale diagnostic. Only the owning session mutates battle state.
// Float64 snapshots preserve exact positions and HP; no clone of the engine's
// object graph, mutable references, RNG closure or detailed diagnostic history.
import {makeScalingState} from './scaling-fixture.js?v=engine-360-r16';
import {tick} from './loop.js?v=engine-360-r16';
import {STEP,radiusOf} from './config.js?v=engine-360-r16';

export const ACTOR_STRIDE=10,SHOT_STRIDE=3;
const types=['bruiser','rogue','ranged'];
export function scaleSnapshot(state,ended=false){
 const actors=new Float64Array(state.units.length*ACTOR_STRIDE);
 for(let i=0;i<state.units.length;i++){
  const u=state.units[i],j=i*ACTOR_STRIDE;
  actors[j]=u.id;actors[j+1]=u.owner;actors[j+2]=types.indexOf(u.type);
  actors[j+3]=u.x;actors[j+4]=u.y;actors[j+5]=u.hp;actors[j+6]=u.maxHp;
  actors[j+7]=radiusOf(u);actors[j+8]=u.attack?1:0;actors[j+9]=u.chassis.aiPolicy==='shambler'?1:0;
 }
 const shots=new Float64Array(state.projectiles.length*SHOT_STRIDE);
 for(let i=0;i<state.projectiles.length;i++){const p=state.projectiles[i],j=i*SHOT_STRIDE;shots[j]=p.x;shots[j+1]=p.y;shots[j+2]=p.owner;}
 let alive=0,localDense=0;
 for(const u of state.units)if(u.hp>0){alive++;if(state.localWorkloadRows?.get(u)?.mode==='denseFast')localDense++;}
 return {tick:state.tick,time:state.time,ended,alive,localDense,actors,shots};
}
export function createScaleSession({count=60,seed=17,policy='full',workload='default'}={}){
 if(!Number.isSafeInteger(seed))throw RangeError('Invalid seed');
 if(!['default','baseline','balanced','denseFast','local'].includes(workload))throw RangeError('Invalid workload');
 const state=makeScalingState(count,seed,policy);
 if(workload==='baseline')state.workloadPolicy=null;
 else if(workload!=='default')state.workloadPolicy={mode:workload};
 let ended=false;
 return {
  snapshot:()=>scaleSnapshot(state,ended),
  advance(steps=1){
   if(!Number.isInteger(steps)||steps<1||steps>6)throw RangeError('Invalid step batch');
   let completed=0;
   while(completed<steps&&!ended){ended=tick(state,STEP)!==null;completed++;}
   return {completed,snapshot:scaleSnapshot(state,ended)};
  }
 };
}
