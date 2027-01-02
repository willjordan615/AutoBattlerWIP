import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {command} from '../server/extraction-party.js';
import {encounters} from '../server/extraction-encounters.js';
import {captureWorld,restoreWorld} from '../server/extraction-checkpoint.js';
import {extractionRate} from '../server/extraction-rate.js';
import {equivalent} from './movement-checkpoint.js';

const save=w=>captureWorld(w,extractionRate(),'test');
function pair(){
 const w=createWorld(128),posts=w.world.sites.filter(s=>s.kind==='start');
 for(let i=0;i<8;i++)command(join(w,String(i),{goal:posts[i%2].id}),{action:'Default',value:'Hostile'});
 const bytes=save(w);
 return [restoreWorld(bytes).run,restoreWorld(bytes).run];
}
function step(a,b,p,i,dt=.1){
 advance(a,i/10,dt);advance(b,i/10,dt,p.combat);
 assert.ok(equivalent(save(a),save(b)),'checkpoint '+i);
}

test('committed actions preserve restored checkpoints, aliases and encounter convergence',async()=>{
 const [a,b]=pair(),p=encounters(b);
 try{
  step(a,b,p,1);
  for(let j=0;j<500&&!p.ready;j++)await delay(10);
  assert.ok(p.ready);
  for(let i=2;i<=15;i++)step(a,b,p,i,[.1,1/15,1/30][i%3]);
  const used=p.commits;
  assert.ok(used>0);
  for(const w of [a,b]){
   const first=w.state.units[0];
   for(const u of w.state.units){u.x=first.x;u.y=first.y;}
  }
  step(a,b,p,16);
  assert.equal(p.commits,used);
 }finally{p.close();}
});

test('stalled or unavailable worker falls back without replaying setup',()=>{
 for(const stalled of [false,true]){
  const [a,b]=pair(),fake=new EventEmitter();
  let requests=0;
  fake.postMessage=()=>requests++;fake.terminate=async()=>{};
  const p=encounters(b,()=>{if(!stalled)throw Error('offline');return fake;});
  try{
   step(a,b,p,1);
   fake.emit('message','ready');
   step(a,b,p,2);step(a,b,p,3);
   assert.equal(p.commits,0);
   assert.equal(requests,Number(stalled));
  }finally{p.close();}
 }
});

test('mixed caster and mobility builds stay on the ordinary path',()=>{
 const [a,b]=pair();
 for(const w of [a,b]){
  w.state.units[0].chassis.passives.push('necromancy');
  w.state.units[4].chassis.passives.push('dash');
  w.state.units[2].chassis.mods.projectiles=1;
 }
 let started=false;
 const p=encounters(b,()=>{started=true;throw Error('unexpected launch');});
 try{
  for(let i=1;i<=6;i++)step(a,b,p,i);
  assert.equal(started,false);
 }finally{p.close();}
});

test('mixed volleys, mobility, passives and impact effects commit in global order',async()=>{
 const [a,b]=pair();
 for(const w of [a,b])for(const {chassis:c} of w.state.units){
  if(c.type==='ranged')Object.assign(c.mods,{projectiles:2,piercing:1,velocity:1,dodge:1,ricochet:1});
  if(c.type==='rogue')Object.assign(c.mods,{dash:1,backstep:1,siphon:1,precision:1,disengage:1});
  if(c.type==='bruiser')Object.assign(c.mods,{area:1,knockback:1,rally:1,chain:1,burning:1});
  c.passives.push(...(c.type==='bruiser'?['inspiration','aegis','bulwark']:['regen','focus','haste','retaliation']));
 }
 const p=encounters(b);
 try{
  step(a,b,p,1);
  for(let j=0;j<500&&!p.ready;j++)await delay(10);
  let released=false;
  for(let i=2;i<=32;i++){
   const before=p.commits,projectile=b.state.nextProjectileId;
   step(a,b,p,i);
   if(p.commits>before&&b.state.nextProjectileId>projectile)released=true;
  }
  assert.ok(released,'must actually commit a projectile release');
 }finally{p.close();}
});

test('global standings, spells and unknown modifiers each prevent speculation',()=>{
 for(const change of [c=>c.weights.roundElimination=1,c=>c.mods.hook=1,c=>c.mods.unknown=1]){
  const [a,b]=pair();
  for(const w of [a,b])change(w.state.units[0].chassis);
  let launched=false;
  const p=encounters(b,()=>{launched=true;throw Error('unexpected launch');});
  try{step(a,b,p,1);assert.equal(launched,false);}finally{p.close();}
 }
});

test('three late replies back off, drain stale results and retry',()=>{
 const [a,b]=pair(),fake=new EventEmitter();
 let data,requests=0;
 fake.terminate=async()=>{};
 fake.postMessage=()=>requests++;
 const p=encounters(b,d=>{data=d;return fake;});
 try{
  step(a,b,p,1);
  fake.emit('message','ready');
  for(let i=2;i<=4;i++){
   step(a,b,p,i);
   data.port.postMessage({id:requests,result:null});
   Atomics.store(data.signal,0,requests);
  }
  assert.equal(p.timeouts,3);
  for(let i=5;i<=8;i++)step(a,b,p,i);
  assert.equal(requests,3);
  step(a,b,p,9);
  assert.equal(requests,4);
  assert.equal(p.commits,0);
 }finally{p.close();data?.port.close();}
});

test('stacked attack conditions and status effects preserve saved state',async()=>{
 const [a,b]=pair();
 for(const w of [a,b])for(const {chassis:c} of w.state.units){
  Object.assign(c.mods,c.type==='ranged'
   ?{projectiles:1,expose:2,disruption:1,restless:1,patience:1}
   :{taunt:1,sunder:2,momentum:1,resonance:1,fortify:1,steadfast:1,resolve:1});
 }
 const p=encounters(b);
 try{
  step(a,b,p,1);
  for(let j=0;j<500&&!p.ready;j++)await delay(10);
  for(let i=2;i<=25;i++)step(a,b,p,i);
  assert.ok(p.commits>0);
 }finally{p.close();}
});

test('drafted utilities and defensive reactions preserve both encounter graphs',async()=>{
 const [a,b]=pair();
 for(const w of [a,b])for(const {chassis:c} of w.state.units){
  const keys=c.type==='ranged'?['coordinated','dodge']:c.type==='rogue'?['dash','backstep']:['anchor','repulsion'];
  c.passives=[...keys];
  if(c.type!=='bruiser')for(const key of keys)c.mods[key]=1;
 }
 const p=encounters(b);
 try{
  step(a,b,p,1);
  for(let j=0;j<500&&!p.ready;j++)await delay(10);
  const activated=new Set();
  for(let i=2;i<=35;i++){
   const before=p.commits;
   step(a,b,p,i);
   if(p.commits>before)for(const u of b.state.units)
    for(const k of ['anchor','repulsion'])if(u.reactionCd?.[k]>b.state.time)activated.add(k);
  }
  assert.ok(p.commits>0);
  assert.deepEqual(activated,new Set(['anchor','repulsion']));
 }finally{p.close();}
});
