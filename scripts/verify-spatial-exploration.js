// Exercise actual sequential movement and perception through the engine.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {makeScalingState,fingerprint} from './scalability-benchmark.js';
import {tick,STEP} from '../src/simulation.js?v=engine-360-r16';
import {makeWorldBounds} from '../src/engine/world-bounds.js?v=engine-360-r16';
const base=process.argv[2];if(!base)throw Error('Provide baseline worktree');
const previous=await import(pathToFileURL(resolve(base,'src/simulation.js')).href);
const make=(count,seed)=>{
 const state=makeScalingState(count,seed);
 state.arena={...state.arena,bounds:makeWorldBounds(3000,2400)};
 state.exploration={partyOwner:0,awarenessDistance:185,goals:{}};
 for(const [i,u] of state.units.entries()){
  u.x=80+(i%12)*210;u.y=80+Math.floor(i/12)*190;
  u.awarenessDistance=i%7===0?320:185;
  state.exploration.goals[u.id]={x:1400,y:1100};
 }
 return state;
};
for(const count of [60,120])for(const seed of [17,71]){
 const a=make(count,seed),b=make(count,seed);
 for(let i=0;i<30;i++){
  assert.deepEqual(tick(a,STEP),previous.tick(b,STEP));
  assert.equal(fingerprint(a),fingerprint(b),'exploration parity '+JSON.stringify({count,seed,tick:i+1}));
 }
 console.log('EXPLORATION_MATCHED '+JSON.stringify({count,seed,ticks:30,exact:true}));
}
