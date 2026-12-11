// Matched game-engine pilot; no changes to the ordinary rules or draft.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {mkdirSync,writeFileSync} from 'node:fs';
import {ARENAS,STEP,makeChassis,spawn,tick,stats,teamPercent,rng} from '../src/simulation.js';
import {rankRound} from '../src/headless.js';
import {equip,randomPicks,types} from './final-audit-builds.js';
import {hasReasoning} from '../src/engine/reasoning-capabilities.js?v=engine-360-r16';
const shard=Number(process.argv[2]);assert.ok([0,1,2].includes(shard));
const policies=['legacy','personal','shared'],arrangements=['none','self','ally','backup'];
const rows=[];
function run(players,arena,seed,round,seat,policy){
 const b=spawn(structuredClone(players),arena,seed,round);b.reasoningPolicy=policy;b.moduleTelemetry={};
 const team=b.units.filter(u=>u.owner===seat),focal=team[0];let ticks=0,ms=0,hpAuc=0,allyHpAuc=0,gateSamples=0,enabledSamples=0,ended=false;
 const allies=team.slice(1),hp=us=>us.reduce((n,u)=>n+Math.max(0,u.hp),0)/Math.max(1,us.reduce((n,u)=>n+u.maxHp,0));
 for(let i=0;i<900;i++){
  if(!ended){
   const start=performance.now(),end=tick(b,STEP);ms+=performance.now()-start;ticks++;ended=end!==null;
   if(focal.hp>0&&i%10===0){gateSamples++;enabledSamples+=Number(hasReasoning(b,focal,'hazardousGroundPlacement'));}
  }
  hpAuc+=hp(team)/900;allyHpAuc+=hp(allies)/900;
 }
 const rank=rankRound({players,seed,round},b),m=b.moduleTelemetry[focal.id]?.hazardous||{};
 assert.ok(b.units.every(u=>Number.isFinite(u.hp)&&Number.isFinite(u.x)&&Number.isFinite(u.y)&&u.hp>=0));
 if(policy==='personal'&&!players[seat].squad[0].tactics?.combatsense)assert.equal(m.groundCastStarted||0,0);
 if(policy==='shared'&&!players[seat].squad.some(c=>c.tactics?.combatsense))assert.equal(m.groundCastStarted||0,0);
 return {policy,seed,seat,ticks,ms,hpAuc,allyHpAuc,gateSamples,enabledSamples,win:Number(rank[0]===seat),place:rank.indexOf(seat)+1,endHp:teamPercent(b,seat),damage:b.damageDealt[seat],timeout:Number(b.time>=30-1e-6),casts:m.groundCastStarted||0,patches:m.groundPatches||0,finishing:m.finishingCastStarted||0,ordinaryDamage:focal.combatStats.damage||0,alive:Number(focal.hp>0)};
}
for(const arrangement of arrangements)for(let j=0;j<24;j++){
 const seed=76000+shard*1000+j*17,seat=(j+shard)%4,round=8,arena=ARENAS[j%ARENAS.length];
 const p=Array.from({length:4},(_,i)=>({name:'P'+i,hp:j%2?50:i===seat?35:50,squad:Array.from({length:3},(_,k)=>makeChassis(i===seat?['ranged','rogue','bruiser'][k]:types[(j+i+k)%3]))}));
 for(let i=0;i<4;i++)if(i!==seat)randomPicks(p,i,5,rng(seed+i*101));
 equip(p,seat,0,'hazardous');if(j%2)equip(p,seat,0,'hazardous');
 // Equal draft budget within each matched policy comparison; arrangements
 // are separate scenario strata, not equal-cost comparisons to one another.
 if(arrangement==='self')equip(p,seat,0,'combatsense');
 if(arrangement==='ally'||arrangement==='backup')equip(p,seat,1,'combatsense');
 if(arrangement==='backup')equip(p,seat,2,'combatsense');
 equip(p,seat,2,'intercept');equip(p,seat,1,'followthrough');
 // Rotate order to reduce warm-up bias for timing.
 for(let k=0;k<policies.length;k++){const policy=policies[(j+k)%policies.length];rows.push({arrangement,...run(p,arena,seed,round,seat,policy)});}
}
const aggregate={};
for(const r of rows){const k=r.arrangement+':'+r.policy,a=aggregate[k]||={n:0};a.n++;for(const [key,v] of Object.entries(r))if(typeof v==='number'&&!['seed','seat'].includes(key))a[key]=(a[key]||0)+v;}
mkdirSync('audit-results',{recursive:true});writeFileSync('audit-results/capabilities-'+shard+'.json',JSON.stringify({revision:process.env.GITHUB_SHA,shard,rows,aggregate}));
console.log('CAPABILITIES '+JSON.stringify({shard,aggregate}));
