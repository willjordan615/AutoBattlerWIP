import test from 'node:test';
import assert from 'node:assert/strict';
import {makeScalingState} from '../src/engine/scaling-fixture.js?v=engine-360-r16';
import {createScaleSession,ACTOR_STRIDE,scaleSnapshot} from '../src/engine/scaling-session.js?v=engine-360-r16';
import {createScaleMessageHandler} from '../src/browser/scale-worker-protocol.js?v=engine-360-r16';
import {createScaleWorkerClient} from '../src/browser/scale-worker-client.js?v=engine-360-r16';
import {makeWorldBounds} from '../src/engine/world-bounds.js?v=engine-360-r16';
import {bound} from '../src/engine/geometry.js?v=engine-360-r16';
import {navigationPath} from '../src/engine/navigation.js?v=engine-360-r16';
import {spawnProjectileVolley,advanceProjectiles} from '../src/engine/projectiles.js?v=engine-360-r16';
import {makeChassis,stats} from '../src/engine/stats.js?v=engine-360-r16';
import {spawn} from '../src/engine/round.js?v=engine-360-r16';
import {STEP,radiusOf} from '../src/engine/config.js?v=engine-360-r16';
import {tick} from '../src/engine/loop.js?v=engine-360-r16';
import {visibleActor} from '../src/browser/viewport-culling.js?v=2026-12-18-movement-efficiency-6114';

test('worker protocol produces exactly the same snapshots as direct simulation',()=>{
 const options={count:12,seed:71,layout:'arena',workload:'default'};
 const direct=createScaleSession(options),raw=makeScalingState(12,71);
 const out=[];const handle=createScaleMessageHandler((data,transfer)=>out.push(structuredClone(data,{transfer})),()=>0);
 handle({kind:'start',requestId:1,generation:3,options});
 assert.deepEqual(out.at(-1).snapshot,direct.snapshot());
 for(let i=0;i<8;i++){
  handle({kind:'advance',requestId:i+2,generation:3,steps:3});
  const expected=direct.advance(3);for(let j=0;j<3;j++)tick(raw,STEP);
  assert.deepEqual(out.at(-1).snapshot,expected.snapshot);
  assert.deepEqual(expected.snapshot,scaleSnapshot(raw,false));
 }
 handle({kind:'advance',requestId:10,generation:2,steps:1});
 assert.equal(out.at(-1).kind,'error');
 handle({kind:'advance',requestId:11,generation:3,steps:7});
 assert.equal(out.at(-1).kind,'error');
});
test('worker transport bounds queued work and ignores obsolete generations',()=>{
 class Mock{
  handlers=new Map();messages=[];terminated=false;
  addEventListener(type,cb){this.handlers.set(type,cb);}
  postMessage(data){this.messages.push(data);}
  terminate(){this.terminated=true;}
  emit(data){this.handlers.get('message')({data});}
 }
 const workers=[],frames=[];
 const c=createScaleWorkerClient({makeWorker:()=>{const w=new Mock();workers.push(w);return w;},onFrame:data=>frames.push(data)});
 assert.ok(c.start({count:12}));assert.equal(c.advance(1),false);
 const old=workers[0],first=old.messages[0];
 assert.ok(c.start({count:36}));assert.ok(old.terminated);
 old.emit({...first,kind:'frame'});assert.equal(frames.length,0);
 const w=workers[1],request=w.messages[0];
 w.emit({...request,kind:'frame'});assert.equal(frames.length,1);
 assert.ok(c.advance(3));assert.equal(c.advance(3),false);
 c.dispose();assert.ok(w.terminated);assert.equal(c.start({count:12}),false);
});
test('1,000 distributed identities remain unique; inactive residents do not advance until activated',()=>{
 const a=createScaleSession({count:1000,seed:17,layout:'frontier',workload:'local'}),initial=a.snapshot();
 assert.equal(initial.actors.length/ACTOR_STRIDE,1000);
 assert.equal(initial.alive,1000);assert.equal(initial.activeRegions,4);
 assert.equal(initial.activeActors+initial.dormantActors,1000);
 const ids=[];for(let i=0;i<initial.actors.length;i+=ACTOR_STRIDE)ids.push(initial.actors[i]);
 assert.equal(new Set(ids).size,1000);assert.ok(initial.width>720&&initial.height>520);
 const first=a.advance(2).snapshot;assert.equal(first.tick,2);
 assert.ok(first.regions.slice(0,4).every(r=>r.tick===2));
 assert.ok(first.regions.slice(4).every(r=>r.tick===0));
 const dormant=initial.regions[4],offset=initial.regions.slice(0,4).reduce((n,r)=>n+r.alive,0)*ACTOR_STRIDE;
 assert.deepEqual(first.actors.slice(offset,offset+dormant.alive*ACTOR_STRIDE),initial.actors.slice(offset,offset+dormant.alive*ACTOR_STRIDE));
 const activated=a.activate(4);assert.equal(activated.activeRegions,5);assert.equal(activated.regions[4].tick,0);
 const next=a.advance(1).snapshot;assert.equal(next.regions[4].tick,1);assert.equal(next.regions[0].tick,3);assert.equal(next.regions[5].tick,0);
 assert.throws(()=>a.activate(9999));
});
test('all-active regions run independently at the same fixed timestep',()=>{
 const a=createScaleSession({count:120,seed:71,layout:'distributed'}),b=createScaleSession({count:120,seed:71,layout:'distributed'});
 assert.equal(a.snapshot().activeActors,120);
 for(let i=0;i<3;i++)assert.deepEqual(a.advance(3),b.advance(3));
 assert.ok(a.snapshot().regions.every(r=>r.tick===9&&r.status==='active'));
});
test('shared world boundaries support movement, routes and projectiles beyond the original arena',()=>{
 const arena={obstacles:[],bounds:makeWorldBounds(1800,1300),navigationMode:'exact'};
 const players=[{name:'A',hp:100,squad:[makeChassis('ranged')]},{name:'B',hp:100,squad:[makeChassis('bruiser')]}];
 const s=spawn(players,arena,17),[a,b]=s.units;
 a.x=920;a.y=850;b.x=1040;b.y=850;bound(a,arena);bound(b,arena);
 assert.equal(a.x,920);assert.equal(b.y,850);
 const path=navigationPath(a,{x:1500,y:1000},arena,radiusOf(a)+3);assert.ok(path?.length);assert.deepEqual(path.at(-1),{x:1500,y:1000});
 spawnProjectileVolley(s,a,b,stats(a));const attacks=[];
 for(let i=0;i<20;i++)advanceProjectiles(s,STEP,attacks);
 assert.ok(attacks.some(hit=>hit.target===b));
 b.x=1900;b.y=1400;bound(b,arena);assert.equal(b.x,1780-radiusOf(b)-3);assert.equal(b.y,1280-radiusOf(b)-3);
});
test('camera culling only affects clearly offscreen presentation',()=>{
 const canvas={width:720,height:520},u={x:1000,y:800};
 assert.ok(visibleActor(u,null,canvas));assert.ok(!visibleActor(u,{zoom:2,left:0,top:0},canvas));
 assert.ok(visibleActor(u,{zoom:2,left:900,top:700},canvas));
});

