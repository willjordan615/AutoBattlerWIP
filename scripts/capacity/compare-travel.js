// Paired serial timing against an independent checkout. Use the same Node
// process, alternate which side runs first, and check all saved state.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {equivalent} from './checkpoint-parity.js';
import {extractionRate} from '../../server/extraction-rate.js';
const here=new URL('../../',import.meta.url);
if(!process.argv[2])throw Error('Supply a separate reference checkout directory');
const baseline=pathToFileURL(resolve(process.argv[2])+'/');
assert.notEqual(here.href,baseline.href);
const modules=await Promise.all([baseline,here].map(async dir=>({
 ...await import(new URL('server/extraction-world.js',dir)),
 ...await import(new URL('server/extraction-party.js',dir)),
 ...await import(new URL('server/extraction-checkpoint.js',dir))
})));
const rate={...extractionRate(),hz:10,limit:10};
function make(api,layout){
 const w=api.createWorld(128),sites=w.world.sites.filter(s=>s.kind==='start');
 for(let i=0;i<20;i++){
  const n=layout==='spread'?i%sites.length:0;
  const p=api.join(w,String(i),{goal:sites[n].id});
  api.command(p,{action:'Rally',goal:sites[(n+1)%sites.length].id});
 }
 return w;
}
for(const layout of ['spread','crowded']){
 const worlds=modules.map(api=>make(api,layout)),times=[[],[]];
 for(let i=1;i<=150;i++){
  for(const j of i%2?[0,1]:[1,0]){
   const start=performance.now();
   modules[j].advance(worlds[j],i/10,.1);
   times[j].push(performance.now()-start);
  }
  const saved=modules.map((api,j)=>api.captureWorld(worlds[j],rate,'study'));
  assert.ok(equivalent(...saved),layout+' '+i);
 }
 const [reference,candidate]=times.map(list=>({
  avgMs:list.reduce((a,b)=>a+b)/150,p95Ms:list.sort((a,b)=>a-b)[142],over100:list.filter(t=>t>100).length
 }));
 console.log(JSON.stringify({layout,reference,candidate}));
}
