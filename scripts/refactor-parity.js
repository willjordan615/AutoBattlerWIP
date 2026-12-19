// Compare two separate checkouts; import each engine independently.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const baseline=process.argv[2];if(!baseline)throw Error('Supply the baseline checkout directory');
const base=await import(pathToFileURL(resolve(baseline,'src/simulation.js')).href);
const live=await import('../src/simulation.js');
const canonical=state=>JSON.stringify(state,(key,value)=>value instanceof Map?{map:[...value]}:value instanceof Set?{set:[...value]}:value);
const builds=[
 [['bruiser',['followthrough','disengage','growth']],['rogue',['dash','flank']],['ranged',['hazardous','ricochet']],['bruiser',['knockback','intercept']]],
 [['rogue',['followthrough','dodge']],['bruiser',['resolve','backstep']],['ranged',['piercing','disengage']],['rogue',['dash','flank']]],
 [['bruiser',[]],['rogue',[]],['ranged',[]],['bruiser',[]]]
];
function fixture(api,plan,index,seed){
 const players=plan.map(([type,keys],owner)=>{const c=api.makeChassis(type);for(const key of keys){c.mods[key]=key==='followthrough'?2:1;if(['dash','flank','dodge','intercept','backstep'].includes(key))c.passives.push(key);}return {name:'P'+owner,hp:100,streak:0,squad:[c]};});
 const state=api.spawn(players,api.ARENAS[index%api.ARENAS.length],seed,1);state.moduleTelemetry={};return state;
}
let ticks=0,rounds=0;
for(const [index,plan] of builds.entries())for(const seed of [123,601]){
 const a=fixture(base,plan,index,seed),b=fixture(live,plan,index,seed);
 assert.equal(canonical(a),canonical(b),'initial state differs');let ended=false;
 for(let i=0;i<901;i++){
  const old=base.tick(a,base.STEP),current=live.tick(b,live.STEP);ticks++;
  assert.deepEqual(current,old,'round outcome differs: '+index+'/'+seed+'/'+i);
  if(i%15===0||old!==null)assert.equal(canonical(b),canonical(a),'state differs: '+index+'/'+seed+'/'+i);
  if(old!==null){ended=true;break;}
 }
 assert.ok(ended,'round did not complete');assert.equal(canonical(b),canonical(a));rounds++;
}
console.log('REFACTOR_PARITY '+JSON.stringify({rounds,ticks,exact:true}));

// Mixed squads exercise multiple simultaneous reactions, allied support,
// cast selection and legacy utility timing in a complete ordinary match.
const draft=await Promise.all([import(pathToFileURL(resolve(baseline,'src/dungeon-draft.js')).href),import('../src/dungeon-draft.js')]);
const packages=[['dodge','bulwark','haste'],['dash','flank','focus'],['intercept','aegis','anchor'],['backstep','repulsion','stasis'],['summon','rally','coordinated'],['hook','quake','exchange'],['echo','phantom','suppress'],['enlarge','hex','tether']];
for(const [seed,mode,recognition] of [[8127,'balanced',null],[8128,'balanced',null],[8129,'legacy',false],[8130,'revised',true]]){
 const states=[base,live].map((api,index)=>{
  const {applyDraftCard,moduleCards}=draft[index];
  const players=Array.from({length:4},(_,owner)=>({hp:100,name:'P'+owner,squad:Array.from({length:3},(_,i)=>{
   const c=api.makeChassis(['bruiser','rogue','ranged'][i]);
   for(const key of packages[(owner*3+i+seed)%packages.length])applyDraftCard([c],0,moduleCards.find(m=>m.key===key));
   return c;
  })}));
  const b=api.spawn(players,api.ARENAS[seed%api.ARENAS.length],seed);b.moduleTelemetry={};
  if(recognition!==null)b.opportunityRecognition=recognition;
  b.mobilityTimingExperiment={key:'all',mode};if(mode!=='balanced')b.interceptRework=false;
  return b;
 });
 let ended=false;
 for(let i=0;i<901;i++){
  const a=base.tick(states[0],base.STEP),b=live.tick(states[1],live.STEP);ticks++;
  assert.deepEqual(a,b,'mixed outcome differs '+seed+'/'+i);
  if(i%5===0||a!==null)assert.equal(canonical(states[0]),canonical(states[1]),'mixed state differs '+seed+'/'+i);
  if(a!==null){ended=true;break;}
 }
 assert.ok(ended,'mixed round did not complete');rounds++;
}
console.log('EXTENDED_REFACTOR_PARITY '+JSON.stringify({rounds,ticks,exact:true}));

// Opt in on scalability refactors only. Reuse the exact PR base worktree
// and runner. Timing is evidence, while full-state divergence fails CI.
if(process.env.GITHUB_HEAD_REF?.startsWith('refactor/scalability-')){
 const {execFileSync}=await import('node:child_process');
 const compare=(script,...args)=>execFileSync(process.execPath,['scripts/'+script+'.js',baseline,...args],{stdio:'inherit'});
 compare('utility-efficiency-audit','--counts=36,100','--warmup=5','--ticks=30');
 compare('compare-exact-sweep','--counts=100','--ticks=40','--repeats=2');
 compare('compare-exact-sweep','--counts=1500','--ticks=2','--repeats=1');
}
