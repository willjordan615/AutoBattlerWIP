import {updateRivals} from './extraction-rivals.js';
import {archetypeAt} from '../src/expedition/archetypes.js';
import {prepareLeash,mayPursue} from './extraction-leash.js';
import {beginRun} from './extraction-exit.js';
import {rules,register,retire,reviewTargets} from './extraction-diplomacy.js';
import {tick,STEP,rng,makeChassis} from '../src/simulation.js?v=engine-360-r16';
import {generateWorld} from '../src/expedition/world.js';
import {landscape,deploy,formationPoint} from '../src/expedition/travel.js';
import {encounter} from '../src/expedition/undead.js';
import {initializeUnit} from '../src/engine/round.js';
import {resolveTeamTint,normalizeTeamTint} from '../src/team-tints.js';
import {outfitForChassis} from '../src/armory-outfit.js';
import {pack} from '../src/expedition/loot.js';
import {cancelSweep} from '../src/expedition/sweep.js';
import {command,prepare,resolveParty} from './extraction-party.js';
import {carryLimit} from '../src/expedition/cargo.js';
import {createEnvironment,updateEnvironment} from './extraction-environment.js';
import {marchPace} from './extraction-autonomy.js';
import {refreshStock} from './extraction-stock.js';
import {patrols} from './extraction-pressure.js';
import {roomLots} from './extraction-spawning.js';
import {ringFixture,updateBellChallenges,bellDeaths} from './extraction-fixture-bell.js';
import {combatNoise} from './extraction-presence.js';

import {createClues,updateClues} from "./extraction-clues.js";

import {createEvents,idleEvents,updateEvents,eventGoals,eventDeaths} from "./extraction-events.js";

