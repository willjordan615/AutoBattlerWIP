// Offline fixed-step worker budget. No HTTP, client rendering, SQLite or real accounts.
import {Session} from 'node:inspector/promises';
import {createWorld,join,advance} from '../../server/extraction-world.js';
import {command} from '../../server/extraction-party.js';
import {snapshot} from '../../server/extraction-stream.js';
import {captureWorld,checkpointInterval} from '../../server/extraction-checkpoint.js';
import {extractionRate} from '../../server/extraction-rate.js';
import {pathToFileURL} from 'node:url';

const round=x=>+x.toFixed(2);
export function measure({count,layout,epoch=128,seconds=15}){
 const r=createWorld(epoch),sites=r.world.sites.filter(s=>s.kind==='start');
 const parties=Array.from({length:count},(_,i)=>{
  const post=layout==='spread'?i%sites.length:0;
  const p=join(r,String(i),{goal:sites[post].id});
  command(p,{action:'Rally',goal:sites[(post+1)%sites.length].id});
  return p;
 });
 const ticks=[],events=[],dead=[],times={advance:0,snapshot:0,json:0,checkpoint:0};
 let peak=0,bytes=0,frames=0,nextSend=125,eventSeq=0;
 const rate={...extractionRate(),hz:10,limit:10};
 for(let step=1;step<=seconds*10;step++){
  const start=performance.now();
  dead.push(...advance(r,step/10,.1));
  for(const e of r.state.visualEvents)events.push({...e,eventSeq:++eventSeq});
  times.advance+=performance.now()-start;
  peak=Math.max(peak,r.state.units.length);
  if(step*100%checkpointInterval===0){
   const t=performance.now();
   captureWorld(r,rate,'benchmark',eventSeq);
   times.checkpoint+=performance.now()-t;
  }
  if(step*100>=nextSend){
   for(const p of parties){
    const t=performance.now();
    const frame=snapshot(r,p,events,dead,nextSend%1000===0);
    const mid=performance.now();
    bytes+=Buffer.byteLength(JSON.stringify(frame));frames++;
    times.snapshot+=mid-t;times.json+=performance.now()-mid;
   }
   nextSend+=125;events.length=dead.length=0;
  }
  ticks.push(performance.now()-start);
 }
 const elapsed=ticks.reduce((a,b)=>a+b,0);
 ticks.sort((a,b)=>a-b);
 return {count,layout,epoch,seconds,posts:sites.length,peak,active:parties.filter(p=>!p.done).length,
  frames,bytes,ticks:ticks.length,budgetPct:round(elapsed/(seconds*10)),p95Ms:round(ticks[Math.ceil(ticks.length*.95)-1]),
  msPerTick:Object.fromEntries(Object.entries(times).map(([k,v])=>[k,round(v/ticks.length)]))};
}

// Inclusive stacks overlap. Self samples are charged only to the executing function.
export function hotspots({nodes,samples}){
 const byId=new Map(nodes.map(n=>[n.id,n])),parents=new Map();
 for(const n of nodes)for(const child of n.children??[])parents.set(child,n.id);
 const self=new Map(),inclusive=new Map();
 const add=(map,k)=>map.set(k,(map.get(k)??0)+1);
 for(const sample of samples){
  const seen=new Set();
  for(let id=sample;id;id=parents.get(id)){
   const {functionName:name,url,lineNumber}=byId.get(id).callFrame;
   if(!name||!url.startsWith('file:'))continue;
   const key=url.split('/').at(-1).split('?')[0]+':'+(lineNumber+1)+' '+name;
   if(sample===id)add(self,key);
   if(!seen.has(key)){add(inclusive,key);seen.add(key);}
  }
 }
 const top=m=>Object.fromEntries([...m].sort((a,b)=>b[1]-a[1]).slice(0,14).map(([k,v])=>[k,round(100*v/samples.length)]));
 return {samples:samples.length,selfPct:top(self),inclusivePct:top(inclusive)};
}

async function run(){
 const [n='20',layout='spread',seed='128',mode='timing']=process.argv.slice(2);
 const count=Number(n),epoch=Number(seed);
 if(!Number.isInteger(count)||count<1||count>20||!['spread','crowded'].includes(layout)||
    !Number.isSafeInteger(epoch)||epoch<0||!['timing','cpu'].includes(mode))throw Error('Use 1–20 squads, spread|crowded, epoch, timing|cpu');
 const config={count,layout,epoch};
 measure({...config,seconds:2});
 if(mode==='timing')return console.log(JSON.stringify(measure(config)));
 const session=new Session();
 session.connect();
 try{
  await session.post('Profiler.enable');await session.post('Profiler.start');
  const result=measure(config);
  const {profile}=await session.post('Profiler.stop');
  console.log(JSON.stringify({...result,...hotspots(profile)}));
 }finally{session.disconnect();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run();
