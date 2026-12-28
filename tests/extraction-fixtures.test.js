import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join,leave,advance} from '../server/extraction-world.js';
import {command,resolveParty} from '../server/extraction-party.js';
import {fixtureTypes,fixtureAction} from '../src/expedition/fixtures.js';
import {fixtureUseful} from '../src/expedition/fixture-effects.js';
import {collect,restock} from '../src/expedition/loot.js';
import {open,W} from '../src/expedition/world.js';
import {deploy} from '../src/expedition/travel.js';
import {storyArtwork} from '../src/expedition/story-art.js';
import {snapshot} from '../server/extraction-stream.js';
import {idleChoice} from '../server/extraction-autonomy.js';
import {bellDeaths,updateBellChallenges,bellWaves} from '../server/extraction-fixture-bell.js';
import {undeadBudget} from '../server/extraction-pressure.js';
import {stats} from '../src/simulation.js';
import {nearbyAction} from '../src/expedition/field-feedback.js';
import {knownSites} from '../src/expedition/story-sites.js';

function setup(kind,types=['bruiser']){
 const r=createWorld(123),site=r.world.fixtures.find(s=>s.fixture===kind),cache=r.stock.caches.get(site.id);
 const a=join(r,'a',{goal:r.world.sites[0].id,types});
 r.state.time=r.clock=100;
 for(const [i,u] of a.team.entries())Object.assign(u,{x:cache.center.x+i*25,y:cache.center.y});
 return {r,a,site,cache,u:a.team[0]};
}
function finish(r,a,site,cache,u){
 collect(a.bag,a,site,u,cache);r.state.time+=3;r.clock+=3;
 return collect(a.bag,a,site,u,cache);
}
test('fixtures use existing solid scenery and distinct open approaches, every type present across seeded rotation maps',()=>{
 for(let i=0;i<60;i++){
  const r=createWorld(i),w=r.world;
  assert.equal(w.stashes.length,8);assert.equal(r.stock.cycle.length,9);
  assert.ok(w.fixtures.length>=10&&w.fixtures.length<=30);
  assert.equal(new Set(w.fixtures.map(s=>s.id)).size,w.fixtures.length);
  for(const kind of Object.keys(fixtureTypes))assert.ok(w.fixtures.some(s=>s.fixture===kind));
  const sites=new Set([...w.sites,...w.rooms,...w.stashes].map(s=>s.id));
  for(const s of w.fixtures){
   assert.equal(s.id,s.lot+W);assert.ok(w.blocked.has(s.lot)&&open(w,s.id)&&!sites.has(s.id));
   assert.ok(!w.fields.some(f=>f.patches.some(p=>p.id===s.id)));
   assert.equal(storyArtwork(w).props.get(s.lot).kind,s.fixture);
   assert.equal(r.stock.caches.get(s.id).fixture,s.fixture);
  }
  assert.deepEqual(w.fixtures,createWorld(i).world.fixtures);
 }
});
test('well restores the most wounded nearby fighter once, leaves full-health resource available, and respects cooldown',()=>{
 const {r,a,site,cache,u}=setup('well',['bruiser','rogue']);
 const v=a.team[1];assert.equal(fixtureUseful(a,site,cache,true),false);
 assert.deepEqual(finish(r,a,site,cache,u),[]);assert.equal(cache.refillAt,null);
 u.hp=u.maxHp*.45;v.hp=v.maxHp*.7;
 assert.equal(fixtureUseful(a,site,cache,true),true);
 const hp=u.hp,vhp=v.hp,other=join(r,'b',{goal:r.world.sites[1].id,types:['bruiser']});
 Object.assign(other.team[0],cache.center);other.team[0].hp*=.5;
 finish(r,a,site,cache,u);assert.ok(Math.abs(u.hp-hp-u.maxHp*.25)<1e-6);assert.equal(v.hp,vhp);
 const deadline=cache.refillAt;assert.equal(deadline,600);
 const before=other.team[0].hp;finish(r,other,site,cache,other.team[0]);assert.equal(other.team[0].hp,before);
 restock(r.stock,r.world,deadline-1);assert.equal(cache.refillAt,deadline);
 restock(r.stock,r.world,deadline);assert.equal(cache.refillAt,null);
});
test('campfire heals only nearby survivors and an interrupted search never spends the shared resource',()=>{
 const {r,a,site,cache,u}=setup('campfire',['bruiser','rogue','ranged']);
 a.team.forEach(v=>{v.hp*=.5;});a.team[2].x+=1000;
 collect(a.bag,a,site,u,cache);u.hp-=1;r.state.time+=3;r.clock+=3;
 assert.equal(collect(a.bag,a,site,u,cache),undefined);assert.equal(cache.refillAt,null);
 const before=a.team.map(v=>v.hp);finish(r,a,site,cache,u);
 assert.ok(a.team[0].hp>before[0]&&a.team[1].hp>before[1]);assert.equal(a.team[2].hp,before[2]);assert.equal(cache.refillAt,600);
});
test('shrine ward is bounded and rack awards ordinary finite equipment, not a new currency source',()=>{
 const s=setup('shrine');finish(s.r,s.a,s.site,s.cache,s.u);
 assert.equal(s.u.shield,15);assert.equal(s.u.shieldUntil-s.r.state.time,25);assert.equal(s.a.bag.value,0);
 const t=setup('rack');const item=t.cache.items[0];
 assert.equal(finish(t.r,t.a,t.site,t.cache,t.u)[0],item);
 assert.equal(t.u.chassis.mods[item.kind],1);assert.equal(t.cache.refillAt,600);
 const deadline=t.cache.refillAt;restock(t.r.stock,t.r.world,deadline-1);assert.equal(t.cache.refillAt,deadline);
 restock(t.r.stock,t.r.world,deadline);assert.equal(t.cache.items.length,1);
 assert.notEqual(t.cache.items[0].kind,item.kind);
});
test('bell is manual only, uses existing local noise, and interaction orders can be canceled',()=>{
 const {r,a,site,cache,u}=setup('bell');
 assert.equal(fixtureUseful(a,site,cache,true),false);
 assert.match(fixtureAction(site),/3 waves/);
 assert.notEqual(idleChoice(a,[])?.site?.id,site.id);
 command(a,{action:'Investigate',goal:site.id},100);
 for(const q of a.team)Object.assign(q,a.state.exploration.goals[q.id]);resolveParty(a,[],101);
 assert.equal(a.room,null);
 Object.assign(u,cache.center);command(a,{action:'Loot',goal:site.id},102);assert.equal(a.room,site);
 resolveParty(a,[],102);
 command(a,{action:'Hold'},103);assert.equal(cache.search,null);assert.equal(cache.refillAt,null);
 Object.assign(u,cache.center);finish(r,a,site,cache,u);
 assert.ok([...r.noise.values()].some(e=>e.kind==='field-bell'));assert.equal(cache.refillAt,600);
 const before=r.state.units.length;assert.equal(before,1);assert.equal(a.bag.value,0);
});
test('fixture frame is local and UI actions reuse the existing interaction command',()=>{
 const {r,a,site,cache,u}=setup('well');
 const d=snapshot(r,a);assert.ok(d.stashes.some(x=>x.id===site.id));assert.ok(!d.bag.caches.some(x=>x[0]===site.id));
 assert.equal(snapshot(r).stashes,undefined);
 assert.ok(!knownSites(r.world,[]).some(s=>s.id===site.id));
 const action=nearbyAction({room:null,team:[u],drops:[],sites:[site],doors:s=>[s.id],position:deploy});
 assert.equal(action.label,fixtureAction(site));assert.equal(action.label,'Drink');
 u.x+=3000;assert.ok(!snapshot(r,a).stashes.some(x=>x.id===site.id));
 const deadline=1000;cache.refillAt=deadline;leave(r,'a');assert.equal(r.stock.caches.get(site.id).refillAt,deadline);
});

