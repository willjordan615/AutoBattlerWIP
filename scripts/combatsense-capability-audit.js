// Fictional arena module diagnostic. Opponent builds, seeds and global
// policy are identical within each pair; only focal Combat Sense varies.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {ARENAS,STEP,spawn,makeChassis,stats,tick,rng,distance} from '../src/simulation.js';
import {attackLine} from '../src/engine/geometry.js?v=engine-360-r16';
import {rankRound} from '../src/headless.js';
import {TACTIC_DEFINITIONS} from '../src/engine/module-registry.js?v=engine-360-r16';
import {equip,randomPicks,types} from './final-audit-builds.js';
import {REASONING_CAPABILITIES,hasReasoning} from '../src/engine/reasoning-capabilities.js?v=engine-360-r16';
const shard=Number(process.argv[2]);assert.ok([0,1,2,3].includes(shard));
const grants=Object.keys(REASONING_CAPABILITIES).filter(k=>REASONING_CAPABILITIES[k].includes('combatsense'));
const arms=['noPick','equalCost','statsOnly','personalOnly','full','grantWithStats',...grants.map(k=>'without:'+k),'only:offensiveAssessment','only:rangeAssessment','fullPlusDanger'];
const rows=[];
function run(base,seat,seed,arena,arm,context,copies){
 const players=structuredClone(base),ch=players[seat].squad[0],before=structuredClone(ch);
 const policy='capability-shared';
 if(arm==='equalCost'){for(let i=0;i<copies;i++)equip(players,seat,0,'precision');}
 else if(arm!=='noPick'){for(let i=0;i<copies;i++)equip(players,seat,0,'combatsense');}
 if(arm==='statsOnly'||arm==='grantWithStats'){
  ch.weights=before.weights;delete ch.tacticsProfile;
  if(arm==='statsOnly')delete ch.tactics;
 }
 let audit;
 if(arm==='personalOnly')audit={owner:seat,allow:[]};
 if(arm.startsWith('without:'))audit={owner:seat,allow:grants.filter(k=>k!==arm.slice(8))};
 if(arm.startsWith('only:'))audit={owner:seat,allow:[arm.slice(5)]};
 if(arm==='fullPlusDanger')audit={owner:seat,extra:['dangerAssessment']};
 const b=spawn(players,arena,seed,8);b.reasoningPolicy=policy;if(audit)b.combatSenseAudit=audit;
 b.moduleTelemetry={};
 const team=b.units.filter(u=>u.owner===seat),f=team[0],allies=team.slice(1),initial=team.reduce((n,u)=>n+u.maxHp,0),allyInitial=allies.reduce((n,u)=>n+u.maxHp,0);
 let hp=0,allyHp=0,alive=0,access=0,attack=0,exposure=0,samples=0,allyAccess=0,allyAttack=0,allySamples=0,switches=0,focus=null,ms=0,ticks=0,ended=false;
 let carrierDeath=null;
 for(let i=0;i<900;i++){
  if(!ended){
   const start=performance.now();const end=tick(b,STEP);ms+=performance.now()-start;ticks++;ended=end!==null;
   if(f.hp<=0&&carrierDeath===null)carrierDeath=b.time;
   if(i%10===0){
    if(f.hp>0){samples++;const st=stats(f),enemies=b.units.filter(e=>e.hp>0&&e.owner!==seat);
     access+=Number(enemies.some(e=>distance(e,f)<=st.range&&attackLine(f,e,b.arena,st)));
     attack+=Number(!!f.attack);
     exposure+=enemies.filter(e=>distance(e,f)<=stats(e).range&&attackLine(e,f,b.arena,stats(e))).length;
     if(f.focus!==null&&focus!==null&&f.focus!==focus)switches++;focus=f.focus;
    }
    for(const a of allies)if(a.hp>0){allySamples++;const st=stats(a);allyAccess+=Number(b.units.some(e=>e.owner!==seat&&e.hp>0&&distance(e,a)<=st.range&&attackLine(a,e,b.arena,st)));allyAttack+=Number(!!a.attack);}
   }
  }
  hp+=team.reduce((n,u)=>n+Math.max(0,u.hp),0)/initial/900;
  allyHp+=allies.reduce((n,u)=>n+Math.max(0,u.hp),0)/allyInitial/900;
  alive+=team.filter(u=>u.hp>0).length/team.length/900;
 }
 assert.ok(b.units.every(u=>Number.isFinite(u.x)&&Number.isFinite(u.y)&&Number.isFinite(u.hp)&&u.hp>=0));
 const rank=rankRound({players,seed,round:8,reasoningPolicy:policy,combatSenseAudit:audit},b);
 const m=team.reduce((n,u)=>n+(b.moduleTelemetry[u.id]?.hazardous?.groundCastStarted||0),0);
 return {seed,arm,context,copies,chassis:f.type,win:Number(rank[0]===seat),place:rank.indexOf(seat)+1,hp,allyHp,alive,access,attack,exposure,samples,allyAccess,allyAttack,allySamples,switches,ms,ticks,time:b.time,timeout:Number(b.time>=30-1e-6),damage:b.damageDealt[seat],focalDamage:f.combatStats.damage,received:f.combatStats.damageTaken,carrierSurvived:Number(f.hp>0),carrierLifetime:carrierDeath??30,casts:m};
}
for(let j=0;j<18;j++){
 const seed=113000+shard*2000+j*31,seat=(j+shard)%4,context=['clean','selfEquipment','allyEquipment'][Math.floor(j/3)%3],copies=1+(j%2),type=types[(j+shard)%3],arena=ARENAS[(j+shard)%ARENAS.length];
 const p=Array.from({length:4},(_,i)=>({name:'P'+i,hp:50,squad:Array.from({length:3},(_,k)=>makeChassis(i===seat&&k===0?type:i===seat&&k===1?'ranged':types[(i+j+k)%3]))}));
 for(let i=0;i<4;i++)if(i!==seat)randomPicks(p,i,4,rng(seed+i*29));
 if(context==='selfEquipment'){equip(p,seat,0,type==='ranged'?'hazardous':'chain');equip(p,seat,0,'focus');}
 if(context==='allyEquipment'){equip(p,seat,1,'hazardous');equip(p,seat,1,'focus');}
 for(let k=0;k<arms.length;k++)rows.push(run(p,seat,seed,arena,arms[(j+k)%arms.length],context,copies));
}
const aggregate={};
for(const r of rows){const a=aggregate[r.arm]||={n:0};a.n++;for(const [k,v] of Object.entries(r))if(typeof v==='number'&&!['seed','copies'].includes(k))a[k]=(a[k]||0)+v;}
mkdirSync('audit-results',{recursive:true});writeFileSync('audit-results/combat-sense-'+shard+'.json',JSON.stringify({shard,revision:process.env.GITHUB_SHA,rows,aggregate}));
console.log('COMBAT SENSE '+JSON.stringify({shard,aggregate}));
