// Composition-value pilot: a fresh recruit protects a carry using the real
// shared engine, normal attack selection, collision, and draft stat modifiers.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,STEP,makeChassis,spawn,tick,teamPercent,stats} from '../src/simulation.js';

const arms=['empty','legacy','flank','dash','block48','block64','push48','push64'];
function run(config,arm){
 const guard=makeChassis('bruiser'),carry=makeChassis('ranged');
 if(config.developed)Object.assign(carry.mods,{damage:4,rate:3,range:2,piercing:1,velocity:1});
 if(arm==='flank'||arm==='dash')guard.mods[arm]=1;
 else if(arm!=='empty')guard.mods.intercept=1;
 const threat=makeChassis(config.attacker);
 Object.assign(threat.mods,{damage:2,rate:2,hp:2});
 if(config.pierce)threat.mods.piercing=1;
 const enemySupport=makeChassis('ranged');enemySupport.mods.damage=2;
 const teams=[[guard,carry],config.layout==='pressure'?[threat]:[threat,enemySupport]].map((squad,i)=>({name:'P'+i,hp:100,squad}));
 const state=spawn(teams,config.arena,config.seed);
 state.interceptRework=arm!=='legacy';
 state.interceptPush=arm.startsWith('push');
 state.interceptRangeFloor=arm.endsWith('64')?64:48;
 state.moduleTelemetry={};
 const [g,c,e,s]=state.units;
 if(config.layout==='pressure'){
  // Start in a legal, genuine pre-engagement position, close enough for
  // protection but not already body-blocking the attacker.
  Object.assign(c,{x:350,y:260});
  Object.assign(e,{x:350-config.separation,y:260});
  Object.assign(g,{x:350-config.separation*.45,y:260+config.offset});
  // No forced targets, modified weights, or frozen actors.
 }
 const initialHp=c.hp;let aliveTicks=0,leadTicks=0,carryHpArea=0,firstLoss=null,win=false;
 for(let i=0;i<900;i++){
  const end=tick(state,STEP);
  if(c.hp>0)aliveTicks++;
  else if(firstLoss===null)firstLoss=state.time;
  carryHpArea+=c.hp/c.maxHp;
  if(c.hp>0&&g.hp>0)leadTicks++;
  if(end){win=end.length===1&&end[0]===0;break;}
 }
 // Do not confuse early victory with a death: surviving carries have
 // terminal health carried to the common 30-second horizon.
 const ticks=state.tick,remaining=Math.max(0,900-ticks);
 const carryAlive=(aliveTicks+Number(c.hp>0)*remaining)*STEP;
 carryHpArea+=remaining*c.hp/c.maxHp;
 const m=state.moduleTelemetry[g.id]?.intercept||{};
 return {carryAlive,carryHpArea:carryHpArea/900,carryHp:c.hp/c.maxHp,carryDamage:c.combatStats.damage,carryDamageTaken:c.combatStats.damageTaken,
  carryAttacks:c.combatStats.attacks,carrySurvived:Number(c.hp>0),guardAlive:Number(g.hp>0),guardDamage:g.combatStats.damage,
  teamHp:teamPercent(state,0),teamDamage:state.damageDealt[0],win:Number(win),activations:m.activations||0,blocks:m.blocks||0,
  windupActivations:m.windupActivations||0,pushes:m.pushActivations||0,damagePrevented:m.damagePrevented||0};
}
function average(rows){
 return Object.fromEntries(Object.keys(rows[0]).map(k=>[k,rows.reduce((n,r)=>n+r[k],0)/rows.length]));
}
function pairedDelta(rows,baseline){
 return average(rows.map((row,i)=>Object.fromEntries(Object.keys(row).map(k=>[k,row[k]-baseline[i][k]]))));
}
test('fresh bruiser protecting an invested ranged carry: matched team-value pilot',t=>{
 const results=[];
 for(const developed of [false,true])for(const pierce of [false,true]){
  const configs=[];
  // Ten controlled starts per stratum: vary enemy chassis and initial guard
  // separation. Five natural-start arena trials supply an external check.
  for(const attacker of ['bruiser','rogue'])for(const [i,offset] of [34,44,54,64,78].entries())
   configs.push({developed,pierce,attacker,layout:'pressure',arena:ARENAS[0],separation:i%2?66:54,offset,seed:410+i});
  for(const [i,seed] of [501,703,911,1103,1301].entries())
   configs.push({developed,pierce,attacker:i%2?'rogue':'bruiser',layout:'natural',arena:ARENAS[i%ARENAS.length],seed});
  for(const layout of ['pressure','natural']){
   const cases=configs.filter(c=>c.layout===layout);
   const data=Object.fromEntries(arms.map(arm=>[arm,cases.map(c=>run(c,arm))]));
   const base=data.empty;
   for(const arm of arms){
    const rows=data[arm];
    assert.ok(rows.every(r=>Object.values(r).every(Number.isFinite)));
    if(arm.startsWith('block')||arm.startsWith('push'))assert.ok(rows.every(r=>r.blocks<=r.activations&&r.pushes<=r.activations));
    results.push({developed,pierce,layout,arm,rounds:rows.length,mean:average(rows),delta:pairedDelta(rows,base),
     carryDamageImproved:rows.filter((r,i)=>r.carryDamage>base[i].carryDamage+1e-6).length,
     carrySurvivalImproved:rows.filter((r,i)=>r.carryAlive>base[i].carryAlive+1e-6).length});
   }
  }
 }
 t.diagnostic(JSON.stringify({interceptComposition:results}));
});
