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