test('inactive regional snapshot cache is independent of caller writes and transfers',()=>{
 const a=createScaleSession({count:120,seed:17,layout:'frontier',workload:'local'});
 const first=a.snapshot(),reference=a.snapshot();
 first.actors.fill(-1);first.shots.fill(-1);
 assert.deepEqual(a.snapshot(),reference);
 const transferred=a.snapshot();
 structuredClone(transferred,{transfer:[transferred.actors.buffer,transferred.shots.buffer]});
 assert.deepEqual(a.snapshot(),reference);
 a.activate(4);
 const next=a.advance(2).snapshot;
 assert.equal(next.regions[4].tick,2);
 assert.equal(next.regions[5].tick,0);
 assert.equal(next.activeRegions,5);
 const check=a.snapshot();next.actors.fill(-1);
 assert.deepEqual(a.snapshot(),check);
});

import {mergeRegionalSnapshots} from '../src/engine/regional-snapshot-merge.js?v=engine-360-r16';
import {createParallelScaleClient} from '../src/browser/parallel-scale-client.js?v=engine-360-r16';

test('regional shards preserve global order and exact world snapshots',()=>{
 for(const layout of ['distributed','frontier'])for(const total of [1,2,4]){
  const options={count:120,seed:71,layout,workload:'local'};
  const direct=createScaleSession(options);
  const parts=Array.from({length:total},(_,index)=>createScaleSession({...options,shard:{index,total}}));
  let clock=0;
  const merge=()=>mergeRegionalSnapshots(parts.map(p=>p.snapshot()),clock);
  assert.deepEqual(merge(),direct.snapshot());
  for(const steps of [1,3,2]){
   const a=direct.advance(steps);const b=parts.map(p=>p.advance(steps));
   clock+=Math.max(...b.map(r=>r.completed));assert.deepEqual(merge(),a.snapshot);
  }
  if(layout==='frontier'){
   direct.activate(5);parts[5%total].activate(5);
   assert.deepEqual(merge(),direct.snapshot());
  }
  const saved=merge();const copy=merge();
  saved.actors.fill(-1);assert.deepEqual(merge(),copy);
 }
});
test('parallel coordinator publishes only complete barriers and rejects overlapping work',()=>{
 const options={count:120,seed:17,layout:'frontier',workload:'local'};
 const direct=createScaleSession(options),children=[],out=[],errors=[];
 const client=createParallelScaleClient({workers:4,now:()=>0,onFrame:f=>out.push(f),onError:e=>errors.push(e),makeClient:({onFrame})=>{
  let session=null;
  const child={pending:null,disposed:false,
   start(o){session=createScaleSession(o);this.pending={completed:0,snapshot:session.snapshot()};return true;},
   advance(n){this.pending=session.advance(n);return true;},
   activate(id){this.pending={completed:0,snapshot:session.activate(id)};return true;},
   release(){const p=this.pending;this.pending=null;if(p)onFrame(p);},
   dispose(){this.disposed=true;}
  };children.push(child);return child;
 }});
 assert.ok(client.start(options));assert.equal(client.advance(1),false);
 for(const c of children.slice(1))c.release();
 assert.equal(out.length,0);children[0].release();
 assert.deepEqual(out.at(-1).snapshot,direct.snapshot());
 assert.ok(client.advance(3));assert.equal(client.activate(5),false);
 for(const c of children.slice().reverse())c.release();
 assert.deepEqual(out.at(-1).snapshot,direct.advance(3).snapshot);
 assert.ok(client.activate(5));children[1].release();
 assert.deepEqual(out.at(-1).snapshot,direct.activate(5));
 assert.ok(client.advance(2));client.dispose();
 for(const c of children)c.release();
 assert.equal(out.length,3);assert.ok(children.every(c=>c.disposed));assert.deepEqual(errors,[]);
});
