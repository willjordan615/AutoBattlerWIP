import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,tick,STEP,makeChassis,stats,chooseMovement,chooseTarget,bound} from '../src/simulation.js';
import {clearLine} from '../src/engine/geometry.js?v=engine-360-r16';
import {activeSeconds,chooseTerrainGoal,forecastGroundDamage,terrainDisplacementValue,terrainPushValue} from '../src/engine/terrain-tactics.js?v=engine-360-r16';
import {prepareTerrainStep,applyTerrainEffects} from '../src/engine/terrain-effects.js?v=engine-360-r16';
import {applyKnockback} from '../src/engine/effects.js?v=engine-360-r16';
import {reactToThreat,tacticalAssessment} from '../src/engine/utilities.js?v=engine-360-r16';
const zone=(tags,x,y,w,h,properties={},cycle=null)=>({tags,x,y,w,h,properties,cycle});
function fixture(terrain=[],obstacles=[],hp=.25,regen=false){
 const c=makeChassis('bruiser');
 if(regen)c.passives.push('regen');
 const s=spawn([{name:'A',hp:100,squad:[c]},{name:'B',hp:100,squad:[makeChassis('bruiser')]}]);
 s.arena={obstacles,terrain};
 const [u,e]=s.units;
 Object.assign(u,{x:100,y:180,hp:u.maxHp*hp,cd:1});
 Object.assign(e,{x:350,y:180,focus:u.id});
 return {s,u,e};
}
// Use the production movement decision with a fixed opponent to isolate the
// environmental choice from pursuit and attack damage.
function probe(f,seconds){
 const {s,u,e}=f;let hidden=0,healed=0,damage=0,goals=new Set();
 for(let i=0;i<seconds/STEP;i++){
  s.time+=STEP;u.stateTime=s.time;
  const origins=prepareTerrainStep(s),st=stats(u);
  const dir=chooseMovement(s,u,e,st,[e],STEP);
  u.x+=dir.x*st.speed*STEP;u.y+=dir.y*st.speed*STEP;bound(u,s.arena);
  s.visualEvents=[];applyTerrainEffects(s,STEP,origins);
  for(const v of s.visualEvents)if(v.targetId===u.id){
   if(v.kind==='heal')healed+=v.value;else damage+=v.value;
  }
  if(u.terrainGoal)goals.add(u.terrainGoal.kind);
  if(u.objectivePlan?.kind==='hazard-position')goals.add('hazard-position');
  if(!clearLine(e,u,s.arena))hidden++;
  if(u.hp<=0)break;
 }
 return {hidden,healed,damage,goals};
}
test('injured fighter deliberately detours to heal while healthy fighter continues combat',()=>{
 const pool=zone(['beneficial'],70,240,100,90);
 const wounded=fixture([pool]),healthy=fixture([pool],[],1);
 const a=probe(wounded,5),b=probe(healthy,5);
 assert.ok(a.goals.has('heal'));assert.ok(a.healed>20);
 assert.ok(!b.goals.has('heal'));assert.equal(b.healed,0);assert.ok(healthy.u.x>250);
});
test('shared combat tick activates recovery policy, not just lab controller',()=>{
 const f=fixture([zone(['beneficial'],70,240,100,90)]);
 tick(f.s,STEP);
 assert.equal(f.u.terrainGoal?.kind,'heal');
});
test('ordinary arena walls can provide a real cover commitment for regeneration',()=>{
 // Start exposed across the lower corner. The left edge is reachable
 // within the fighter's 1.5-second search and blocks the diagonal sight line.
 const f=fixture([],[{x:145,y:100,w:40,h:120}],.25,true);
 f.e.x=160;f.e.y=250;
 assert.ok(clearLine(f.e,f.u,f.s.arena));
 const out=probe(f,5);
 assert.ok(out.goals.has('cover'));assert.ok(out.hidden>30);
 assert.ok(!clearLine(f.e,f.u,f.s.arena));
});
test('a wall beside both fighters offers no immediate cover on its near edge',()=>{
 const f=fixture([],[{x:145,y:120,w:40,h:120}],.25,true);
 f.e.x=100;f.e.y=250;
 assert.ok(clearLine(f.e,f.u,f.s.arena));
 assert.notEqual(chooseTerrainGoal(f.s,f.u,f.e,stats(f.u),[f.e])?.kind,'cover');
});
test('forecasting includes exact pulse overlap and escape before activation',()=>{
 const pulse=zone(['periodic','damage'],70,150,70,70,{damagePerSecond:30},{period:6,active:2,offset:1});
 assert.equal(activeSeconds(pulse,0,1),0);
 assert.equal(activeSeconds(pulse,.5,2),1.5);
 assert.equal(activeSeconds(pulse,0,12),4);
 const f=fixture([pulse]);
 assert.equal(chooseTerrainGoal(f.s,f.u,f.e,stats(f.u),[f.e])?.kind,'escape');
 const out=probe(f,3);assert.ok(out.goals.has('escape')||out.goals.has('hazard-position'));assert.ok(out.damage<30);
 assert.ok(f.u.hp>0);assert.ok(f.u.x<70||f.u.x>140||f.u.y<150||f.u.y>220,'fighter left damaging region');
 assert.equal(forecastGroundDamage(f.s.arena,{x:50,y:180},{x:150,y:180},3,100),0);
});
test('knockback position values reflect actual game displacement into lethal terrain',()=>{
 const f=fixture([zone(['lethal'],200,140,35,80)]);
 f.u.x=150;f.e.x=190;f.u.chassis.mods.knockback=4;
 assert.ok(terrainDisplacementValue(f.s,f.u,f.u,f.e,stats(f.u))>2);
 assert.equal(terrainPushValue(f.s,{x:230,y:180},f.e,32),0);
 const origins=prepareTerrainStep(f.s);
 applyKnockback(f.s,{source:f.u,target:f.e,knockback:4});
 applyTerrainEffects(f.s,STEP,origins);
 assert.equal(f.e.hp,0);
});
test('Repulsion may activate on a useful terrain interaction without an incoming attack',()=>{
 const f=fixture([zone(['lethal'],200,140,35,80)]);
 f.u.x=150;f.e.x=190;f.u.chassis.passives.push('repulsion');
 const st=stats(f.u),ctx=tacticalAssessment(f.s,f.u,f.e,st,[f.e]);
 assert.equal(ctx.incoming,0);
 const origins=prepareTerrainStep(f.s);
 reactToThreat(f.s,f.u,f.e,st,ctx);
 applyTerrainEffects(f.s,STEP,origins);
 assert.equal(f.e.hp,0);
 assert.ok(f.u.reactionCd.repulsion>f.s.time);
});
test('losing sight does not override active taunt',()=>{
 const f=fixture([zone(['obscure'],180,120,40,120)]);
 const a={...f.e,id:200,owner:2,x:145,y:180};
 f.s.units.push(a);f.s.players.push({name:'C',hp:100,squad:[a.chassis]});
 f.u.focus=f.e.id;
 assert.equal(chooseTarget(f.s,f.u,[f.e,a]).id,a.id);
 f.u.tauntedBy=f.e.id;f.u.tauntedUntil=3;
 assert.equal(chooseTarget(f.s,f.u,[f.e,a]).id,f.e.id);
});
