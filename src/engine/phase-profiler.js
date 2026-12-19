// Local-only, opt-in fixed-tick profiler. Nothing is attached to battle state.
// All nested timing scopes are inclusive and overlap the exclusive phase totals.
export let activeTickProfile=null;
const phases=['setup','intent','actions','collision','impacts','cleanup'];
const scopes=['target','movement','workloadMovement','stats'];
const timings=['tick',...phases,...scopes,'otherMovement'];
const counters=['targetCalls','targetEvaluations','positionScores','distanceCalls','statsCalls','movementCalls','workloadMovementCalls'];
const keys=[...timings,...counters];
function summarize(rows){
 if(!rows.length)return {mean:0,p50:0,p95:0,max:0};
 const sorted=rows.slice().sort((a,b)=>a-b),at=p=>sorted[Math.ceil(sorted.length*p)-1];
 return {mean:rows.reduce((a,b)=>a+b,0)/rows.length,p50:at(.5),p95:at(.95),max:sorted.at(-1)};
}
export function createPhaseProfiler({clock=()=>performance.now(),limit=150,detailed=true}={}){
 const capacity=Math.min(300,Math.max(1,Number.isFinite(limit)?Math.floor(limit):150));
 const samples=Object.fromEntries(keys.map(key=>[key,[]]));
 const values=Object.fromEntries(keys.map(key=>[key,0]));
 let start=0,previous=0,firstTick=null,lastTick=null,firstLiving=null,lastLiving=null,minLiving=null,actors=0;
 const getLiving=state=>{let n=0;for(const u of state.units)if(u.hp>0)n++;return n;};
 return {
  now:clock,detailed,
  begin(state){
   for(const key of keys)values[key]=0;
   actors=state.units.length;if(firstTick===null){firstTick=state.tick;firstLiving=getLiving(state);minLiving=firstLiving;}
   start=previous=clock();
  },
  mark(key){const t=clock();values[key]+=t-previous;previous=t;},
  add(key,from){values[key]+=clock()-from;},
  count(key){values[key]++;},
  finish(state){
   if(detailed){this.mark('cleanup');values.tick=previous-start;}else values.tick=clock()-start;
   values.otherMovement=Math.max(0,values.movement-values.workloadMovement);
   if(samples.tick.length>=capacity)return;
   lastTick=state.tick;lastLiving=getLiving(state);minLiving=Math.min(minLiving,lastLiving);
   for(const key of keys)samples[key].push(values[key]);
  },
  get full(){return samples.tick.length>=capacity;},
  get ticks(){return samples.tick.length;},
  summary(){
   const phase=Object.fromEntries(timings.map(k=>[k,summarize(samples[k])]));
   const counts=Object.fromEntries(counters.map(k=>[k,summarize(samples[k])]));
   return {detailed,capacity,ticks:samples.tick.length,firstTick,lastTick,actors,firstLiving,lastLiving,minLiving,phase,counts};
  }
 };
}
// The engine executes synchronously. Always restore the previous profiler even
// if a tick throws; multiple matches and ordinary simulation remain independent.
export function profileTick(profiler,tick,state){
 if(profiler.full)return tick(state);
 const previous=activeTickProfile;
 profiler.begin(state);activeTickProfile=profiler.detailed?profiler:null;
 try{return tick(state);}
 finally{activeTickProfile=previous;profiler.finish(state);}
}
