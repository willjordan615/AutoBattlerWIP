import {createWorld,join,advance} from '../../server/extraction-world.js';
import {command} from '../../server/extraction-party.js';
import {createPhaseProfiler,profileTick} from '../../src/engine/phase-profiler.js?v=engine-360-r16';

export function fight(epoch=128){
 const world=createWorld(epoch),site=world.world.sites.find(s=>s.kind==='start');
 for(let i=0;i<20;i++){
  const party=join(world,String(i),{goal:site.id});
  command(party,{action:'Default',value:'Hostile'});
 }
 return world;
}
export function profileCombat(epoch,steps){
 const world=fight(epoch),p=createPhaseProfiler({limit:steps});
 for(let i=1;i<=steps;i++)profileTick(p,()=>advance(world,i/10,.1),world.state);
 const {phase,counts,firstLiving,lastLiving}=p.summary();
 const means=x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,+v.mean.toFixed(2)]));
 return {firstLiving,lastLiving,ms:means(phase),counts:means(counts)};
}
