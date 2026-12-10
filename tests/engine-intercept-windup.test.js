// Mechanism-first experiment: exactly one attacker, intended ally and guard.
// Hold starting positions fixed between matched controls. Step the genuine
// committed attack at 30 Hz, rather than substituting artificial damage.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,STEP,stats,startAttack,advanceAttack,resolveAttackModules,meleeAttackTargets} from '../src/simulation.js';
import {projectileFixture} from './simulation-fixtures.js';

function trial({type='bruiser',guardType='bruiser',allyX=165,guardX=160,guardY=245,range=48,push=false,copies=1,piercing=0,resist=false,cooldown=false,wall=false,enabled=true}={}){
 const state=projectileFixture(ARENAS[0],[type,'ranged',guardType]);
 const [enemy,ally,guard]=state.units;
 state.time=1;state.interceptPush=push;state.interceptRangeFloor=range;state.moduleTelemetry={};
 ally.owner=guard.owner=1;
 Object.assign(enemy,{x:100,y:200,cd:0});
 Object.assign(ally,{x:allyX,y:200});
 Object.assign(guard,{x:guardX,y:guardY,cd:100});
 guard.chassis.mods.intercept=enabled?copies:0;
 enemy.chassis.mods.piercing=piercing;enemy.chassis.mods.resolve=Number(resist);
 if(cooldown)guard.mobilityCd.intercept=99;
 if(wall)state.arena={name:'Guard route blocked',obstacles:[{x:115,y:223,w:55,h:5}]};
 const original=meleeAttackTargets(state,enemy,0,stats(enemy));
 const initiallyThreatened=original.includes(ally);
 const hits=[];assert.ok(startAttack(state,enemy,ally));
 let activationTick=null,releaseTick=null;
 for(let tick=1;tick<=30;tick++){
  state.time+=STEP;state.tick=tick;
  advanceAttack(state,enemy,ally,stats(enemy),STEP,hits);
  if(activationTick==null&&enemy.attack?.interceptorId===guard.id)activationTick=tick;
  if(enemy.attack?.phase==='recovery'){releaseTick=tick;break;}
 }
 assert.ok(releaseTick!=null);
 const resolved=resolveAttackModules(state,hits);
 const damage=u=>resolved.filter(h=>h.target===u).reduce((n,h)=>n+h.damage,0);
 const m=state.moduleTelemetry[guard.id]?.intercept||{};
 return {initiallyThreatened,allyDamage:damage(ally),guardDamage:damage(guard),activated:activationTick!==null,
  leadTicks:activationTick===null?0:releaseTick-activationTick,blocks:m.blocks||0,pushDistance:m.pushDistance||0,
  budgetSpent:m.movementBudgetSpent||0};
}
function compare(config){
 const control=trial({...config,enabled:false}),candidate=trial(config);
 return {control,candidate,prevented:Math.max(0,control.allyDamage-candidate.allyDamage),
  saved:control.allyDamage>0&&candidate.allyDamage===0};
}
test('three-fighter melee test: ordinary hit is prevented before release',()=>{
 const {control,candidate,saved}=compare({});
 assert.ok(control.allyDamage>0);
 assert.ok(candidate.activated&&candidate.leadTicks>=1);
 assert.equal(candidate.blocks,1);
 assert.equal(candidate.guardDamage,0);
 assert.ok(saved);
});
test('crowded attack requires a shared-budget push during windup',()=>{
 const config={allyX:133.5,guardX:135,guardY:244};
 const noPush=compare(config),withPush=compare({...config,push:true});
 assert.ok(noPush.control.allyDamage>0);
 assert.equal(noPush.candidate.activated,false);
 assert.ok(withPush.saved);
 assert.ok(withPush.candidate.leadTicks>=1&&withPush.candidate.pushDistance>0);
 assert.equal(withPush.candidate.guardDamage,0);
});
test('cooldown and wall controls do not magically redirect the intended hit',()=>{
 for(const config of [{cooldown:true},{wall:true}]){
  const {control,candidate}=compare(config);
  assert.ok(control.allyDamage>0);
  assert.equal(candidate.activated,false);
  assert.equal(candidate.allyDamage,control.allyDamage);
 }
});
test('windup protection is not granted after the attack has already released',()=>{
 const state=projectileFixture(ARENAS[0],['bruiser','ranged','bruiser']);
 const [enemy,ally,guard]=state.units;
 state.time=1;ally.owner=guard.owner=1;
 Object.assign(enemy,{x:100,y:200,cd:0});
 Object.assign(ally,{x:165,y:200});
 Object.assign(guard,{x:160,y:245});
 guard.chassis.mods.intercept=1;
 assert.ok(startAttack(state,enemy,ally));
 const hits=[];advanceAttack(state,enemy,ally,stats(enemy),1,hits);
 assert.equal(enemy.attack.phase,'recovery');
 assert.equal(guard.mobilityCd.intercept,undefined);
 assert.ok(hits.some(h=>h.target===ally&&!h.interceptBlocked));
});
test('isolated melee protection matrix by range, push and copies',t=>{
 const report=[];
 for(const range of [48,64])for(const push of [false,true])for(const copies of [1,2]){
  const rows=[];
  for(const guardType of ['bruiser','rogue','ranged'])for(const type of ['bruiser','rogue'])
   for(const offset of [36,44,52,64,80])for(const crowded of [false,true])for(const piercing of [0,1]){
    const config={type,guardType,allyX:crowded?133.5:165,guardX:crowded?135:160,guardY:200+offset,range,push,copies,piercing};
    const row=compare(config);if(row.control.allyDamage>0)rows.push({...row,piercing,crowded});
   }
  for(const piercing of [0,1]){
   const eligible=rows.filter(r=>r.piercing===piercing);
   const total=fn=>eligible.reduce((n,r)=>n+fn(r),0);
   const activated=total(r=>Number(r.candidate.activated));
   assert.ok(eligible.length>0);
   assert.ok(eligible.every(r=>!r.candidate.activated||r.candidate.leadTicks>=1));
   report.push({range,push,copies,piercing,attacks:eligible.length,activations:activated,protected:total(r=>Number(r.saved)),blocks:total(r=>r.candidate.blocks),
    pushes:total(r=>Number(r.candidate.pushDistance>0)),allyDamageWithout:total(r=>r.control.allyDamage),allyDamageWith:total(r=>r.candidate.allyDamage),
    guardDamage:total(r=>r.candidate.guardDamage),meanLeadTicks:activated?total(r=>r.candidate.leadTicks)/activated:0});
  }
 }
 t.diagnostic(JSON.stringify({isolatedInterceptWindup:report}));
});
