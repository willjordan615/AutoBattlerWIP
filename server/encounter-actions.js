import {runActions} from '../src/engine/loop.js?v=engine-360-r16';
import {rules} from './extraction-diplomacy.js';
import {mayPursue} from './extraction-leash.js';

export const counts=['workloadCounts','movementCadenceCounts','decisionCadenceCounts'];
export function decide({state,parties,dt},arena,signal,checkReply){
 state.arena=arena;
 state.random=()=>{throw Error('shared RNG');};
 for(const p of parties.values())p.state=state;
 Object.assign(state.exploration,rules(parties),{mayPursue});
 const starts=[],initial=state.projectiles.length;
 const attacks=runActions(state,dt,()=>{
  checkReply?.();
  starts.push(state.visualEvents.length);
  if(signal&&starts.length===Math.ceil(state.units.length/2))Atomics.store(signal,1,1);
 });
 return {goals:state.exploration.goals,patrols:state.exploration.patrols,units:state.units,attacks,starts,events:state.visualEvents,shots:state.projectiles.slice(initial),
  nextAttackId:state.nextAttackId,nextProjectileId:state.nextProjectileId,
  counts:counts.map(k=>state[k])};
}
