// Research only, production 6.1.16. No runtime flags or engine changes.
// SMOKE=1 node --test tests/module-throughput.test.js
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCourse} from '../src/dungeon-course.js';
import {moduleCards,applyDraftCard} from '../src/dungeon-draft.js';
import {spawn,makeChassis,ARENAS,tick,STEP} from '../src/simulation.js?v=engine-360-r16';
import {attachCompiledTerrain} from '../src/engine/geometry.js?v=engine-360-r16';
const smoke=process.env.SMOKE==='1',types=['bruiser','rogue','ranged'];
const catalog=new Map(moduleCards.map(c=>[c.key,c]));
assert.equal(catalog.size,moduleCards.length);
const keys=smoke?['combatsense','summon','skirmish','dash','growth','regen','projectiles']:Array.from(catalog.keys());
const log=o=>console.log('AUDIT '+JSON.stringify(o,(_,v)=>typeof v==='number'?+v.toFixed(4):v));
const seed0=8127;
function shuffled(items,seed){
 const a=items.slice();
 for(let i=a.length-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=Math.floor(seed/4294967296*(i+1));[a[i],a[j]]=[a[j],a[i]];}
 return a;
}
function equip(type,key,support){
 const c=makeChassis(type);
 for(const k of [...support,...(key?[key]:[])]){
  const before=c.modules.length;
  applyDraftCard([c],0,catalog.get(k));
  assert.equal(c.modules.length,before+1,'No replacement allowed '+k);
 }
 return c;
}
function fixture(n,layout,seed,mixed,exclude){
 const team=layout==='team';
 const template=team?null:createCourse(seed,{worldPreset:'benchmark'+n,benchmark:'ffa-'+layout,utilities:false,workload:'balanced'}).battle;
 const arena=team?ARENAS[(seed-seed0)%ARENAS.length]:template.arena;
 const positions=template?.units.map(({x,y})=>[{x,y}]);
 // Changing chassis order across seeds prevents a fixed geometry / chassis pairing.
 const actors=Array.from({length:n},(_,i)=>types[(i+seed)%3]);
 const chosen=new Set(shuffled(actors.map((_,i)=>i),seed).slice(0,mixed?n/4:n));
 const pools=[['sunder','precision','range','area','siphon','knockback','velocity','burning','piercing','resolve','fortify'],
  ['focus','bulwark','regen','haste','aegis','anchor','dash','dodge','flank','hook','quake','stasis','intercept','exchange','phantom','repulsion']];
 const available=pools.map(pool=>pool.filter(k=>catalog.has(k)&&!exclude.includes(k)));
 const selections=available.map((pool,j)=>shuffled(pool,seed*31+j));
 const support=actors.map((_,i)=>mixed?selections.map(pool=>pool[i%pool.length]):[]);
 const h=team?null:attachCompiledTerrain(arena);
 if(!team)assert.ok(h);
 function build(key){
  const roster=actors.map((t,i)=>equip(t,chosen.has(i)?key:null,support[i]));
  const width=team?3:1;
  const players=Array.from({length:n/width},(_,i)=>({hp:100,name:'P'+i,squad:roster.slice(i*width,(i+1)*width)}));
  const b=spawn(players,arena,seed,1,null,positions);
  if(!team)for(const [i,u] of b.units.entries()){u.id=i;u.appearanceOwner=i===0?0:1+(i-1)%3;}
  b.workloadPolicy={mode:'balanced'};
  assert.equal(b.units.length,n);
  return {b,key,initial:b.units.slice(),samples:[],live:0,extra:0,shots:0};
 }
 return {build,close:()=>h?.detach()};
}
function run(n,layout,seed,group,mixed,warm,ticks){
 const f=fixture(n,layout,seed,mixed,group);
 const arms=[null,...group].map(f.build);
 const order=shuffled(arms,seed);
 // Rotate starting arm on each tick. No serialization, counters or setup timed.
 try{
  for(let i=0;i<warm+ticks;i++)for(let j=0;j<order.length;j++){
   const arm=order[(i+j)%order.length],b=arm.b;
   if(i>=warm){
    arm.live+=b.units.filter(u=>u.hp>0).length;
    arm.extra+=b.units.filter(u=>u.hp>0&&u.summonedBy!=null).length;
    arm.shots+=b.projectiles?.length||0;
   }
   const start=performance.now();const result=tick(b,STEP);const elapsed=performance.now()-start;
   assert.equal(result,null,'early end '+[n,layout,seed,arm.key,i]);
   if(i>=warm)arm.samples.push(elapsed);
  }
 }finally{f.close();}
 const results=arms.map(({key,samples,live,extra,shots,initial})=>{
  const ms=samples.reduce((a,b)=>a+b)/ticks;
  const sorted=samples.slice().sort((a,b)=>a-b);
  return {key,ms,p50:sorted[Math.floor(ticks/2)],p95:sorted[Math.ceil(ticks*.95)-1],live:live/ticks,extra:extra/ticks,shots:shots/ticks,
   attacks:initial.reduce((s,u)=>s+u.combatStats.attacks,0)};
 });
 const base=results[0];
 const rows=results.slice(1).map(r=>({...r,ratio:r.ms/base.ms,perLive:r.ms/base.ms*base.live/r.live}));
 log({layout,n,seed,mixed,warm,ticks,base,rows});
 return rows;
}
test('screen all legal cards and confirm high-cost signals with mixed rosters',()=>{
 const score={team:new Map(),concentrated:new Map()};
 for(const layout of Object.keys(score)){
  const n=layout==='team'?12:36;
  run(n,layout,seed0,['combatsense','dash'],false,1,smoke?2:30);
  for(let rep=0;rep<(smoke?1:2);rep++){
   const order=shuffled(keys,9000+rep);
   for(let i=0;i<order.length;i+=6){
    const group=order.slice(i,i+6);
    const rows=run(n,layout,seed0+rep,group,false,smoke?1:8,smoke?3:layout==='team'?120:60);
    for(const r of rows){
     const a=score[layout].get(r.key)||[];a.push(r.ratio);score[layout].set(r.key,a);
    }
   }
  }
 }
 for(const layout of ['concentrated','distributed','team']){
  const team=layout==='team',s=score[team?'team':'concentrated'];
  // Require a repeat signal by ranking on the lower of the two screen ratios.
  const ranked=keys.filter(k=>k!=='combatsense').sort((a,b)=>Math.min(...s.get(b))-Math.min(...s.get(a)));
  const group=['combatsense',...ranked.slice(0,smoke?2:6)];
  log({layout,group});
  for(let rep=0;rep<(smoke?1:3);rep++)
   run(team?12:100,layout,seed0+10+rep,group,true,smoke?1:10,smoke?3:team?150:75);
 }
});
