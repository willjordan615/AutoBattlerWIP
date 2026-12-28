import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join,leave,advance} from '../server/extraction-world.js';
import {environmentPlan,updateEnvironment,environmentFrame,environmentPressure} from '../server/extraction-environment.js';
import {snapshot} from '../server/extraction-stream.js';
import {deploy} from '../src/expedition/travel.js';
import {containers} from '../src/expedition/furniture.js';
import {collect,restock} from '../src/expedition/loot.js';
import {patrols,undeadBudget} from '../server/extraction-pressure.js';
import {environmentNotice,drawEnvironment} from '../src/expedition/environment-visual.js';

function fixture(kind='wreck',seed=123){
 const r=createWorld(seed),e=r.environment.plan.find(e=>e.kind===kind);
 const p=join(r,'a',{goal:r.world.sites[0].id,types:['bruiser']});
 r.clock=r.state.time=e.start;
 Object.assign(p.team[0],deploy(e.site));
 return {r,e,p};
}
test('environmental schedule is reproducible, geographically separated, bounded and independent of the elite plan',()=>{
 const kinds=new Set();
 for(let seed=0;seed<50;seed++){
  const r=createWorld(seed),plan=r.environment.plan;
  assert.deepEqual(plan,environmentPlan(r.seed,r.world));
  assert.ok(plan.length>=90&&plan.length<=108);
  for(const e of plan){
   kinds.add(e.kind);assert.ok(r.stock.caches.has(e.site));
   assert.ok(e.start<e.end&&e.end<=5400&&e.end-e.start<=110);
   assert.ok(!r.dynamic.plan.some(x=>x.key===e.key));
   for(const other of plan.filter(x=>x!==e&&x.start<e.end&&e.start<x.end)){
    const a=deploy(e.site),b=deploy(other.site);
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>1600);
   }
  }
  for(let t=0;t<5400;t+=10)assert.ok(plan.filter(e=>e.start<=t&&t<e.end).length<=3);
 }
 assert.deepEqual(kinds,new Set(['fire','wreck','grave','distress']));
});
test('event cache grants once to shared stock, is collected once, survives restock and expires without touching ordinary items',()=>{
 for(const kind of ['fire','wreck','grave','distress']){
  const {r,e,p}=fixture(kind),main=r.stock.caches.get(e.site);
  updateEnvironment(r);updateEnvironment(r);
  const grant=r.environment.grants.get(e.key);assert.ok(grant);
  const items=grant.cache.items.filter(i=>i.eventKey===e.key);
  assert.ok(items.length>0);assert.ok(items.reduce((n,i)=>n+i.value,0)<=45);
  const b=join(r,'b',{goal:r.world.sites[1].id,types:['rogue']});
  const site=[...r.world.rooms,...r.world.stashes].find(s=>s.id===e.site);
  Object.assign(p.team[0],grant.cache.center);Object.assign(b.team[0],grant.cache.center);
  collect(p.bag,p,site,p.team[0],grant.cache);r.state.time+=3;
  const finds=collect(p.bag,p,site,p.team[0],grant.cache);
  assert.equal(finds.filter(i=>i.eventKey===e.key).length,items.length);
  Object.assign(p.team[0],deploy(e.site));
  assert.equal(environmentFrame(r,p.team).find(x=>x.key===e.key)?.available,false);
  assert.equal((collect(b.bag,b,site,b.team[0],grant.cache)??[]).length,0);
  restock(r.stock,r.world,Math.ceil((r.state.time+1)/600)*600);updateEnvironment(r);
  assert.ok(!containers(main).some(c=>c.items.some(i=>i.eventKey===e.key)));
  assert.equal(p.bag.items.filter(i=>i.eventKey===e.key).length,items.length);
  const trial=fixture(kind);updateEnvironment(trial.r);
  const cache=trial.r.environment.grants.get(trial.e.key).cache;
  const ordinary=cache.items.filter(i=>i.eventKey!==trial.e.key);
  trial.r.clock=trial.e.end;updateEnvironment(trial.r);
  assert.deepEqual(cache.items,ordinary);assert.ok(!trial.r.environment.grants.has(trial.e.key));
 }
});
test('events are not exposed before deployment or from distant parties, and fresh maps clear the state',()=>{
 const {r,e,p}=fixture('fire');
 updateEnvironment(r);
 assert.ok(environmentFrame(r,p.team).some(x=>x.key===e.key&&x.seen));
 assert.ok(snapshot(r,p).environment.some(x=>x.key===e.key));
 assert.equal(snapshot(r).environment,undefined);
 const far={x:deploy(e.site).x+3000,y:deploy(e.site).y,hp:100};
 assert.ok(!environmentFrame(r,[far]).some(x=>x.key===e.key));
 const grant=r.environment.grants.get(e.key);
 leave(r,'a');advance(r,r.clock);
 const other=join(r,'a',{goal:r.world.sites[0].id,types:['bruiser']});
 Object.assign(other.team[0],deploy(e.site));updateEnvironment(r);
 assert.equal(r.environment.grants.get(e.key),grant);
 r.clock=e.end;updateEnvironment(r);assert.ok(!snapshot(r,other).environment.some(x=>x.key===e.key));
 assert.equal(createWorld(r.epoch+1).environment.grants.size,0);
});
test('local danger stays within existing undead budget and uses established noise system',()=>{
 const {r,e,p}=fixture('grave');
 r.clock=r.state.time=Math.ceil(e.start/10)*10;
 updateEnvironment(r);
 assert.equal(environmentPressure(r,p.team[0])?.kind,'grave');
 assert.ok([...r.noise.values()].some(n=>n.kind==='grave'));
 for(let i=0;i<15;i++){r.clock+=10;updateEnvironment(r);patrols(r);}
 assert.ok(r.state.units.filter(u=>u.owner===1&&u.chassis.aiPolicy==='shambler').length<=undeadBudget);
});
test('discovery plaque is one per event per run; hidden visual effects issue no draw calls',()=>{
 const country={},e={key:'event',kind:'fire',title:'Burning cottage',site:100,seen:true};
 assert.equal(environmentNotice(country,{runId:'one',environment:[e]},false,false).title,e.title);
 assert.equal(environmentNotice(country,{runId:'one',environment:[e]},false,false),null);
 assert.equal(environmentNotice(country,{runId:'two',environment:[e]},true,false),null);
 let draws=0;
 const g=new Proxy({}, {get(t,k){return t[k]??(()=>{if(k==='fill'||k==='fillRect'||k==='stroke')draws++;});},set(t,k,v){t[k]=v;return true;}});
 const p=deploy(e.site),view={left:p.x/20-100,top:p.y/20-100,z:1,width:200,height:200};
 drawEnvironment(g,view,[{...e,seen:false}],0,false);assert.equal(draws,0);
 drawEnvironment(g,view,[e],0,false);assert.ok(draws>0&&draws<20);
});
