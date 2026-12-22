import {tick,STEP,rng,distance,makeChassis} from '../src/simulation.js?v=engine-360-r16';
import {generateWorld} from '../src/expedition/world.js';
import {landscape,deploy} from '../src/expedition/travel.js';
import {encounter} from '../src/expedition/undead.js';
import {createMenuEncounter} from '../src/browser/menu-encounter.js';
import {pack,restock} from '../src/expedition/loot.js';
import {cancelSweep} from '../src/expedition/sweep.js';
import {command,prepare,resolveParty} from './extraction-party.js';
import {patrols} from './extraction-pressure.js';

// Owner 1 belongs to the undead.
const squadOwners=[0,2,3,4,5,6,7,8,9,10];
export const lifetime=90*60;
export const rotation=now=>Math.floor(now/(lifetime*1000));
export const mapSeed=epoch=>Math.imul(epoch,0x9e3779b1)>>>0;
export function createWorld(epoch,clock=0){
 const seed=mapSeed(epoch),world=generateWorld(seed),arena=landscape(world);
 const origin=deploy(world.sites.find(s=>s.kind==='start').id);
 const {state}=encounter(arena,origin,seed);
 state.units=[];state.time=clock;state.exploration.partyOwner=-1;
 return {epoch,clock,world,arena,state,seed,stock:pack(world),factory:encounter(arena,origin,seed),
  parties:new Map(),cooldown:new Map(),nextId:1000,random:rng(seed),lastSecond:-1};
}
export function leave(r,key){
 const p=r.parties.get(key);
 if(!p)return;
 cancelSweep(p.bag);
 if(!p.done)r.state.units=r.state.units.filter(u=>u.owner!==p.owner);
 r.parties.delete(key);
}
export function join(r,key,c){
 if(r.parties.has(key))return r.parties.get(key);
 const owner=squadOwners.find(i=>![...r.parties.values()].some(p=>!p.done&&p.owner===i));
 if(owner==null)throw Error('Map full. Try again shortly.');
 const starts=r.world.sites.filter(s=>s.kind==='start');
 let site=starts.find(s=>s.id===c.goal);
 if(!site)throw Error('Choose a blue watch post.');
 const free=s=>!r.state.units.some(u=>u.owner!==1&&distance(u,deploy(s.id))<800);
 if(!free(site))site=starts.find(free);
 if(!site)throw Error('All watch posts are occupied.');
 const pos=deploy(site.id);
 const types=Array.isArray(c.types)&&c.types.length&&c.types.length<=3&&c.types.every(t=>['bruiser','rogue','ranged'].includes(t))?c.types:['bruiser','rogue','ranged'];
 const startsAt=types.map((_,i)=>({x:pos.x+(i-(types.length-1)/2)*64,y:pos.y}));
 const template=createMenuEncounter(types.map(t=>makeChassis(t)),r.seed+owner,null,{arena:r.arena,starts:startsAt});
 const team=template.battle.units;
 for(const u of team){u.id=r.nextId++;u.owner=owner;}
 const state=Object.create(r.state);
 state.exploration={goals:{},partyOwner:owner};
 const bag={...r.stock,items:[]};
 const p={runId:r.epoch+'-'+team[0].id,owner,state,world:r.world,arena:r.arena,team,bag,queue:[],stance:'Normal',directive:'Rally',message:'Deployed at '+site.name+'. Tap Orders, then choose a point.'};
 r.state.players[owner]=template.battle.players[0];r.state.damageDealt[owner]=0;
 r.state.units.push(...team);r.parties.set(key,p);
 command(p,{action:'Stance',value:c.stance??'Normal'});
 p.message='Deployed at '+site.name+'. Tap Orders, then choose a point.';
 return p;
}
export function advance(r,clock){
 const s=r.state,active=[...r.parties.values()].filter(p=>!p.done);
 r.clock=clock;
 if(!active.length){s.units=[];s.projectiles=[];s.zones=[];s.exploration.patrols={};return;}
 if(Math.floor(clock)!==r.lastSecond){
  r.lastSecond=Math.floor(clock);
  restock(r.stock,r.world,clock,new Set(active.map(p=>p.room?.id)));
  patrols(r);
 }
 s.exploration.goals={};
 for(const p of active){
  prepare(p);
  Object.assign(s.exploration.goals,p.state.exploration.goals);
 }
 tick(s,STEP);
 const dead=s.units.filter(u=>u.hp<=0);
 for(const u of dead)delete s.exploration.patrols[u.id];
 s.units=s.units.filter(u=>u.hp>0);
 for(const p of active){
  resolveParty(p,dead);
  if(Object.hasOwn(p.state,'units')){
   s.units=p.state.units;delete p.state.units;
  }
 }
 s.events.length=0;s.eliminations.length=0;
 return dead;
}
