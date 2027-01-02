import {sealLandscape} from './extraction-terrain.js';
import {bakeGridNavigation} from '../src/engine/baked-grid-navigation.js?v=engine-360-r16';
import {bakeObstacleIndex} from '../src/engine/baked-obstacle-index.js?v=navmesh1';
// Preserve the shared object graph (Maps, Sets, actor/cache references,
// Infinity and typed arrays). Rebind only the runtime closures and prototype.
import {serialize,deserialize} from 'node:v8';
import {rng} from '../src/simulation.js';
import {encounter} from '../src/expedition/undead.js';
import {deploy} from '../src/expedition/travel.js';
import {rules} from './extraction-diplomacy.js';
import {mayPursue} from './extraction-leash.js';
import {ringFixture} from './extraction-fixture-bell.js';

export const checkpointInterval=15000,maxCheckpointBytes=16*1024*1024;
export function captureWorld(run,rate,boot,eventSeq=0){
 const {factory,random,roster,parties,stock,state,...world}=run;
 const {onChange,...sharedStock}=stock;
 const {random:combatRandom,exploration,...combat}=state;
 const {canAttack,aggression,mayPursue,...goals}=exploration;
 const members=[...parties].map(([key,p])=>{
  const {state,bag,roster,signalFixture,fixtureClock,rival,...party}=p;
  const {onChange,...cargo}=bag;
  return [p.rival?null:key,{...party,state:{...state},bag:cargo,rival:rival?{goal:rival.goal,arrived:rival.arrived}:null}];
 });
 const data={version:1,boot,rate,eventSeq,random:random.checkpoint(),combatRandom:combatRandom.checkpoint(),spawnRandom:factory.live.spawnRandom.checkpoint(),
  run:{...world,stock:sharedStock,state:{...combat,exploration:goals},parties:members}};
 const bytes=serialize(data);
 if(bytes.length>maxCheckpointBytes)throw Error('Extraction checkpoint exceeds limit');
 return bytes;
}
export function restoreWorld(bytes){
 if(!bytes||bytes.byteLength>maxCheckpointBytes)throw Error('Invalid Extraction checkpoint size');
 const saved=deserialize(Buffer.from(bytes));
 if(saved.version!==1||!Number.isSafeInteger(saved.run?.epoch)||typeof saved.boot!=='string'||!Array.isArray(saved.run.parties))throw Error('Unsupported Extraction checkpoint');
 const {run}=saved;
 sealLandscape(run.arena);
 if(run.arena.routeGrid)bakeGridNavigation(run.arena.routeGrid);
 bakeObstacleIndex(run.arena);
 const members=run.parties;
 run.random=rng(saved.random);
 run.roster=new Map();run.parties=new Map();
 run.state.random=rng(saved.combatRandom);
 Object.assign(run.state.exploration,rules(run.roster),{mayPursue});
 const origin=deploy(run.world.sites.find(s=>s.kind==='start').id);
 run.factory=encounter(run.arena,origin,run.seed);
 run.factory.live.spawnRandom.restore(saved.spawnRandom);
 for(let [key,p] of members){
  if(p.rival){key=Symbol('rival');p.rival.key=key;}
  p.state=Object.assign(Object.create(run.state),p.state);
  p.roster=run.roster;p.signalFixture=cache=>ringFixture(run,cache);p.fixtureClock=()=>run.clock;
  if(!p.done)run.roster.set(p.runId,p);
  run.parties.set(key,p);
 }
 return {run,rate:saved.rate,boot:saved.boot,eventSeq:saved.eventSeq??0};
}
