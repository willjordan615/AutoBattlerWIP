// Compare exact compiled Dungeon Lab battle states with a separate checkout.
// Usage: node scripts/compare-exact-sweep.js /path/to/baseline [--counts=100,500,1500] [--repeats=2]
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const baseline=process.argv[2];
if(!baseline||baseline.startsWith('--'))throw Error('A separate baseline checkout is required');
const arg=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=')[1];
const counts=(arg('counts')||'100,500,1500').split(',').map(Number),repeats=Number(arg('repeats')||2),seed=Number(arg('seed')||8127);
const layouts=(arg('layouts')||'ffa-distributed,ffa-concentrated').split(',');
const load=async root=>({...await import(new URL('src/dungeon-course.js',root)),...await import(new URL('src/engine/geometry.js?v=engine-360-r16',root))});
const [before,after]=await Promise.all([load(pathToFileURL(resolve(baseline)+'/')),load(new URL('../',import.meta.url))]);
const hash=b=>createHash('sha256').update(JSON.stringify(b,(_,v)=>v instanceof Set?{set:[...v]}:v instanceof Map?{map:[...v]}:v)).digest('hex');
function bench(eng,n,benchmark,ticks){
 const r=eng.createCourse(seed,{worldPreset:'benchmark'+n,benchmark,utilities:true,workload:'balanced'}),h=eng.attachCompiledTerrain(r.battle.arena);
 assert.ok(h,'Compiled terrain required');
 const trace=[],timings=[];
 try{for(let i=0;i<ticks;i++){assert.equal(r.status,'exploring');const t=performance.now();eng.stepCourse(r);timings.push(performance.now()-t);trace.push(hash(r.battle));}}
 finally{h.detach();}
 return {tps:ticks*1000/timings.reduce((a,b)=>a+b,0),trace};
}
for(const n of counts)for(const layout of layouts)for(let i=0;i<repeats;i++){
 const ticks=Number(arg('ticks')||(n<=100?30:n<=500?8:2));let a,b;
 if(i%2){b=bench(after,n,layout,ticks);a=bench(before,n,layout,ticks);}
 else{a=bench(before,n,layout,ticks);b=bench(after,n,layout,ticks);}
 assert.deepEqual(b.trace,a.trace,'Full exact battle-state mismatch');
 console.log(JSON.stringify({n,layout,ticks,seed,repeat:i+1,before:a.tps,after:b.tps,gain:b.tps/a.tps-1,parity:true}));
}
