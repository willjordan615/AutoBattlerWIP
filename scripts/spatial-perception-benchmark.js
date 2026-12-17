// Matched stationary and sequential perception-only throughput, not full ticks.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as current from '../src/engine/exploration.js?v=engine-360-r16';
const base=process.argv[2];if(!base)throw Error('Provide baseline worktree');
const previous=await import(pathToFileURL(resolve(base,'src/engine/exploration.js')).href);
const median=rows=>rows.slice().sort((a,b)=>a-b)[Math.floor(rows.length/2)];
for(const [count,spread] of [[12,false],[120,false],[240,true],[1000,true]]){
 const cols=Math.ceil(Math.sqrt(count)),step=spread?100:38;
 const make=()=>({units:Array.from({length:count},(_,i)=>({id:i,owner:i%4,hp:i%19===0?0:100,x:50+(i%cols)*step,y:50+Math.floor(i/cols)*step,awarenessDistance:i%7===0?240:135,stasisUntil:i%23===0?2:0})),arena:{obstacles:[]},time:0,exploration:{awarenessDistance:135}});
 const collect=(api,mode)=>{
  const state=make(),units=state.units;
  const index=mode==='shared'?api.createPerceptionIndex?.(state):null;
  const live=mode==='live'?api.createLivePerceptionIndex?.(state):null;
  const result=[];
  for(let i=0;i<count;i++){
   const u=units[i];
   if(mode==='live'||mode==='movingBase'){
    // Move arbitrary other actors, not only the observer; simulate owner and
    // stasis changes too. Every query must reflect the preceding mutations.
    const v=units[(i*13+17)%count];v.x+=(i%5===0?135:3);v.y-=4;
    if(i%17===0)v.owner=(v.owner+1)%4;
    if(i%23===0)v.stasisUntil=v.stasisUntil?0:2;
   }
   result.push(api.perceivedOpponents(state,u,mode==='live'?live?.refresh()??null:index).map(e=>e.id));
  }
  return result;
 };
 const expected=collect(previous,'base'),moving=collect(previous,'movingBase');
 assert.deepEqual(collect(current,'shared'),expected);
 assert.deepEqual(collect(current,'live'),moving);
 const times={base:[],shared:[],movingBase:[],live:[]};
 const bench=(key,api,expected)=>{
  const start=performance.now(),result=collect(api,key);
  times[key].push(performance.now()-start);assert.deepEqual(result,expected);
 };
 for(let i=0;i<5;i++){
  const cases=[['base',previous,expected],['shared',current,expected],['movingBase',previous,moving],['live',current,moving]];
  if(i%2)cases.reverse();
  for(const row of cases)bench(...row);
 }
 console.log('PERCEPTION_MATCHED '+JSON.stringify({count,spread,queries:count,baseMs:median(times.base),sharedMs:median(times.shared),movingBaseMs:median(times.movingBase),liveMs:median(times.live),indexed:!!current.createPerceptionIndex(make()),exact:true}));
}
