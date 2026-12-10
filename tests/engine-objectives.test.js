import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,spawn,makeChassis,stats,tick,STEP} from '../src/simulation.js';
import {objectiveProposals,selectObjective,objectiveCompetence,coverReentry,recoveryOverlapCost,recoveryAppraisal} from '../src/engine/objectives.js?v=engine-360-r16';
import {planTerrainRoute,routeAction,forecastWalk} from '../src/engine/terrain-route.js?v=engine-360-r16';
import {exploreWithoutTarget} from '../src/engine/exploration.js?v=engine-360-r16';
function fixture(){
 const b=spawn([{name:'A',hp:100,squad:[makeChassis('bruiser')]},{name:'B',hp:100,squad:[makeChassis('bruiser')]}],ARENAS[0],8127);
 const [u,e]=b.units;
 b.objectivePolicy='unified';b.moduleTelemetry={};
 b.arena={obstacles:[],terrain:[{x:70,y:240,w:100,h:90,tags:['beneficial']}]};
 Object.assign(u,{x:100,y:180,cd:1,hp:u.maxHp*.25});
 Object.assign(e,{x:350,y:180,focus:u.id});
 return {b,u,e};
}
test('shared objective proposals weigh recovery against engagement and travel',()=>{
 const {b,u,e}=fixture();
 const p=objectiveProposals(b,u,e,stats(u),[e],{x:500,y:180});
 assert.ok(p.some(x=>x.kind==='engage'));
 assert.ok(p.some(x=>x.kind==='travel'));
 assert.ok(p.some(x=>x.kind==='recover'));
 assert.equal(selectObjective(b,u,e,stats(u),[e]).kind,'recover');
});
test('healthy fighters pursue while a finishing attack beats optional recovery',()=>{
 const {b,u,e}=fixture();
 u.hp=u.maxHp;assert.equal(selectObjective(b,u,e,stats(u),[e]).kind,'engage');
 u.hp=u.maxHp*.25;u.cd=0;e.x=145;e.hp=1;u.objectivePlan=null;
 assert.equal(selectObjective(b,u,e,stats(u),[e]).kind,'engage');
});
test('existing tactics specialize appraisal independently of combat stats',()=>{
 const {b,u,e}=fixture();
 const st=stats(u);
 const before=objectiveProposals(b,u,e,st,[e]).find(x=>x.kind==='recover').score;
 u.chassis.tactics={adaptability:2,skirmish:2,coordinator:1};
 const skill=objectiveCompetence(u);
 const after=objectiveProposals(b,u,e,st,[e]).find(x=>x.kind==='recover').score;
 assert.ok(after>before);assert.ok(skill.cooperation>0&&skill.adaptation>0);
 assert.deepEqual(stats(u),st);
});
test('taunt and committed movement cannot be overridden by objective ranking',()=>{
 const {b,u,e}=fixture();
 u.tauntedUntil=3;
 const p=selectObjective(b,u,e,stats(u),[e]);
 assert.equal(p.kind,'engage');assert.equal(p.locked,true);
});
test('unopposed exploration can select recovery through the same evaluator',()=>{
 const {b,u}=fixture();
 b.exploration={partyOwner:0,goals:{[u.id]:{x:500,y:180}}};
 const y=u.y;exploreWithoutTarget(b,u,stats(u),STEP);
 assert.equal(u.objectivePlan.kind,'recover');assert.ok(u.y>y);
 assert.ok(b.moduleTelemetry[u.id].objective['selected:recover']>0);
});
test('production combat tick invokes evaluator and explicit legacy remains control',()=>{
 const {b,u}=fixture();tick(b,STEP);
 assert.ok(u.objectivePlan);assert.equal(u.objectivePlan.kind,'recover');
 const f=fixture();f.b.objectivePolicy='legacy';tick(f.b,STEP);
 assert.equal(f.u.objectivePlan,undefined);
});