test('three dense bell waves unlock one shared relic chest, never exceed the ordinary budget, and cannot be claimed twice',()=>{
 const {r,a,site,cache,u}=setup('bell');finish(r,a,site,cache,u);
 const c=r.bellChallenges.get(site.id);assert.ok(c);assert.equal(cache.bellReward,undefined);
 let count=0;
 for(const [wave,size] of bellWaves.entries()){
  count+=size;
  for(let i=0;i<12&&c.spawned<count;i++){r.clock+=3;r.state.time+=3;updateBellChallenges(r,undeadBudget);}
  assert.equal(c.spawned,count);
  const enemies=r.state.units.filter(x=>c.ids.has(x.id));
  assert.equal(enemies.length,size);
  assert.ok(r.state.units.filter(x=>x.owner===1&&x.chassis.aiPolicy==='shambler').length<=undeadBudget);
  assert.ok(enemies.every(x=>x.fixtureBell===site.id));
  r.clock+=3;updateBellChallenges(r);assert.equal(c.spawned,count);
  enemies.forEach(x=>{x.hp=0;});bellDeaths(r,enemies);bellDeaths(r,enemies);
  r.state.units=r.state.units.filter(x=>x.hp>0);
  r.clock+=1;updateBellChallenges(r);
  assert.equal(c.killed,count);
  if(wave<bellWaves.length-1){assert.ok(!cache.bellReward);assert.equal(cache.bellPhase,'calling');}
 }
 assert.equal(cache.bellReward,true);assert.equal(cache.refillAt,null);assert.equal(cache.items.reduce((n,i)=>n+i.value,0),220);
 const frame=snapshot(r,a).stashes.find(x=>x.id===site.id);assert.equal(frame.bellReward,true);
 assert.equal(fixtureAction(knownSites(r.world,[cache]).find(x=>x.id===site.id)),'Claim');
 const finds=finish(r,a,site,cache,u);assert.equal(finds.reduce((n,i)=>n+i.value,0),220);
 assert.equal(a.bag.value,220);assert.equal(cache.bellReward,false);assert.equal(cache.items.length,0);
 updateBellChallenges(r);assert.equal(r.bellChallenges.size,0);
 for(const time of [600,1200,4800]){
  r.clock=r.state.time=time;restock(r.stock,r.world,time);
  assert.equal(fixtureUseful(a,site,cache),false);
  assert.equal(a.signalFixture(cache),false);
  assert.equal(finish(r,a,site,cache,u),undefined);assert.equal(a.bag.value,220);
 }
});
test('bell abandonment or vanished enemies do not unlock a chest; full budget is respected',()=>{
 const {r,a,site,cache,u}=setup('bell');finish(r,a,site,cache,u);
 for(let i=0;i<undeadBudget;i++)r.state.units.push({id:4000+i,owner:1,hp:10,x:0,y:0,chassis:{aiPolicy:'shambler'}});
 r.clock+=3;updateBellChallenges(r);assert.equal(r.state.units.filter(x=>x.owner===1).length,undeadBudget);
 assert.equal(r.bellChallenges.get(site.id).spawned,0);
 r.state.units=r.state.units.filter(x=>x.owner!==1);r.clock+=3;updateBellChallenges(r);
 const c=r.bellChallenges.get(site.id);assert.ok(c.ids.size>0);
 r.state.units=r.state.units.filter(x=>!c.ids.has(x.id));r.clock+=1;updateBellChallenges(r);
 assert.equal(r.bellChallenges.size,0);assert.ok(!cache.bellReward);
 const t=setup('bell');finish(t.r,t.a,t.site,t.cache,t.u);
 t.u.x+=4000;t.r.clock++;updateBellChallenges(t.r);
 assert.equal(t.r.bellChallenges.size,0);assert.ok(!t.cache.bellReward);
});

