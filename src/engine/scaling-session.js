// Worker-safe scale diagnostic. Only the owning session mutates battle state.
// Float64 snapshots preserve exact positions and HP; no clone of the engine's
// object graph, mutable references, RNG closure or detailed diagnostic history.
import {makeScalingState} from './scaling-fixture.js?v=engine-360-r16';
import {tick} from './loop.js?v=engine-360-r16';
import {STEP} from './config.js?v=engine-360-r16';

import {scaleSnapshot} from './scale-snapshot.js?v=engine-360-r16';
import {createRegionalScaleSession} from './regional-scale-session.js?v=engine-360-r16';
export {ACTOR_STRIDE,SHOT_STRIDE,scaleSnapshot} from './scale-snapshot.js?v=engine-360-r16';

export function createScaleSession({count=60,seed=17,policy='full',workload='default',layout='arena',shard}={}){
 if(!Number.isSafeInteger(seed))throw RangeError('Invalid seed');
 if(!['default','baseline','balanced','denseFast','local'].includes(workload))throw RangeError('Invalid workload');
 if(layout==='distributed'||layout==='frontier')return createRegionalScaleSession({count,seed,policy,workload,layout,shard});
 if(layout!=='arena'||shard)throw RangeError('Invalid layout or shard');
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