test('refined objective memory penalizes failed approaches, not useful attacks',()=>{
 const {b,u,e}=fixture();b.objectivePolicy='unified-v2';u.hp=u.maxHp;
 for(const t of [1,1.5,2,2.5,3]){b.time=t;selectObjective(b,u,e,stats(u),[e]);}
 assert.ok(u.objectiveMemory.entries['engage:'+e.id]?.penalty>0);
 const attacks=u.combatStats.attacks;u.combatStats.attacks=attacks+1;b.time=4;
 selectObjective(b,u,e,stats(u),[e]);
 assert.equal(u.objectiveMemory.entries['engage:'+e.id],undefined);
});
test('refined planner can wait safely for a periodic hazard instead of crossing active ground',()=>{
 const {b,u,e}=fixture();b.objectivePolicy='unified-v2';b.time=0;
 u.hp=u.maxHp*.4;u.x=100;u.y=260;e.x=650;e.y=260;
 // First .8s of a four-second cycle is harmful. At ordinary bruiser
 // speed the crossing starts .21s after departure. Waiting .75s is safe.
 b.arena={obstacles:[],terrain:[{x:110,y:20,w:40,h:480,tags:['damage','periodic'],properties:{damagePerSecond:45},cycle:{period:4,active:.8,offset:0}}]};
 const goal={x:220,y:260},plan=planTerrainRoute(b,u,goal);
 assert.ok(forecastWalk(b,u,[goal]).damage>1);
 assert.ok(plan?.steps.some(s=>s.kind==='wait'),JSON.stringify(plan));
 assert.equal(routeAction(b,u,goal,STEP)?.kind,'wait');
 // The wait must not persist if an opponent can attack this fighter.
 e.x=140;
 assert.notEqual(routeAction(b,u,goal,STEP)?.kind,'wait');
});

function coverFixture(enabled=true){
 const arena={name:'Pillar relief',obstacles:[{x:280,y:200,w:40,h:80}],terrain:[],navigationMode:'exact'};
 const b=spawn([{name:'A',hp:100,squad:[makeChassis('rogue'),makeChassis('ranged')]},{name:'B',hp:100,squad:[makeChassis('ranged')]}],ARENAS[0],8249);
 b.arena=arena;b.coverReentry=enabled;b.moduleTelemetry={};b.time=2;
 const [u,a,e]=b.units;
 Object.assign(u,{x:258,y:240,hp:u.maxHp*.28,cd:0,focus:e.id});
 Object.assign(a,{x:410,y:355,hp:a.maxHp,focus:e.id,lastAttackAt:1.9});
 Object.assign(e,{x:375,y:240,focus:a.id,cd:.7});
 u.terrainGoal={kind:'cover',point:{x:u.x,y:u.y},path:[{x:u.x,y:u.y}],value:24,commitUntil:8,holdUntil:2.8,arrived:true};
 return {b,u,a,e};
}
test('injured rogue reappraises cover after its healthy ranged ally draws the ranged enemy',()=>{
 const {b,u,a,e}=coverFixture();
 assert.ok(coverReentry(b,u,stats(u),[e]),'reachable ally engagement must be recognized');
 assert.equal(selectObjective(b,u,e,stats(u),[e]).kind,'rejoin');
 const baseline=coverFixture(false);
 assert.equal(selectObjective(baseline.b,baseline.u,baseline.e,stats(baseline.u),[baseline.e]).kind,'recover');
});
test('reentry preserves cover when an ally is not engaged, a threat returns, or regeneration has value',()=>{
 const {b,u,a,e}=coverFixture();
 a.focus=null;assert.equal(coverReentry(b,u,stats(u),[e]),null);
 a.focus=e.id;e.focus=u.id;assert.equal(coverReentry(b,u,stats(u),[e]),null);
 e.focus=a.id;u.chassis.passives.push('regen');b.coverReentryPolicy='initial';assert.equal(coverReentry(b,u,stats(u),[e]),null);
 u.chassis.passives=[];u.tauntedUntil=3;assert.equal(coverReentry(b,u,stats(u),[e]),null);
});
test('cover reentry uses normal movement and keeps attack access and obstacle legality',()=>{
 const {b,u,e}=coverFixture();
 const start={x:u.x,y:u.y};const plan=coverReentry(b,u,stats(u),[e]);
 assert.ok(plan);
 // Start from the real objective then run the shared simulation.
 selectObjective(b,u,e,stats(u),[e]);
 for(let i=0;i<120;i++){if(tick(b,STEP)!=null)break;}
 assert.ok(b.moduleTelemetry[u.id].objective.coverReentry>=1);
 assert.ok(Math.hypot(u.x-start.x,u.y-start.y)>10||u.combatStats.attacks>0);
 assert.ok(Number.isFinite(u.x)&&Number.isFinite(u.y)&&Number.isFinite(u.hp));
});