export const lifetime=90*60;
const playerSquadLimit=20;
export const rotation=now=>Math.floor(now/(lifetime*1000));
export const mapSeed=epoch=>Math.imul(epoch,0x9e3779b1)>>>0;
export function createWorld(epoch,clock=0,{bakedNavigation=true}={}){
 const seed=mapSeed(epoch),world=generateWorld(seed,archetypeAt(epoch)),arena=landscape(world,{baked:bakedNavigation});
 const origin=deploy(world.sites.find(s=>s.kind==='start').id);
 const {state}=encounter(arena,origin,seed);
 state.units=[];state.time=clock;state.exploration.partyOwner=-1;
 const roster=new Map(),stock=pack(world,clock);
 Object.assign(state.exploration,rules(roster));
 state.exploration.mayPursue=mayPursue;
 return {roster,epoch,clock,world,arena,state,seed,stock,dynamic:createEvents(seed,world,stock.cycle),environment:createEnvironment(seed,world),factory:encounter(arena,origin,seed),
  clues:createClues(),bellChallenges:new Map(),parties:new Map(),cooldown:new Map(),roomLots:roomLots(world),roomVisited:new Map(),noise:new Map(),lastLootNoise:0,nextId:1000,random:rng(seed),lastSecond:-1};
}
export function leave(r,key){
 const p=r.parties.get(key);
 if(!p)return;
 cancelSweep(p.bag);retire(r,p);
 if(p.team.length){const ids=new Set(p.team.map(u=>u.id));r.state.units=r.state.units.filter(u=>!ids.has(u.id));}
 r.parties.delete(key);
}
export function join(r,key,c,rival=null,deployment=null){
 if(r.parties.has(key))return r.parties.get(key);
 const site=r.world.sites.find(s=>s.kind==='start'&&s.id===c.goal);
 if(!site)throw Error('Choose a blue watch post.');
 const taken=new Set([1]); // Undead
 // Admission is serialized here. Offline squads still occupy their seats until their runs settle.
 let players=0;
 for(const p of r.parties.values()){
  if(p.done)continue;
  taken.add(p.owner);
  if(!p.rival)players++;
 }
 if(!rival&&players>=playerSquadLimit)
  throw Error('Map full ('+playerSquadLimit+' squads). Try again soon. Your entry is safe.');
 let owner=0;
 while(taken.has(owner))owner++;
 const pos=deploy(site.id);
 // Spread simultaneous arrivals within the selected 400-unit watch post.
 const nearby=r.state.units.filter(u=>Math.abs(u.x-pos.x)<200&&Math.abs(u.y-pos.y)<200).length;
 if(nearby){
  const angle=r.nextId*2.399963229728653;
  pos.x+=100*Math.cos(angle);
  pos.y+=150*Math.sin(angle);
 }
 const types=Array.isArray(c.types)&&c.types.length&&c.types.length<=3&&c.types.every(t=>['bruiser','rogue','ranged'].includes(t))?c.types:['bruiser','rogue','ranged'];
 const squad=deployment?structuredClone(deployment.squad):types.map(makeChassis),random=rng(r.seed+owner);
 const center=deploy(site.id);
 const start=squad.length<=3?pos:{x:center.x+(pos.x-center.x)*.25,y:center.y+(pos.y-center.y)*.25};
 const preferredTint=normalizeTeamTint(deployment&&Object.hasOwn(deployment,'tint')?deployment.tint:deployment?.outfit?.tint);
 // Automatic outfits retain the old local/undead/contact palette, limiting
 // tinted atlas churn on low-end phones. Explicit shades stay fixed per run.
 const displayTint=preferredTint?resolveTeamTint(preferredTint,[...r.parties.values()].filter(p=>!p.done).map(p=>p.displayTint)):undefined;
 const team=squad.map((chassis,i)=>{
  const point=formationPoint(start,i,squad.length,squad.length<=3?64:60);
  const u=initializeUnit(chassis,owner,r.nextId++,squad.length,point,r.arena,random);
  const fit=outfitForChassis(deployment?.outfit,u.type);
  if(fit)u.menuOutfitOverride=fit;
  if(displayTint)u.displayTint=displayTint;
  return u;
 });
 const state=Object.create(r.state);
 state.exploration={goals:{},partyOwner:owner};
 const bag={...r.stock,items:[],carryLimit};
 // The existing contact label displays the suffix of the run ID.
 const runId=r.epoch+'-'+(rival?'AI':'')+team[0].id;
 const p={runId,rival,owner,displayTint,state,world:r.world,arena:r.arena,team,bag,queue:[],stance:'Normal',directive:'Rally',message:'',lastPlayerAt:r.clock};
 r.state.players[owner]={name:'Your squad',hp:100,squad};r.state.damageDealt[owner]=0;
 p.signalFixture=cache=>ringFixture(r,cache);p.fixtureClock=()=>r.clock;
 beginRun(p,r.state.time);register(r,p);
 r.state.units.push(...team);r.parties.set(key,p);
 command(p,{action:'Stance',value:c.stance??'Normal'},null);
 command(p,{action:'Default',value:c.hostility??'Neutral'},null);
 p.message='Deployed at '+site.name+'. Long-press for orders.';
 return p;
}
export function advance(r,clock,dt=STEP,combat=tick){
 const s=r.state;
 r.clock=clock;refreshStock(r);
 const second=Math.floor(clock);
 let active=[...r.parties.values()].filter(p=>!p.done);
 if(second!==r.lastSecond||!active.some(p=>!p.rival)){
  updateRivals(r,join,leave,lifetime);
  active=[...r.parties.values()].filter(p=>!p.done);
 }
 if(!active.length){s.units=[];s.projectiles=[];s.zones=[];s.exploration.patrols={};r.noise.clear();r.clues.previous.clear();idleEvents(r);updateEnvironment(r);updateBellChallenges(r);return;}
 if(second!==r.lastSecond){
  r.lastSecond=second;
  updateEnvironment(r);
  patrols(r);
  updateEvents(r);
  updateBellChallenges(r);
 }
 s.exploration.goals={};
 s.exploration.marches=new Map();
 for(const p of active){
  prepare(p);
  const {march}=p.state.exploration;
  if(march&&["Rally","Regroup","Investigate","Avoid"].includes(p.directive))s.exploration.marches.set(p.owner,{march,team:p.team,pace:marchPace(p)});
  Object.assign(s.exploration.goals,p.state.exploration.goals);
  prepareLeash(p,s.exploration.goals);
 }
 eventGoals(r);
 reviewTargets(s);
 s.stepSeconds=dt;
 s.extractionQuanta=(s.extractionQuanta??0)+Math.round(dt/STEP);
 combat(s,dt);
 combatNoise(r,s.visualEvents);
 const dead=s.units.filter(u=>u.hp<=0);
 eventDeaths(r,dead);bellDeaths(r,dead);
 for(const u of dead)delete s.exploration.patrols[u.id];
 s.units=s.units.filter(u=>u.hp>0);
 for(const p of active){
  resolveParty(p,dead,clock);
  if(p.done)retire(r,p);
  if(Object.hasOwn(p.state,'units')){
   s.units=p.state.units;delete p.state.units;
  }
 }
 updateClues(r);
 s.events.length=0;s.eliminations.length=0;
 return dead;
}

