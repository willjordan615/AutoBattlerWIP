// Explicitly independent encounter cells, not a seamless traversable world.
// Every active cell executes the real fixed-step engine. Dormant cells have
// persistent initialized actors but no advancing simulation clock. Activation
// is an explicit simulation command, never inferred from render visibility.
import {makeScalingState} from './scaling-fixture.js?v=engine-360-r16';
import {tick} from './loop.js?v=engine-360-r16';
import {STEP,WIDTH,HEIGHT} from './config.js?v=engine-360-r16';
import {ACTOR_STRIDE,SHOT_STRIDE,packScaleRows} from './scale-snapshot.js?v=engine-360-r16';

const CELL_GAP=80,MAX_REGION_ACTORS=12;
export function createRegionalScaleSession({count,seed,policy,workload,layout,shard}){
 if(!Number.isInteger(count)||count<12||count>1200)throw RangeError('Regional population must be 12–1200');
 const n=Math.ceil(count/MAX_REGION_ACTORS),cols=Math.ceil(Math.sqrt(n*HEIGHT/WIDTH)),rows=Math.ceil(n/cols);
 if(shard&&(!Number.isInteger(shard.total)||shard.total<1||shard.total>4||!Number.isInteger(shard.index)||shard.index<0||shard.index>=shard.total))throw RangeError('Invalid regional shard');
 const ids=Array.from({length:n},(_,id)=>id).filter(id=>!shard||id%shard.total===shard.index);
 const regions=ids.map(id=>{
  const size=Math.floor(count/n)+Number(id<count%n);
  const state=makeScalingState(size,(seed+Math.imul(id,104729))>>>0,policy);
  if(workload==='baseline')state.workloadPolicy=null;
  else if(workload!=='default')state.workloadPolicy={mode:workload};
  return {id,state,x:(id%cols)*(WIDTH+CELL_GAP),y:Math.floor(id/cols)*(HEIGHT+CELL_GAP),
   status:layout==='distributed'||id<4?'active':'dormant'};
 });
 let clock=0;
 const width=cols*(WIDTH+CELL_GAP)-CELL_GAP,height=rows*(HEIGHT+CELL_GAP)-CELL_GAP;
 function snapshot(){
  let actorCount=0,shotCount=0,alive=0,localDense=0,activeActors=0,dormantActors=0,activeRegions=0;
  for(const r of regions){actorCount+=r.state.units.length;shotCount+=r.state.projectiles.length;}
  const actors=new Float64Array(actorCount*ACTOR_STRIDE),shots=new Float64Array(shotCount*SHOT_STRIDE);
  let ai=0,si=0;
  const cells=regions.map(r=>{
   const offsets={x:r.x,y:r.y,id:r.id*10000,owner:r.id*4};
   let counts;
   if(r.status==='active')counts=packScaleRows(r.state,actors,ai,shots,si,offsets);
   else {
    // Dormant and finished cells cannot advance. Retain private packed data;
    // copy into each outgoing snapshot so transfer or caller mutation is safe.
    if(!r.packed){
     const a=new Float64Array(r.state.units.length*ACTOR_STRIDE),p=new Float64Array(r.state.projectiles.length*SHOT_STRIDE);
     r.packed={actors:a,shots:p,counts:packScaleRows(r.state,a,0,p,0,offsets)};
    }
    actors.set(r.packed.actors,ai);shots.set(r.packed.shots,si);counts=r.packed.counts;
   }
   ai+=r.state.units.length*ACTOR_STRIDE;si+=r.state.projectiles.length*SHOT_STRIDE;
   alive+=counts.alive;localDense+=counts.localDense;
   if(r.status==='active'){activeRegions++;activeActors+=counts.alive;}
   if(r.status==='dormant')dormantActors+=counts.alive;
   return {id:r.id,x:r.x,y:r.y,width:WIDTH,height:HEIGHT,status:r.status,tick:r.state.tick,alive:counts.alive,...(shard?{actorRows:r.state.units.length,shotRows:r.state.projectiles.length}:{})};
  });
  return {tick:clock,time:clock*STEP,ended:activeRegions===0&&dormantActors===0,alive,activeActors,dormantActors,activeRegions,localDense,width,height,actors,shots,regions:cells};
 }
 function activate(id){
  const r=regions.find(r=>r.id===id);
  if(!Number.isInteger(id)||!r)throw RangeError('Invalid region');
  if(r.status==='dormant'){r.packed=null;r.status='active';}
  return snapshot();
 }
 function advance(steps=1){
  if(!Number.isInteger(steps)||steps<1||steps>6)throw RangeError('Invalid step batch');
  let completed=0;
  while(completed<steps){
   let active=false;
   for(const r of regions)if(r.status==='active'){
    active=true;if(tick(r.state,STEP)!==null)r.status='complete';
   }
   if(!active)break;
   clock++;completed++;
  }
  return {completed,snapshot:snapshot()};
 }
 return {snapshot,advance,activate};
}