test('low combined team health can justify leaving valuable regeneration for a credible last-enemy finish',()=>{
 const {b,u,a,e}=coverFixture();b.coverReentryPolicy='initial';
 u.chassis.passives.push('regen');
 a.hp=a.maxHp*.34;a.cd=.1;e.hp=22;e.cd=1.1;
 const proposal=coverReentry(b,u,stats(u),[e]);
 assert.ok(proposal?.closing,JSON.stringify(proposal));
 assert.equal(selectObjective(b,u,e,stats(u),[e]).kind,'rejoin');
 u.coverReentryCommit=null;u.objectivePlan=null; e.hp=e.maxHp;assert.equal(coverReentry(b,u,stats(u),[e]),null);
 e.hp=22;e.shield=25;e.shieldUntil=5;assert.equal(coverReentry(b,u,stats(u),[e]),null);
});
test('team urgency cannot invent a finishing window after an ally is already too weak to contribute',()=>{
 const {b,u,a,e}=coverFixture();
 u.chassis.passives.push('regen');a.hp=1;a.cd=1;e.hp=22;e.cd=0;
 assert.equal(coverReentry(b,u,stats(u),[e]),null);
});

test('regen reentry remains committed through a transient loss of ally focus',()=>{
 const {b,u,a,e}=coverFixture();
 u.chassis.passives.push('regen');a.hp=a.maxHp*.34;a.cd=.1;e.hp=22;e.cd=1.1;
 assert.equal(selectObjective(b,u,e,stats(u),[e]).kind,'rejoin');
 assert.ok(u.coverReentryCommit);
 b.time+=.15;a.focus=null;
 assert.ok(coverReentry(b,u,stats(u),[e]),'do not abandon a valid route just because focus briefly changes');
 u.combatStats.attacks++;
 coverReentry(b,u,stats(u),[e]);
 assert.equal(u.coverReentryCommit,null);
});
test('regen cover remains useful when ally is positioned to finish independently',()=>{
 const {b,u,a,e}=coverFixture();
 u.chassis.passives.push('regen');e.hp=2;a.cd=0;
 assert.equal(coverReentry(b,u,stats(u),[e]),null);
});

test('regen appraises opportunity cost when the allied fighter cannot win alone',()=>{
 const {b,u,a,e}=coverFixture();u.chassis.passives.push('regen');
 assert.ok(coverReentry(b,u,stats(u),[e])?.trade);
 b.coverReentryPolicy='initial';
 assert.equal(coverReentry(b,u,stats(u),[e]),null);
});

test('production cover reentry is enabled without diagnostic flags; explicit disable remains intact',()=>{
 const a=coverFixture(),b=coverFixture(false);delete a.b.coverReentry;
 a.u.chassis.passives.push('regen');
 assert.equal(selectObjective(a.b,a.u,a.e,stats(a.u),[a.e]).kind,'rejoin');
 assert.equal(selectObjective(b.b,b.u,b.e,stats(b.u),[b.e]).kind,'recover');
});

