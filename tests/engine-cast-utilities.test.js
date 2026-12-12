import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,STEP,spawn,tick,makeChassis,stats,teamPercent,morphologyTier} from '../src/simulation.js?v=engine-360-r16';
import {catalog,createMatch,assign} from '../src/headless.js?v=engine-360-r16';
import {CAST_KEYS,CAST_UTILITIES,castCooldown,ABILITY_PROFILES,supportsModifier,hitProc} from '../src/engine/cast-definitions.js?v=engine-360-r16';
import {considerCast,advanceCast,advanceCastEffects,castAftermath,resolveHookContact} from '../src/engine/cast-utilities.js?v=engine-360-r16';
import {resolveAttackModules} from '../src/engine/effects.js?v=engine-360-r16';
import {advanceProjectiles} from '../src/engine/projectiles.js?v=engine-360-r16';
import {applyTerrainEffects,prepareTerrainStep} from '../src/engine/terrain-effects.js?v=engine-360-r16';
import {cardDetail,cardSummary} from '../src/module-info.js';
import {createGlossaryBattle} from '../src/browser/glossary-scenarios.js';
function fixture(key){
 const c=makeChassis('bruiser');c.passives.push(key);c.mods[key]=1;
 const a=makeChassis('ranged'),e=makeChassis('bruiser'),z=makeChassis('rogue');
 e.passives.push('dash');e.mods.dash=1;
 if(key==='exchange'){a.type='rogue';e.type='ranged';}
 const b=spawn([{name:'Blue',hp:100,squad:[c,a]},{name:'Red',hp:100,squad:[e,z]}],ARENAS[0],17);
 const [u,ally,t,other]=b.units;
 Object.assign(u,{x:300,y:260,cd:1});
 Object.assign(ally,{x:300,y:212,cd:1});
 Object.assign(t,{x:key==='hook'||key==='exchange'?420:355,y:260,cd:1});
 Object.assign(other,{x:300,y:320,cd:1});
 return {b,u,ally,t,other};
}
test('all cast cards equip, describe, stack and occupy ordinary utility slots',()=>{
 assert.equal(CAST_KEYS.length,12);
 for(const key of CAST_KEYS){
  const card=catalog.find(c=>c.kind==='utility'&&c.key===key);assert.ok(card,key);
  assert.match(cardDetail(card),/Cast /);assert.match(cardSummary(card),/cast/);
  const m=createMatch(['bruiser','rogue'],17);
  function equip(){m.phase='draft';m.draft={pool:[{...card,uid:'test'}],order:[0],turn:0,picks:[]};assign(m,0,'test',0,0);}
  equip();equip();const c=m.players[0].squad[0];
  assert.equal(c.mods[key],2);assert.deepEqual(c.passives,[key]);if(key==='summon'){assert.equal(card.name,'Utility: Necromancy');assert.equal(CAST_UTILITIES[key].cast,1);assert.equal(castCooldown(key,1),15);assert.equal(castCooldown(key,2),15);assert.match(cardDetail(card),/two copies: 15\.0s/);assert.match(cardSummary(card),/same cooldown/);assert.doesNotMatch(cardDetail(card),/halves the cooldown/);}else assert.ok(castCooldown(key,2)<CAST_UTILITIES[key].cooldown);
 }
});
test('every spell commits a windup and releases through real shared simulation',()=>{
 for(const key of CAST_KEYS){
  const {b,u,ally,t,other}=fixture(key);
  if(key==='exchange'){ally.x=300;ally.y=215;ally.cd=.1;}
  if(key==='summon')other.hp=0;
  const before=JSON.stringify(b.players);
  assert.equal(considerCast(b,u,t,stats(u),[t,other],{incoming:100,close:[t,other]}),true,key+' starts');
  assert.equal(u.cast.key,key);
  assert.equal(u.cast.until,CAST_UTILITIES[key].cast);
  assert.equal(u.attack,null);
  assert.equal(b.visualEvents.at(-1).phase,'windup');
  const attacks=[];const hp=t.hp;assert.equal(advanceCast(b,u,attacks),true);
  assert.equal(attacks.length,0);assert.equal(t.hp,hp);
  b.time=u.cast.until;advanceCast(b,u,attacks);
  assert.equal(u.cast,null,key);
  assert.ok(b.visualEvents.some(e=>e.ability===key&&e.phase==='release'),key+' releases');
  assert.equal(JSON.stringify(b.players),before,key+' does not mutate draft');
  switch(key){
   case 'hook':{assert.equal(t.x,420);assert.equal(b.projectiles[0].utility,'hook');for(let i=0;i<20&&b.projectiles.length;i++){b.time+=STEP;advanceProjectiles(b,STEP,attacks,resolveHookContact);}assert.ok(t.hookPull);assert.ok(t.ricochetStunUntil>b.time+.39);for(let i=0;i<7;i++){b.time+=STEP;castAftermath(b,STEP,attacks);}assert.ok(t.x<420);assert.equal(attacks.length,0);break;}
   case 'whirlwind':assert.equal(attacks.length,2);break;
   case 'phantom':assert.equal(attacks.length,1);break;
   case 'quake':assert.equal(b.zones[0].spellKey,key);break;
   case 'suppress':assert.ok(t.suppressedUntil>b.time);break;
   case 'exchange':assert.equal(u.x,420);assert.equal(t.x,300);break;
   case 'tether':assert.equal(u.tether.targetId,t.id);castAftermath(b,STEP,attacks);assert.ok(attacks.length);break;
   case 'echo':assert.ok(u.echoUntil>b.time);break;
   case 'hex':assert.equal(morphologyTier(t),-1);assert.equal(t.hexUntil,b.time+3);break;
   case 'stasis':assert.ok(u.stasisUntil>b.time);break;
   case 'summon':{const s=b.units.find(v=>v.summonedBy===u.id);assert.ok(s);assert.equal(s.chassis.aiPolicy,'shambler');assert.equal(s.hp,other.maxHp*.5);assert.ok(Math.abs(stats(s).damage-stats(other).damage*.25)<1e-9);assert.equal(s.type,other.type);assert.equal(s.appearanceOwner,other.owner);assert.equal(s.raisedFromId,other.id);assert.equal(s.bodyModOverride,'withered');assert.ok(other.raisedWithered);assert.equal(teamPercent(b,0),1);b.time+=12;advanceCastEffects(b);assert.ok(s.hp>0);const hp=s.hp;u.hp=0;advanceCastEffects(b);assert.equal(s.hp,hp);assert.equal(s.owner,-1);break;}
   case 'enlarge':assert.equal(morphologyTier(ally),1);break;
  }
  if(key==='hex'||key==='enlarge'){const v=key==='hex'?t:ally;v.hp*=.5;b.time+=4;advanceCastEffects(b);assert.equal(morphologyTier(v),0);assert.ok(Math.abs(v.hp/v.maxHp-.5)<1e-8);}
 }
});
test('casting fizzles when target leaves reach, without changing build',()=>{
 const {b,u,t,other}=fixture('hook');considerCast(b,u,t,stats(u),[t,other],{incoming:0,close:[]});
 t.x=640;b.time=u.cast.until;advanceCast(b,u,[]);assert.equal(t.x,640);assert.ok(b.visualEvents.some(e=>e.phase==='fizzle'));
});
test('all glossary fixtures run the actual combat tick and remain finite',()=>{
 for(const key of CAST_KEYS){
  const card=catalog.find(c=>c.key===key&&c.kind==='utility'),b=createGlossaryBattle(card);
  for(let i=0;i<180;i++){tick(b,STEP);assert.ok(b.units.every(u=>Number.isFinite(u.hp+u.x+u.y+u.maxHp)),key);}
 }
});

