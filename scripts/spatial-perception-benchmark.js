// Matched perception-only throughput. Not a claim about full world ticks.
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
 const units=Array.from({length:count},(_,i)=>({id:i,owner:i%4,hp:i%19===0?0:100,x:50+(i%cols)*step,y:50+Math.floor(i/cols)*step,awarenessDistance:i%7===0?240:135,stasisUntil:i%23===0?2:0}));
 const state={units,arena:{obstacles:[]},time:0,exploration:{awarenessDistance:135}};
 const collect=(api,shared)=>{
  const index=shared?api.createPerceptionIndex?.(state):undefined;
  return units.map(u=>(shared&&index?api.perceivedOpponents(state,u,index):api.perceivedOpponents(state,u)).map(e=>e.id));
 };
 const expected=collect(previous,false);
 assert.deepEqual(collect(current,true),expected);
 assert.deepEqual(collect(current,false),expected);
 const times={base:[],shared:[],fresh:[]};
 const bench=(key,api,shared)=>{
  const start=performance.now(),result=collect(api,shared);
  times[key].push(performance.now()-start);assert.deepEqual(result,expected);
 };
 for(let i=0;i<3;i++){
  if(i%2){bench('shared',current,true);bench('fresh',current,false);bench('base',previous,false);}
  else{bench('base',previous,false);bench('fresh',current,false);bench('shared',current,true);}
 }
 console.log('PERCEPTION_MATCHED '+JSON.stringify({count,spread,queries:count,baseMs:median(times.base),sharedMs:median(times.shared),freshMs:median(times.fresh),exact:true}));
}