test('coordinated recovery discounts redundant optional cover for the healthier ally',()=>{
 const {b,u,a,e}=coverFixture();b.coordinatedRecovery=true;
 a.hp=a.maxHp*.48;u.hp=u.maxHp*.18;
 u.objectivePlan={kind:'recover',terrain:u.terrainGoal};
 const p={kind:'recover',terrain:{kind:'cover'},point:{x:258,y:240},score:3.5};
 assert.ok(recoveryOverlapCost(b,a,stats(a),[e],p)>0);
 assert.equal(recoveryOverlapCost(b,u,stats(u),[e],p),0);
 assert.equal(recoveryOverlapCost(b,a,stats(a),[e],{...p,terrain:{kind:'heal'}}),0);
 assert.equal(recoveryOverlapCost(b,a,stats(a),[e],{...p,kind:'escape'}),0);
 b.coordinatedRecovery=false;
 assert.equal(recoveryOverlapCost(b,a,stats(a),[e],p),0);
});
test('two critically injured allies retain emergency recovery choices',()=>{
 const {b,u,a,e}=coverFixture();b.coordinatedRecovery=true;
 u.hp=u.maxHp*.04;a.hp=a.maxHp*.08;
 u.objectivePlan={kind:'recover',terrain:u.terrainGoal};
 assert.equal(recoveryOverlapCost(b,a,stats(a),[e],{kind:'recuperate',point:u.terrainGoal.point}),0);
});
test('recovery priority can rotate as allies recover',()=>{
 const {b,u,a,e}=coverFixture();b.coordinatedRecovery=true;
 u.hp=u.maxHp*.18;a.hp=a.maxHp*.48;
 u.objectivePlan={kind:'recover',terrain:u.terrainGoal};a.objectivePlan={kind:'recuperate',point:{x:a.x,y:a.y}};
 const p={kind:'recuperate',point:u.terrainGoal.point};
 assert.ok(recoveryOverlapCost(b,a,stats(a),[e],p)>0);
 // Exchange their health and positions to give the original retreating
 // fighter a usable engagement. Priority should follow need, not identity.
 const pos={x:u.x,y:u.y};u.x=a.x;u.y=a.y;a.x=pos.x;a.y=pos.y;
 u.hp=u.maxHp*.68;a.hp=a.maxHp*.18;
 assert.ok(recoveryOverlapCost(b,u,stats(u),[e],p)>0);
});

test('coordinated recovery is enabled by default, with a matched disabled control',()=>{
 const {b,u,a,e}=coverFixture();
 a.hp=a.maxHp*.48;u.hp=u.maxHp*.18;
 u.objectivePlan={kind:'recover',terrain:u.terrainGoal};
 const p={kind:'recuperate',point:u.terrainGoal.point};
 assert.ok(recoveryOverlapCost(b,a,stats(a),[e],p)>0);
 b.coordinatedRecovery=false;
 assert.equal(recoveryOverlapCost(b,a,stats(a),[e],p),0);
});