test('Exchange refuses solo casts and fizzles when the last ally falls',()=>{
 const {b,u,ally,t,other}=fixture('exchange');ally.x=300;ally.y=215;ally.cd=.1;ally.hp=0;
 assert.equal(considerCast(b,u,t,stats(u),[t,other],{incoming:0,close:[]}),false);
 ally.hp=ally.maxHp;assert.equal(considerCast(b,u,t,stats(u),[t,other],{incoming:0,close:[]}),true);
 ally.hp=0;b.time=u.cast.until;advanceCast(b,u,[]);assert.equal(u.x,300);assert.equal(t.x,420);
});

test('Hex multiplies real incoming ground damage by 1.5 and expires',()=>{
 const {b,t}=fixture('hex');b.arena={name:'Hex damage test',obstacles:[],terrain:[{x:330,y:240,w:60,h:60,tags:['damage']}]};
 t.hp=t.maxHp;t.hexUntil=3;const hp=t.hp;applyTerrainEffects(b,.5,prepareTerrainStep(b));assert.ok(Math.abs(hp-t.hp-9)<1e-8);
 b.time=3;t.hp=t.maxHp;applyTerrainEffects(b,.5,prepareTerrainStep(b));assert.ok(Math.abs(t.maxHp-t.hp-6)<1e-8);
});