test('three dense bell waves are defeatable by an area-clear build in an actual shared-engine encounter',()=>{
 const {r,a,site,cache,u}=setup('bell',['bruiser','rogue','ranged']);
 a.team.forEach((q,i)=>Object.assign(q,{x:cache.center.x+(i-1)*50,y:cache.center.y}));Object.assign(u,cache.center);
 Object.assign(a.team[0].chassis.mods,{whirlwind:2,area:3,damage:3,hp:3,siphon:2});
 Object.assign(a.team[1].chassis.mods,{quake:2,area:3,damage:3,hp:2,siphon:2});
 Object.assign(a.team[2].chassis.mods,{projectiles:3,piercing:4,damage:3,hp:2,siphon:2});
 a.team[0].chassis.passives.push('whirlwind');a.team[1].chassis.passives.push('quake');
 for(const q of a.team){q.maxHp=stats(q).hp;q.hp=q.maxHp;}
 finish(r,a,site,cache,u);const start=r.clock,fighters=a.team.slice();
 command(a,{action:'Stance',value:'Aggressive'},start);command(a,{action:'Hold'},start);
 for(let i=1;i<=3000&&!cache.bellReward&&!a.done;i++)advance(r,start+i*.1,.1);
 assert.ok(cache.bellReward);assert.equal(r.bellChallenges.get(site.id).killed,42);
 assert.ok(a.team.length>0);
 assert.ok(fighters[2].combatStats.moduleHits.piercing>0&&fighters[2].combatStats.moduleHits.projectiles>0);
});
