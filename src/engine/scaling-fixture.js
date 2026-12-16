// Shared deterministic density fixture for headless and browser diagnostics.
// Not a playable FFA spawn rule: deliberately bypasses the three-fighter cap.
import {ARENAS} from './config.js?v=engine-360-r16';
import {makeChassis} from './stats.js?v=engine-360-r16';
import {spawn,initializeUnit} from './round.js?v=engine-360-r16';

const types=['bruiser','rogue','ranged'];
export function makeScalingState(count,seed=17,policy='full'){
 if(!Number.isInteger(count)||count<4||count>240)throw Error('count must be an integer from 4 to 240');
 if(!['full','mixed'].includes(policy))throw Error('policy must be full or mixed');
 const arena=ARENAS[0],players=Array.from({length:4},(_,owner)=>({
  name:'Team '+(owner+1),hp:100,squad:Array.from({length:Math.floor(count/4)+(owner<count%4?1:0)},(_,i)=>{
   const c=makeChassis(types[i%types.length]);
   if(policy==='mixed'&&i%2===1)c.aiPolicy='shambler';
   return c;
  })
 }));
 if(count===12)return spawn(players,arena,seed);
 // Use the existing initializer, not a second implementation of actor state.
 // Formation is intentionally synthetic: current FFA spawn assumes small squads.
 const state=spawn(players.map(p=>({...p,squad:p.squad.slice(0,3)})),arena,seed);
 state.players=players;
 const cols=Math.min(20,Math.ceil(Math.sqrt(count*680/480))),rows=Math.ceil(count/cols);
 let slot=0;
 state.units=players.flatMap((p,owner)=>p.squad.map((c,i)=>{
  const k=slot++,col=k%cols,row=Math.floor(k/cols);
  const point={x:45+(cols===1?0:630*col/(cols-1)),y:45+(rows===1?0:430*row/(rows-1))};
  return initializeUnit(c,owner,owner*100+i,p.squad.length,point,arena,state.random);
 }));
 return state;
}
