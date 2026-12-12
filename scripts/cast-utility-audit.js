// Matched-seed screen of the revised twelve active utilities. Provisional balance only.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {mkdirSync,writeFileSync} from 'node:fs';
import {ARENAS,STEP,spawn,tick,makeChassis,rng,teamPercent} from '../src/simulation.js';
import {rankRound} from '../src/headless.js';
import {CAST_KEYS} from '../src/engine/cast-definitions.js?v=engine-360-r16';
import {types,cards,equip,randomPicks} from './final-audit-builds.js';
const shard=Number(process.argv[2]||0),rows=[];
const controls=['dash','dodge','bulwark','regen','flank','backstep'];
function fixture(key,i){
 const seed=6200+i,seat=i%4,size=2+Math.floor(i/3)%2,type=types[i%3],arena=ARENAS[(i+Math.floor(i/3))%3],round=8;
 const random=rng(seed*97);
 const players=Array.from({length:4},(_,owner)=>({name:'P'+owner,hp:100,squad:Array.from({length:size},(_,j)=>makeChassis(owner===seat&&j===0?type:types[Math.floor(random()*3)]))}));
 // Three existing draft picks on focal: two attack modules, one active utility
 // on an ally. Other squads get four legal random picks; their choices are
 // frozen between arms. No extra module on focal before the comparison.
 const pair=i%2?['precision','burning']:['sunder','chain'];
 for(const k of pair)equip(players,seat,0,k);
 equip(players,seat,1,'dash');
 for(let owner=0;owner<4;owner++)if(owner!==seat)randomPicks(players,owner,4,random);
 return {players,seed,seat,size,type,arena,round,control:controls[i%controls.length]};
}
function play(f,key,arm){
 const players=structuredClone(f.players);
 if(arm!=='none')equip(players,f.seat,0,arm==='spell'?key:f.control);
 const b=spawn(players,f.arena,f.seed,f.round);b.moduleTelemetry={};
 const u=b.units.find(v=>v.id===f.seat*100);let hpAuc=0,alive=0,peak=0,time=0,end=null,ticks=0;
 const original=b.units.filter(v=>v.owner===f.seat&&v.summonedBy==null);
 const initial=original.reduce((n,v)=>n+v.maxHp,0);
 const start=performance.now();
 for(let t=0;t<900;t++){
  if(end===null){
   end=tick(b,STEP);ticks++;peak=Math.max(peak,b.units.filter(v=>v.hp>0).length);
   for(const v of b.units)assert.ok(Number.isFinite(v.hp+v.maxHp+v.x+v.y)&&v.hp>=0&&v.hp<=v.maxHp+1e-6,'illegal state '+key+'/'+arm+'/'+f.seed);
  }
  hpAuc+=original.reduce((n,v)=>n+Math.max(0,v.hp),0)/initial/900;
  alive+=Number(u.hp>0)/900;
 }
 time=performance.now()-start;
 const rank=rankRound({players,seed:f.seed,round:f.round},b),m=b.moduleTelemetry[u.id]?.[key]||{};
 return {key,arm,seed:f.seed,type:f.type,size:f.size,arena:f.arena.name,control:f.control,
  win:Number(rank[0]===f.seat),place:rank.indexOf(f.seat)+1,hp:teamPercent(b,f.seat),hpAuc,alive,damage:b.damageDealt[f.seat],focalDamage:u.combatStats.damage,attacks:u.combatStats.attacks,
  started:m.castStarted||0,released:m.castReleased||0,fizzled:m.castFizzled||0,used:Number((m.castReleased||0)>0),
  summonDamage:b.units.filter(v=>v.summonedBy===u.id).reduce((n,v)=>n+(v.combatStats?.damage||0),0),time:b.time,timeout:Number(b.time>=30-1e-6),ms:time,ticks,peak};
}
for(let i=shard*6;i<(shard+1)*6;i++)for(const key of CAST_KEYS){
 const f=fixture(key,i);
 for(const arm of (i%2?['spell','control','none']:['none','control','spell']))rows.push(play(f,key,arm));
}
const agg={};
for(const r of rows){
 const a=agg[r.key+'/'+r.arm]||={n:0};
 a.n++;
 for(const [k,v] of Object.entries(r))if(typeof v==='number'&&!['seed','size'].includes(k))a[k]=(a[k]||0)+v;
}
mkdirSync('audit-results',{recursive:true});writeFileSync('audit-results/cast-utility-'+shard+'.json',JSON.stringify({rows,aggregate:agg}));
console.log('CAST AUDIT '+JSON.stringify({shard,rounds:rows.length,aggregate:agg}));