test('Hook uses real swept collision, misses moved targets, respects dodge and walls, and pulls over time',()=>{
 for(const mode of ['hit','move','dodge','wall','body']){
  const {b,u,t,other}=fixture('hook');assert.ok(considerCast(b,u,t,stats(u),[t,other],{incoming:0,close:[]}));
  b.time=u.cast.until;advanceCast(b,u,[]);assert.equal(t.x,420);assert.equal(b.projectiles.length,1);
  if(mode==='move')t.y+=70;
  if(mode==='dodge')t.evadingUntil=b.time+1;
  if(mode==='wall')b.arena={name:'blocked',obstacles:[{x:350,y:220,w:10,h:80}]};
  if(mode==='body')Object.assign(other,{x:372,y:260});
  for(let i=0;i<20&&b.projectiles.length;i++){b.time+=STEP;advanceProjectiles(b,STEP,[],resolveHookContact);}
  assert.equal(b.projectiles.length,0);
  assert.equal(!!t.hookPull,mode==='hit');assert.equal(!!other.hookPull,mode==='body');
  if(mode==='hit'){assert.equal(t.x,420);b.time+=STEP;castAftermath(b,STEP,[]);assert.ok(t.x<420&&t.x>348);for(let i=0;i<8;i++){b.time+=STEP;castAftermath(b,STEP,[]);}assert.ok(t.x>=348-1e-7&&t.x<420);assert.equal(t.hookPull,undefined);}
  else assert.equal(t.x,420);
 }
});

test('Hook inherits range, area, spread and ricochet without basic attack damage',()=>{
 const {b,u,t,other}=fixture('hook');Object.assign(u.chassis.mods,{range:2,area:2,projectiles:2,ricochet:2});
 t.x=490;other.hp=0;assert.ok(considerCast(b,u,t,stats(u),[t],{incoming:0,close:[]}));
 b.time=u.cast.until;advanceCast(b,u,[]);assert.equal(b.projectiles.length,3);
 for(const s of b.projectiles){assert.equal(s.remaining,196);assert.equal(s.radius,10);assert.equal(s.bounces,2);assert.equal(s.damage,0);assert.equal(s.volley,b.projectiles[0].volley);}
 assert.equal(new Set(b.projectiles.map(s=>s.vy)).size,3);
 const shot=b.projectiles.find(s=>Math.abs(s.vy)<1e-8);
 assert.ok(resolveHookContact(b,shot,t));assert.equal(resolveHookContact(b,shot,t),false);
 delete t.hookPull;assert.equal(resolveHookContact(b,shot,t),false,'one pull per target per cast');
});
test('ricochet Hook uses actual wall rebound, not damaging location effects',()=>{
 const {b,u,t,other}=fixture('hook');u.chassis.mods.ricochet=1;assert.ok(considerCast(b,u,t,stats(u),[t,other],{incoming:0,close:[]}));
 b.time=u.cast.until;advanceCast(b,u,[]);t.y+=90;
 b.arena={name:'rebound',obstacles:[{x:350,y:225,w:10,h:70}]};
 for(let i=0;i<8;i++){b.time+=STEP;advanceProjectiles(b,STEP,[],resolveHookContact);}
 const s=b.projectiles[0];assert.ok(s);assert.equal(s.bounces,0);assert.ok(s.vx<0);assert.equal(s.hookCorners.length,1);assert.equal(b.zones.length,0);
});

