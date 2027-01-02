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