function soloRecoveryFixture(type='bruiser'){
 const b=spawn([{name:'A',hp:100,squad:[makeChassis(type)]},{name:'B',hp:100,squad:[makeChassis('ranged')]}],ARENAS[0],3812);
 b.recoveryOpportunity=true;b.arena={name:'Recovery choice',obstacles:[{x:280,y:200,w:40,h:80}],terrain:[],navigationMode:'exact'};b.time=8;
 const [u,e]=b.units;u.chassis.passives.push('regen');
 Object.assign(u,{x:345,y:180,hp:u.maxHp*.56,cd:.4,focus:e.id});
 Object.assign(e,{x:410,y:180,hp:e.maxHp*.30,cd:.7,focus:u.id});
 const point={x:250,y:180},p={kind:'recover',terrain:{kind:'cover',path:[point]},point,score:4};
 return {b,u,e,p};
}
test('optional withdrawal accounts for safety without changing chassis stats',()=>{
 const {b,u,e,p}=soloRecoveryFixture();const st=stats(u);
 const low=recoveryAppraisal(b,u,st,[e],p,e);
 u.chassis.weights.safety=1.4;
 const high=recoveryAppraisal(b,u,st,[e],p,e);
 assert.ok(low.score<high.score);
 assert.ok(low.score<p.score);
 assert.deepEqual(stats(u),st);
 b.recoveryOpportunity=false;
 assert.equal(recoveryAppraisal(b,u,st,[e],p,e),p);
});
test('cover appraisal preserves emergency escape and real healing goals',()=>{
 const {b,u,e,p}=soloRecoveryFixture(),st=stats(u);
 for(const q of [{...p,kind:'escape'},{...p,terrain:{kind:'heal'}}])
  assert.equal(recoveryAppraisal(b,u,st,[e],q,e),q);
});
test('cover that retains attack access need not sacrifice engagement',()=>{
 const {b,u,e,p}=soloRecoveryFixture('ranged'),st=stats(u);
 const q={...p,point:{x:350,y:180}};
 assert.equal(recoveryAppraisal(b,u,st,[e],q,e),q);
});
test('voluntary cover costs more when it delays a favorable solo engagement',()=>{
 const {b,u,e,p}=soloRecoveryFixture(),st=stats(u);
 u.hp=u.maxHp*.40;
 const favorable=recoveryAppraisal(b,u,st,[e],p,e);
 // Hold relative HP and time constant so placement urgency is unchanged;
 // only the projected exchange advantage should become less favorable.
 e.chassis.mods.damage=8;
 const hard=recoveryAppraisal(b,u,st,[e],p,e);
 assert.ok(favorable.recoveryAdvantage>hard.recoveryAdvantage,JSON.stringify({favorable,hard}));
 assert.ok(favorable.score<hard.score);
});

test('recovery appraisal measures opponent reach to the optional cover point',()=>{
 const {b,u,e,p}=soloRecoveryFixture(),st=stats(u);
 const ranged=recoveryAppraisal(b,u,st,[e],p,e);
 assert.ok(ranged.pressureAdvantage>0);
 // Replace the opposing chassis, maintaining the same geometry and HP fraction.
 const fraction=e.hp/e.maxHp;
 e.type='bruiser';e.chassis=makeChassis('bruiser');e.maxHp=155;e.hp=e.maxHp*fraction;
 const melee=recoveryAppraisal(b,u,st,[e],p,e);
 assert.ok(melee.pressureAdvantage<ranged.pressureAdvantage);
 assert.ok(melee.recoveryWindow>=ranged.recoveryWindow);
 assert.ok(melee.score>ranged.score);
});
test('refined appraisal preserves more useful retreat value against short reach than initial policy',()=>{
 const {b,u,e,p}=soloRecoveryFixture(),st=stats(u);
 e.type='bruiser';e.chassis=makeChassis('bruiser');e.maxHp=155;e.hp=46.5;
 b.recoveryOpportunityPolicy='initial';
 const initial=recoveryAppraisal(b,u,st,[e],p,e);
 b.recoveryOpportunityPolicy='refined';
 const refined=recoveryAppraisal(b,u,st,[e],p,e);
 assert.ok(refined.score>initial.score);
});

test('refined recovery opportunity is the shared production default',()=>{
 const {b,u,e,p}=soloRecoveryFixture(),st=stats(u);
 const explicit=recoveryAppraisal(b,u,st,[e],p,e);
 assert.ok(explicit.recoveryOpportunityCost>0);
 delete b.recoveryOpportunity;
 assert.deepEqual(recoveryAppraisal(b,u,st,[e],p,e),explicit);
 b.recoveryOpportunity=false;
 assert.equal(recoveryAppraisal(b,u,st,[e],p,e),p);
});