test('necromancy requires a fallen fighter, supports allies, and consumes each source once',()=>{
 const {b,u,ally,t,other}=fixture('summon');
 assert.equal(considerCast(b,u,t,stats(u),[t,other],{incoming:0,close:[]}),false);
 ally.hp=0;ally.menuOutfitOverride={hair:'test-hair',armor:'test-armor'};ally.chassis.mods.damage=3;
 assert.ok(considerCast(b,u,t,stats(u),[t,other],{incoming:0,close:[]}));
 assert.equal(u.cast.targetId,ally.id);b.time=u.cast.until;advanceCast(b,u,[]);
 const raised=b.units.find(v=>v.summonedBy===u.id);assert.ok(raised);
 assert.equal(raised.hp,ally.maxHp*.5);assert.ok(Math.abs(stats(raised).damage-stats(ally).damage*.25)<1e-9);
 assert.deepEqual(raised.menuOutfitOverride,ally.menuOutfitOverride);
 assert.equal(raised.owner,u.owner);assert.equal(raised.appearanceOwner,ally.owner);assert.equal(ally.hp,0);
 assert.equal(raised.chassis.aiPolicy,'shambler');assert.deepEqual(raised.chassis.passives,[]);
 raised.hp=0;u.mobilityCd.summon=0;b.time+=1;
 assert.equal(considerCast(b,u,t,stats(u),[t,other],{incoming:0,close:[]}),false);
});
test('two casters cannot raise the same fallen fighter',()=>{
 const {b,u,ally,t,other}=fixture('summon');other.hp=0;ally.chassis.passives.push('summon');ally.chassis.mods.summon=1;
 assert.ok(considerCast(b,u,t,stats(u),[t],{incoming:0,close:[]}));
 assert.ok(considerCast(b,ally,t,stats(ally),[t],{incoming:0,close:[]}));
 b.time=u.cast.until;advanceCast(b,u,[]);advanceCast(b,ally,[]);
 assert.equal(b.units.filter(v=>v.raisedFromId===other.id).length,1);
});

test('orphaned Withered persist, fight all player teams, and cannot add a standings entry',()=>{
 const {b,u,ally,t,other}=fixture('summon');other.hp=0;
 assert.ok(considerCast(b,u,t,stats(u),[t],{incoming:0,close:[]}));
 b.time=u.cast.until;advanceCast(b,u,[]);const s=b.units.find(v=>v.summonedBy===u.id);assert.ok(s);
 b.time+=10;advanceCastEffects(b);assert.equal(s.owner,u.owner);assert.ok(s.hp>0);
 u.hp=0;advanceCastEffects(b);assert.equal(s.owner,-1);assert.ok(s.hp>0);
 for(let i=0;i<60;i++){tick(b,STEP);assert.ok(b.units.every(v=>Number.isFinite(v.hp+v.x+v.y)));assert.equal(b.damageDealt.length,2);assert.ok(b.eliminations.every(e=>e.owner>=0));}
 assert.notEqual(s.focus,u.id);
});

test('Necromancy supports two living Withered per module, frees slots on defeat and neutralizes all on caster defeat',()=>{
 for(const copies of [1,2]){
  const {b,u,t,other}=fixture('summon');u.chassis.mods.summon=copies;
  for(const [i,[x,y]] of [[250,185],[355,185],[380,250],[360,345],[245,345]].entries()){
   b.units.push({...structuredClone(other),id:500+i,x,y,hp:0,reported:true});
  }
  const active=()=>b.units.filter(v=>v.summonedBy===u.id&&v.hp>0);
  function start(){u.mobilityCd.summon=0;return considerCast(b,u,t,stats(u),[t,other],{incoming:0,close:[]});}
  function finish(){b.time=u.cast.until;advanceCast(b,u,[]);}
  for(let i=0;i<copies*2;i++){assert.ok(start());finish();assert.equal(active().length,i+1);}
  assert.equal(start(),false,'living cap');
  const consumed=active()[0].raisedFromId;active()[0].hp=0;
  assert.ok(start(),'defeat frees a slot');finish();assert.equal(active().length,copies*2);
  assert.equal(b.units.filter(v=>v.raisedFromId===consumed).length,1,'a fallen source cannot be reused');
  b.time+=20;advanceCastEffects(b);assert.equal(active().length,copies*2);
  u.hp=0;advanceCastEffects(b);assert.ok(active().every(v=>v.owner===-1));
 }
});

