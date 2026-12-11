// Squad-first role outcomes, matched stats, equipment, seeds and opponents.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {ARENAS,STEP,makeChassis,spawn,tick,stats,teamPercent,distance,rng} from '../src/simulation.js';
import {attackLine} from '../src/engine/geometry.js?v=engine-360-r16';
import {rankRound} from '../src/headless.js';
import {types,equip,randomPicks} from './final-audit-builds.js';
import {squadReasoning,SHAREABLE} from './squad-reasoning-plan.js';
const policy=process.argv[2],shard=Number(process.argv[3]);assert.ok(['reference','nearest'].includes(policy)&&[0,1,2].includes(shard));
const zero=()=>({n:0,teamHpAuc:0,allyHpAuc:0,teamLivingAuc:0,allyLivingAuc:0,endHp:0,allyEndHp:0,teamSurvivors:0,allySurvivors:0,teamSize:0,allyCount:0,teamDamage:0,allyDamage:0,teamReceived:0,allyReceived:0,teamPrevented:0,allyPrevented:0,teamAttacks:0,allyAttacks:0,teamAccess:0,allyAccess:0,teamAttack:0,allyAttack:0,teamLive:0,allyLive:0,teamBudget:0,allyBudget:0,formationN:0,formationDistance:0,focusN:0,protectionFocus:0,protectedAlly:0,threatenedAlly:0,holdAccess:0,holdN:0,focalLive:0,rangeError:0,rangeN:0,observe:0,observeCross:0,retargets:0,focalDamage:0,focalReceived:0,focalAttacks:0,focalHpAuc:0,focalSurvived:0,win:0,place:0,timeout:0,time:0,navRecovery:0,gateAllyLive:0,gateAllyEnabled:0,gateLossSamples:0});
const add=(a,b)=>{for(const [k,v] of Object.entries(b))a[k]+=v;};
const hp=us=>us.reduce((n,u)=>n+Math.max(0,u.hp),0)/Math.max(1,us.reduce((n,u)=>n+u.maxHp,0));
function play(players,seed,arena,round,seat,key,shared){
 const b=spawn(structuredClone(players),arena,seed,round);b.nearestUndraftedTargeting=policy==='nearest';
 const refresh=shared?squadReasoning(b,seat):()=>{};
 const squad=b.units.filter(u=>u.owner===seat),focal=squad[0],allies=squad.slice(1),r=zero();let ended=false,last=null;
 for(let t=0;t<900;t++){
  if(!ended){refresh();ended=tick(b,STEP)!==null;}
  r.teamHpAuc+=hp(squad)/900;r.allyHpAuc+=hp(allies)/900;
  r.teamLivingAuc+=squad.filter(u=>u.hp>0).length/squad.length/900;
  r.allyLivingAuc+=allies.filter(u=>u.hp>0).length/allies.length/900;
  r.focalHpAuc+=Math.max(0,focal.hp)/focal.maxHp/900;
  if(t%10!==0)continue;
  r.teamBudget+=squad.length;r.allyBudget+=allies.length;
  if(ended)continue;
  const es=b.units.filter(u=>u.owner!==seat&&u.hp>0);
  const access=(u,e)=>distance(u,e)<=stats(u).range&&attackLine(u,e,b.arena,stats(u));
  for(const u of squad)if(u.hp>0){
   const able=es.some(e=>access(u,e));
   r.teamLive++;r.teamAccess+=Number(able);r.teamAttack+=Number(!!u.attack);
   if(u!==focal){
    r.allyLive++;r.allyAccess+=Number(able);r.allyAttack+=Number(!!u.attack);
    const aimed=es.filter(e=>e.focus===u.id&&access(e,u));
    r.threatenedAlly+=Number(aimed.length>0);r.protectedAlly+=Number(focal.hp>0&&aimed.some(e=>focal.focus===e.id&&access(focal,e)));
    r.gateAllyLive++;const enabled=(u.chassis.tactics?.[key]||0)>0;
    r.gateAllyEnabled+=Number(enabled);if(focal.hp<=0&&!enabled)r.gateLossSamples++;
   }
  }
  if(focal.hp<=0)continue;
  r.focalLive++;
  const liveAllies=allies.filter(u=>u.hp>0),e=es.find(x=>x.id===focal.focus);
  for(const a of liveAllies){r.formationN++;r.formationDistance+=distance(a,focal);}
  if(e){r.focusN++;r.protectionFocus+=Number(liveAllies.some(a=>e.focus===a.id));r.rangeN++;const st=stats(focal);r.rangeError+=Math.abs(distance(e,focal)-st.range*.85)/Math.max(1,st.range);if(last!==null&&last!==e.id)r.retargets++;last=e.id;}
  if(focal.holdingPosition){r.holdN++;r.holdAccess+=Number(es.some(e=>access(focal,e)));}
  if(focal.objectivePlan?.kind==='observe'){r.observe++;r.observeCross+=Number(es.some(e=>es.some(a=>a.owner!==e.owner&&e.focus===a.id&&access(e,a))));}
 }
 const rank=rankRound({players,seed,round},b),total=(us,k)=>us.reduce((n,u)=>n+(u.combatStats[k]||0),0);
 Object.assign(r,{n:1,endHp:teamPercent(b,seat),allyEndHp:hp(allies),teamSurvivors:squad.filter(u=>u.hp>0).length,allySurvivors:allies.filter(u=>u.hp>0).length,teamSize:squad.length,allyCount:allies.length,teamDamage:total(squad,'damage'),allyDamage:total(allies,'damage'),teamReceived:total(squad,'damageTaken'),allyReceived:total(allies,'damageTaken'),teamPrevented:total(squad,'prevented'),allyPrevented:total(allies,'prevented'),teamAttacks:total(squad,'attacks'),allyAttacks:total(allies,'attacks'),focalDamage:focal.combatStats.damage,focalReceived:focal.combatStats.damageTaken,focalAttacks:focal.combatStats.attacks,focalSurvived:Number(focal.hp>0),win:Number(rank[0]===seat),place:rank.indexOf(seat)+1,timeout:Number(b.time>=30-1e-6),time:b.time,navRecovery:squad.reduce((n,u)=>n+(u.engagementRecoveries||0),0)});
 for(const u of b.units)assert.ok(Number.isFinite(u.hp)&&u.hp>=0&&u.hp<=u.maxHp+1e-6);
 return r;
}
const results={},pairs=[];
for(const key of SHAREABLE)for(const copies of [1,2]){
 const group=results[key+':'+copies]={statsOnly:zero(),personal:zero(),shared:zero()};
 for(let j=0;j<12;j++){
  const seed=61000+shard*1000+j*31,seat=(j+shard)%4,round=7,arena=ARENAS[(j+shard)%3],size=2+j%2;
  const players=Array.from({length:4},(_,i)=>({name:'P'+i,hp:j%3===0?50:i===(seat+1)%4?65:40,squad:Array.from({length:size},(_,k)=>makeChassis(i===seat&&k===1?'ranged':types[(j+i+k+shard)%3]))}));
  for(let i=0;i<4;i++)if(i!==seat)randomPicks(players,i,3,rng(seed*101+i));
  const initial=structuredClone(players[seat].squad[0]);
  for(let c=0;c<copies;c++)equip(players,seat,0,key);
  const ctrl=structuredClone(players),cc=ctrl[seat].squad[0];
  cc.weights=initial.weights;delete cc.tactics;delete cc.tacticsProfile;cc.modules=initial.modules;
  assert.deepEqual(cc.mods,players[seat].squad[0].mods);
  const row={key,copies,seed,seat,size,type:initial.type};
  for(const [variant,p] of Object.entries({statsOnly:ctrl,personal:players,shared:players})){
   const r=play(p,seed,arena,round,seat,key,variant==='shared');add(group[variant],r);row[variant]=r;
  }
  pairs.push(row);
 }
}
const report={policy,shard,revision:process.env.GITHUB_SHA,results,pairs};
mkdirSync('audit-results',{recursive:true});writeFileSync('audit-results/team-tactics-'+policy+'-'+shard+'.json',JSON.stringify(report));
console.log('TEAM TACTICS '+JSON.stringify({policy,shard,results}));
