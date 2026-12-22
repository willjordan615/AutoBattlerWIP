// Short controlled bursts. Suppress per-second population changes; deaths stand.
import {extractionRate,pump,observeRate} from '../server/extraction-rate.js';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {snapshot} from '../server/extraction-stream.js';
import {guardianTypes} from '../server/extraction-events.js';
import {initializeUnit} from '../src/engine/round.js';
import {makeChassis,rng} from '../src/simulation.js';

function fixture(dense,count,elite){
 const r=createWorld(128),posts=r.world.sites.filter(s=>s.kind==='start');
 for(let i=0;i<12;i++)join(r,i,{goal:posts[dense?0:i%posts.length].id});
 const heroes=r.state.units.slice();
 assert.equal(heroes.length,36);
 for(let i=0;i<count;i++){
  const a=heroes[i];
  let u;
  for(let j=0;j<32&&!u;j++){
   const angle=(i+j)*2.4;
   u=r.factory.live.spawnAt({x:a.x+140*Math.cos(angle),y:a.y+140*Math.sin(angle),bodyMod:'skeletal'});
  }
  assert.ok(u);
  r.factory.state.units.pop();
  u.id=r.nextId++;delete u.menuSpawnTime;
  r.state.units.push(u);
  r.state.exploration.patrols[u.id]={x:a.x,y:a.y};
 }
 if(elite){
  const spec=guardianTypes.warden,c=makeChassis(spec.type),a=heroes[0];
  Object.assign(c.mods,spec.mods);c.passives=[...spec.passives];
  const home={x:a.x+90,y:a.y};
  const u=initializeUnit(c,1,r.nextId++,1,home,r.arena,rng(128));
  Object.assign(u,{eventKind:'warden',bodyModOverride:spec.body,awarenessDistance:520});
  r.state.units.push(u);
  r.dynamic.actors.set(u.id,{kind:'warden',home,route:[home],way:0,end:600,key:'test'});
 }
 return r;
}

function sample(dense,count,elite,replay){
 const r=fixture(dense,count,elite),times=[],frames=[],events=[],dead=[];
 const rate=extractionRate(),steps={};
 let bytes=0,sendMs=0;
 const cpu=process.cpuUsage(),start=performance.now();
 for(let i=0;i<120;i++){
  const t=i/30;
  r.lastSecond=Math.floor(t);
  const before=performance.now();
  const progress=pump(rate,r.state,1000/30,dt=>{
   steps[rate.hz]=(steps[rate.hz]??0)+1;
   dead.push(...advance(r,t,dt));
   times.push(performance.now()-before);
   events.push(...r.state.visualEvents);
  });
  if((i+1)%4===0){
   const send=performance.now();
   for(const [key,p] of r.parties){
    const data=JSON.stringify(snapshot(r,p,events,dead,i%32===3));
    bytes+=Buffer.byteLength(data);
    if(replay&&key===0)frames.push(data);
   }
   sendMs+=performance.now()-send;
   events.length=dead.length=0;
  }
  observeRate(rate,1000/30,performance.now()-before,progress);
 }
 const elapsed=performance.now()-start,used=process.cpuUsage(cpu);
 times.sort((a,b)=>a-b);
 if(replay)writeFileSync(replay,'['+frames.join(',')+']');
 const round=n=>+n.toFixed(2);
 return {dense,count,elite,steps,p50:round(times[Math.ceil(times.length*.5)-1]),p95:round(times[Math.ceil(times.length*.95)-1]),max:round(times.at(-1)),
  sendMs:round(sendMs/30),msPerTick:round(elapsed/times.length),budgetPct:round(elapsed/40),corePct:round((used.user+used.system)/40000),
  rssMiB:round(process.memoryUsage().rss/2**20),KiBps:round(bytes/4096),remaining:r.state.units.length};
}
sample(false,0,false);
for(const dense of [false,true])for(const count of [0,12,36])for(const elite of [false,true])
 console.log(JSON.stringify(sample(dense,count,elite,dense&&count===36&&elite&&process.argv[2])));
