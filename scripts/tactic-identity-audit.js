// Measure actual behavior attributable to a player's Tactics pick, with
// identical stats, opponents, spawns, and random seed in each comparison.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {ARENAS,STEP,makeChassis,spawn,tick,stats,teamPercent,distance,rng} from '../src/simulation.js';
import {rankRound} from '../src/headless.js';
import {types,equip,randomPicks} from './final-audit-builds.js';
import {policies,applyPolicy} from './ai-calibration-policies.js';
const arm=process.argv[2],policy=policies[arm],shard=Number(process.argv[3]);assert.ok(policy&&[0,1,2].includes(shard));
const keys=['vanguard','coordinator','skirmish','combatsense','sentinel','opportunist'];
const newRow=()=>({n:0,frames:0,allyFrames:0,allyDistance:0,protectedFocus:0,targetFrames:0,rangeError:0,rangeAccess:0,targetHp:0,targetRecovery:0,hold:0,observe:0,engage:0,travel:0,moving:0,retargets:0,attackFrames:0,attacks:0,damage:0,received:0,survived:0,hp:0,win:0,place:0,timeout:0,time:0});
const sum=(a,b)=>{for(const [k,v] of Object.entries(b))a[k]+=v;};
const results={},pairs=[];
function play(players,seed,arena,round,seat){
 const b=applyPolicy(spawn(players,arena,seed,round),policy),u=b.units.find(x=>x.id===seat*100),r=newRow();let last=null;
 for(let t=0;t<900;t++){
  const end=tick(b,STEP);
  if(u.hp>0&&t%10===0){
   r.frames++;const allies=b.units.filter(x=>x.owner===seat&&x!==u&&x.hp>0),e=b.units.find(x=>x.id===u.focus&&x.hp>0);
   if(allies.length){r.allyFrames++;r.allyDistance+=Math.min(...allies.map(a=>distance(a,u)));}
   if(e){r.targetFrames++;const st=stats(u),es=stats(e),d=distance(e,u);
    r.rangeError+=Math.abs(d-st.range*.85)/Math.max(1,st.range);
    r.rangeAccess+=Number(d<=st.range);r.targetHp+=e.hp/e.maxHp;
    r.targetRecovery+=Math.max(0,Math.min(1,(e.cd||0)/Math.max(.1,es.rate)));
    r.protectedFocus+=Number(allies.some(a=>e.focus===a.id));
    if(last!==null&&last!==e.id)r.retargets++;last=e.id;
   }
   r.hold+=Number(!!u.holdingPosition);r.observe+=Number(u.objectivePlan?.kind==='observe');
   r.engage+=Number(u.objectivePlan?.kind==='engage');r.travel+=Number(u.objectivePlan?.kind==='travel');
   r.moving+=Number(!!(u.moveDecision?.x||u.moveDecision?.y));r.attackFrames+=Number(!!u.attack);
  }
  if(end!==null)break;
 }
 const rank=rankRound({players,seed,round},b);
 assert.ok(Number.isFinite(u.hp)&&Number.isFinite(u.x)&&Number.isFinite(u.y));
 Object.assign(r,{n:1,attacks:u.combatStats.attacks,damage:u.combatStats.damage,received:u.combatStats.damageTaken,survived:Number(u.hp>0),hp:teamPercent(b,seat),win:Number(rank[0]===seat),place:rank.indexOf(seat)+1,timeout:Number(b.time>=30-1e-6),time:b.time});
 return r;
}
for(const key of keys)for(const copies of [1,2]){
 const group=results[key+':'+copies]={full:newRow(),statsOnly:newRow()};
 for(let j=0;j<6;j++){
  const seed=51000+shard*1000+j*19,seat=(j+shard)%4,round=7,arena=ARENAS[(j+shard)%3];
  const players=Array.from({length:4},(_,i)=>({name:'P'+i,hp:j%2?(i===(seat+1)%4?65:40):50,squad:[makeChassis(types[(j+i+shard)%3]),makeChassis(types[(j+i+1)%3])]}));
  for(let i=0;i<4;i++)if(i!==seat)randomPicks(players,i,3,rng(seed*101+i));
  const ch=players[seat].squad[0];const initial=structuredClone(ch);
  for(let c=0;c<copies;c++)equip(players,seat,0,key);
  const ctrl=structuredClone(players),cc=ctrl[seat].squad[0];
  // Keep the actual module stat bonuses and remove only its behavior
  // declarations. The focal fighter has no other drafted Tactics.
  cc.weights=initial.weights;
  delete cc.tactics;delete cc.tacticsProfile;
  cc.modules=initial.modules;
  assert.deepEqual(cc.mods,ch.mods);
  const x=play(players,seed,arena,round,seat),y=play(ctrl,seed,arena,round,seat);
  sum(group.full,x);sum(group.statsOnly,y);
  pairs.push({key,copies,seed,type:ch.type,full:x,statsOnly:y});
 }
}
const report={arm,shard,revision:process.env.GITHUB_SHA,results,pairs};
mkdirSync('audit-results',{recursive:true});writeFileSync('audit-results/identity-'+arm+'-'+shard+'.json',JSON.stringify(report));
console.log('IDENTITY '+JSON.stringify({arm,shard,results}));
