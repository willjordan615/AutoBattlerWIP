import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {command} from '../server/extraction-party.js';
import {tick} from '../src/simulation.js?v=engine-360-r16';
import {encounterPool,split} from '../scripts/encounter-split.js';

test('a crossing shot, allied link or approaching fighter prevents a split',()=>{
 const unit=(id,x)=>({id,owner:id,x,y:0});
 const a=unit(2,0),b=unit(3,5000),c=unit(4,1600);
 const s={units:[a,b,c],exploration:{},zones:[],projectiles:[]};
 assert.equal(split(s).length,2);
 s.projectiles.push({source:a,aimedAtId:b.id,x:0,y:0,remaining:100});
 assert.equal(split(s),undefined);
 s.projectiles=[];
 c.owner=b.owner;
 assert.equal(split(s),undefined);
 c.owner=c.id;b.x=3300;
 assert.equal(split(s),undefined);
 b.x=5000;
 assert.equal(split(s).length,2);
 s.zones.push({});
 assert.equal(split(s),undefined);
});

test('parallel combat matches stock tick and leaves authority untouched',async()=>{
 const w=createWorld(128),posts=w.world.sites.filter(p=>p.kind==='start');
 for(let i=0;i<8;i++)command(join(w,String(i),{goal:posts[i%2].id}),{action:'Default',value:'Hostile'});
 const pool=await encounterPool(w);
 let checked=0;
 try{
  for(let i=1;i<=8;i++)advance(w,i/10,.1,(s,dt)=>{
   const before=structuredClone(s.units),rng=s.random.checkpoint();
   const out=pool.run(dt);
   assert.deepEqual(structuredClone(s.units),before);
   assert.deepEqual(s.random.checkpoint(),rng);
   tick(s,dt);
   if(!out)return;
   checked++;
   assert.deepEqual(out.units,s.units);
   assert.deepEqual(out.projectiles,s.projectiles);
   assert.deepEqual(out.damageDealt,s.damageDealt);
   assert.deepEqual(out.alerts,new Map([...w.roster].map(([id,p])=>[id,p.alerts])));
   assert.deepEqual(out.noise,s.visualEvents.filter(e=>e.kind==='attackRelease'||e.kind==='impact'));
   assert.equal(out.nextAttackId,s.nextAttackId);
   assert.equal(out.nextProjectileId,s.nextProjectileId);
  });
  assert.ok(checked>=6);
 }finally{await pool.close();}
});