test('Necromancy completes a one-second cast and cannot recast for fifteen seconds with either copy count',()=>{
 for(const copies of [1,2]){
  const {b,u,ally,t,other}=fixture('summon');u.chassis.mods.summon=copies;ally.hp=0;other.hp=0;
  const start=()=>considerCast(b,u,t,stats(u),[t],{incoming:0,close:[]});
  const count=()=>b.units.filter(v=>v.summonedBy===u.id).length;
  assert.ok(start());assert.equal(u.cast.until,1);assert.equal(u.mobilityCd.summon,15);
  b.time=1-STEP;advanceCast(b,u,[]);assert.equal(count(),0);
  b.time=1;advanceCast(b,u,[]);assert.equal(count(),1);
  b.time=15-STEP;assert.equal(start(),false);
  b.time=15;assert.ok(start());assert.equal(u.cast.until,16);
  b.time=16;advanceCast(b,u,[]);assert.equal(count(),2);
 }
});

test('ability compatibility distinguishes hits, geometry, contact, summons and triggered attacks',()=>{
 assert.deepEqual(Object.keys(ABILITY_PROFILES),CAST_KEYS);
 assert.ok(supportsModifier('hook','projectiles'));assert.ok(supportsModifier('hook','velocity'));assert.ok(!supportsModifier('hook','burning'));assert.ok(!supportsModifier('summon','projectiles'));
 assert.ok(supportsModifier('quake','area'));assert.ok(!supportsModifier('quake','chain'));
 assert.ok(supportsModifier('phantom','burning'));assert.ok(!supportsModifier('phantom','momentum'));
 assert.ok(supportsModifier('echo','piercing'));assert.ok(!supportsModifier('echo','followthrough'));assert.ok(!supportsModifier('echo','velocity','rogue'));
 assert.equal(hitProc({abilityKey:'echo',secondary:true},'burning'),0);
});
test('spell hits apply scaled effects without recursive secondary hits',()=>{
 for(const [key,proc] of [['whirlwind',.5],['phantom',1]]){
  const {b,u,t,other}=fixture(key);Object.assign(u.chassis.mods,{burning:1,chain:1,sunder:2,momentum:2});
  assert.ok(considerCast(b,u,t,stats(u),[t,other],{incoming:0,close:[]}));b.time=u.cast.until;
  const attacks=[];advanceCast(b,u,attacks);assert.ok(attacks.length);assert.ok(attacks.every(h=>h.abilityKey===key));
  const hits=resolveAttackModules(b,attacks);assert.equal(t.effects.burn.dps,2*proc);assert.equal(t.effects.sunder,2*proc);
  assert.ok(hits.every(h=>!h.moduleDamage?.momentum));const secondary=hits.filter(h=>h.secondary);assert.ok(secondary.length);
  assert.deepEqual(resolveAttackModules(b,secondary),secondary);
 }
});
test('Quake scales area and reach, not damage or hit effects',()=>{
 const {b,u,t,other}=fixture('quake');Object.assign(u.chassis.mods,{area:2,range:1,burning:1,chain:1});
 assert.ok(considerCast(b,u,t,stats(u),[t,other],{incoming:0,close:[]}));b.time=u.cast.until;const attacks=[];advanceCast(b,u,attacks);
 assert.equal(attacks.length,0);assert.equal(b.zones[0].radius,72);assert.equal(b.zones[0].dps,4);
});
test('Echo propagates ability identity through projectile delivery',()=>{
 const {b,u,t}=fixture('echo');u.type='ranged';u.chassis.type='ranged';u.echoPending={at:0,targetId:t.id,direction:0};
 castAftermath(b,STEP,[]);assert.ok(b.projectiles.length);assert.ok(b.projectiles.every(p=>p.volley.abilityKey==='echo'));
});
