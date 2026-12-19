import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const quick=!!process.env.SMOKE;
const dir=mkdtempSync(join(tmpdir(),'hazard-'));
const git=(...a)=>execFileSync('git',a);
git('worktree','add','--detach',join(dir,'prod'),'3cba8f05f042c3d10f8497fd21cc55dfa9b5d396');
after(()=>{git('worktree','remove','--force',join(dir,'prod'));rmSync(dir,{recursive:true,force:true});});
const hash=b=>createHash('sha256').update(JSON.stringify(b,(_,v)=>v instanceof Set?[...v]:v instanceof Map?[...v]:v)).digest('hex');
async function load(root){
const get=p=>import(new URL('src/'+p,root));
const {spawn,makeChassis,ARENAS,tick,STEP}=await get('simulation.js?v=engine-360-r16');
const {moduleCards,applyDraftCard}=await get('dungeon-draft.js');
const {createCourse}=await get('dungeon-course.js');
const {attachCompiledTerrain}=await get('engine/geometry.js?v=engine-360-r16');
const catalog=new Map(moduleCards.map(c=>[c.key,c])),types=['bruiser','rogue','ranged'],seed0=8137;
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
  if(key==='recuperation'){
   for(const i of chosen)if(!roster[i].passives.includes('regen'))applyDraftCard([roster[i]],0,catalog.get('regen'),0);
  }
  const width=team?3:1;
  const players=Array.from({length:n/width},(_,i)=>({hp:100,name:'P'+i,squad:roster.slice(i*width,(i+1)*width)}));
  const b=spawn(players,arena,seed,1,null,positions);
  if(!team)for(const [i,u] of b.units.entries()){u.id=i;u.appearanceOwner=i===0?0:1+(i-1)%3;}
  if(key==='recuperation')for(const i of chosen)b.units[i].hp*=.58;
  b.workloadPolicy={mode:'balanced'};
  assert.equal(b.units.length,n);
  return {b,key,initial:b.units.slice(),samples:[],live:0,extra:0,shots:0};
 }
 return {build,close:()=>h?.detach()};
}

return {fixture,tick,STEP};
}
const arms=[await load(pathToFileURL(join(dir,'prod')+'/')),await load(new URL('../',import.meta.url))];
const pool=['combatsense','hazardous','quake','dash','piercing','backstep','opportunist'];
test('production and candidate with matched zone and mixed roster loads',()=>{
 for(const layout of quick?['concentrated']:['concentrated','distributed','team']){
  const team=layout==='team',n=team?12:100;
  for(let seed=8137;seed<(quick?8138:8140);seed++){
   for(const key of [null,'hazardous','quake','recuperation']){
    const pairs=arms.map(api=>{
     const f=api.fixture(n,layout,seed,true,pool);
     return {...f.build(key),api,f,exits:0,replans:0,hits:0};
    });
    assert.equal(hash(pairs[0].b),hash(pairs[1].b));
    const limit=quick?32:team?901:85;
    for(let k=0;k<limit;k++)for(const a of (k+seed)%2?[1,0]:[0,1]){
     const r=pairs[a];if(r.done)continue;
     const b=r.b;
     const t=performance.now(),out=r.api.tick(b,r.api.STEP),ms=performance.now()-t;
     if(k>=10){
      r.samples.push(ms);r.live+=b.units.filter(u=>u.hp>0).length;
      for(const u of b.units)if(u.hp>0&&['escape','hazard-position'].includes(u.objectivePlan?.kind)){
       r.exits++;if(u.objectivePlan.evaluatedAt===b.time)r.replans++;
      }
     }
     if(out!==null)r.done=true;
    }
    const rows=pairs.map(r=>{
     r.f.close();if(team)assert.ok(r.done);
     const s=r.samples,mean=s.reduce((a,b)=>a+b,0)/s.length;
     return {ms:mean,p95:s.sort((a,b)=>a-b)[Math.ceil(s.length*.95)-1],ticks:s.length,live:r.live/s.length,
      attacks:r.initial.reduce((a,u)=>a+u.combatStats.attacks,0),damage:r.initial.reduce((a,u)=>a+u.combatStats.damage,0),
      exits:r.exits,replans:r.replans};
    });
    console.log('ZONE '+JSON.stringify({layout,seed,key,rows}));
   }
  }
 }
});
