import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,assign,skipDraft,draftPool,catalog,sampleOffer} from '../src/headless.js';
import {spawn,placementRisk} from '../src/engine/round.js';
import {standingsFeatures,targetScoreDetails} from '../src/engine/targeting.js';
import {createStandingEvaluator} from '../src/engine/target-standings.js';
import {draftContext,standingsDraftParts} from '../src/draft-policy.js';

function fixture(){
 const m=createMatch(['bruiser','bruiser','bruiser','bruiser'],71);
 m.round=10;
 [80,12,65,35].forEach((hp,i)=>m.players[i].hp=hp);
 const s=spawn(m.players,undefined,71,m.round);
 return {m,s,u:s.units[0],low:s.units[1],high:s.units[2],mid:s.units[3]};
}
test('standings features require drafted weights and distinguish player and fighter HP',()=>{
 const {s,u,low,high}=fixture();
 assert.deepEqual(standingsFeatures(s,u,low),{matchElimination:0,roundElimination:0,underdog:0});
 Object.assign(u.chassis.weights,{matchElimination:1,roundElimination:1,underdog:1});
 high.hp*=.2;
 const a=standingsFeatures(s,u,low),b=standingsFeatures(s,u,high);
 assert.ok(a.matchElimination>b.matchElimination);
 assert.ok(b.underdog>a.underdog);
 assert.ok(b.roundElimination>a.roundElimination);
 assert.ok(targetScoreDetails(s,u,high).contributions.underdog>0);
 assert.ok(Object.values(b).every(x=>x>=0&&x<=1));
 low.hp=0;s.units[3].hp=0;
 assert.deepEqual(standingsFeatures(s,u,high),{matchElimination:0,roundElimination:0,underdog:0});
});
test('drafted targeting weights stack including restored chassis with absent keys',()=>{
 const {m}=fixture();
 const u=m.players[0].squad[0];
 delete u.weights.matchElimination;delete u.weights.roundElimination;delete u.weights.underdog;
 for(const key of ['executioner','executioner','opportunist','underdog','underdog']){
  const card={kind:'target',key,name:'Targeting: '+key[0].toUpperCase()+key.slice(1),uid:key};
  m.phase='draft';m.draft={pool:[card],originalPool:[card],order:[0],turn:0,picks:[]};
  assign(m,0,key);
 }
 assert.equal(u.weights.matchElimination,4);assert.equal(u.weights.roundElimination,2);assert.equal(u.weights.underdog,4);
 assert.ok(Math.abs(u.weights.kill-2.8)<1e-9);
});
test('risk uses placement and round; bot adjustments reflect visible standings',()=>{
 const {m}=fixture(),c=draftContext(m,0);
 assert.ok(placementRisk(m.players[1],10,4,4)>placementRisk(m.players[1],1,4,4));
 assert.ok(c.opponentHpSpread>0&&c.opponentRiskSpread>0);
 assert.ok(standingsDraftParts({kind:'target',key:'underdog'},c,21).some(x=>x.points>0));
 assert.ok(standingsDraftParts({kind:'target',key:'executioner'},c,21).some(x=>x.points>0));
 m.players[2].hp=m.players[3].hp=0;
 for(let i=0;i<1000;i++)assert.notEqual(sampleOffer(m).key,'underdog');
 assert.ok(standingsDraftParts({kind:'target',key:'underdog'},draftContext(m,0),21).some(x=>x.points<0));
});

test('one Underdog pick can decisively distinguish standings without changing fighter stats',()=>{
 const {s,u,low,high}=fixture();
 u.chassis.weights.underdog=2;
 assert.equal(targetScoreDetails(s,u,high).contributions.underdog,2);
 assert.equal(targetScoreDetails(s,u,low).contributions.underdog,0);
});
test('voluntary skips preserve offers and squads, advance once, and can complete an entire draft',()=>{
 const {m}=fixture();draftPool(m);
 const pool=structuredClone(m.draft.pool),players=structuredClone(m.players);
 const first=m.draft.order[0];
 skipDraft(m,first);
 assert.throws(()=>skipDraft(m,first),/Not this player/);
 while(m.phase==='draft')skipDraft(m,m.draft.order[m.draft.turn]);
 assert.equal(m.phase,'combat');assert.deepEqual(m.players,players);assert.deepEqual(m.draft.pool,pool);
 assert.equal(m.draft.picks.length,4);assert.ok(m.draft.picks.every(p=>p.skipped&&p.uid===null));
});


test('selection standings evaluator matches exhaustive owner scores with dead units and summons',()=>{
 const {s,u,low,high,mid}=fixture();
 for(const [i,a] of [low,high,mid].entries()){
  s.units.push({...structuredClone(a),id:100+i,hp:i?0:a.hp*.33});
  s.units.push({...structuredClone(a),id:200+i,hp:a.hp*.7,summonedBy:a.id});
 }
 s.players[2].hp=0; high.hp=0;
 for(const keys of [[1,0,0],[0,1,0],[0,0,1],[1,1,1]]){
  [u.chassis.weights.matchElimination,u.chassis.weights.roundElimination,u.chassis.weights.underdog]=keys;
  const evaluate=createStandingEvaluator(s,u);
  for(const a of s.units)assert.deepEqual(evaluate(a),standingsFeatures(s,u,a));
 }
});
