import {clientFrame} from '../server/extraction-route.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {snapshot,snapshotBatch} from '../server/extraction-stream.js';
import {loaded} from './extraction-fixtures.js';

function parties(){
 const run=createWorld(129);
 const starts=run.world.sites.filter(s=>s.kind==='start');
 const players=[0,0,0,1].map((post,i)=>join(run,String(i),{goal:starts[post].id,hostility:'Hostile'}));
 return {run,players};
}

test('batch preserves private activities, projectile ownership, inventory and hidden contacts',()=>{
 const {run,players}=parties(),[a,b,c,far]=players;
 loaded(a,162);
 const source=a.team[0];
 for(const p of [b,c])Object.assign(p.team[0],{x:source.x,y:source.y});
 a.message='private "message"\n☃';
 run.state.projectiles.push({source,owner:b.owner,x:source.x,y:source.y});
 const events=[{sourceId:source.id,x:source.x,y:source.y,label:'"}],"units":[{'}];
 const dead=[c.team[1]];
 for(const order of [players,players.slice().reverse()]){
  const encode=snapshotBatch(run,events,dead);
  for(const p of [undefined,...order,undefined])for(const full of [false,true]){
   assert.equal(encode(p,full),JSON.stringify(snapshot(run,p,events,dead,full)));
  }
  const mine=JSON.parse(encode(a)),theirs=JSON.parse(encode(b)),remote=JSON.parse(encode(far));
  const contact=v=>v.units.find(u=>u.id===source.id);
  assert.ok(contact(mine).activity);
  assert.equal(contact(theirs).activity,undefined);
  assert.equal(contact(theirs).wealth,3);
  assert.equal(theirs.bag.items.length,0);
  assert.equal(contact(remote),undefined);
  assert.equal(remote.visualEvents.length,0);
  assert.equal(remote.projectiles.length,0);
  assert.equal(mine.projectiles[0].source.owner,0);
  assert.equal(theirs.projectiles[0].owner,0);
  assert.equal(theirs.projectiles[0].source.owner,2);
 }
});

test('each broadcast refreshes changing actors, effects, casualties and finished squads',()=>{
 const {run,players}=parties();
 for(let i=1;i<=12;i++){
  const dead=advance(run,i/10,.1),events=run.state.visualEvents;
  const encode=snapshotBatch(run,events,dead);
  for(const p of players)assert.equal(encode(p,i%2===0),JSON.stringify(snapshot(run,p,events,dead,i%2===0)));
 }
 players[0].done=true;
 assert.equal(snapshotBatch(run)(players[0]),JSON.stringify(snapshot(run,players[0])));
});

test('playing frames append the current private balance with identical JSON',()=>{
 const {run,players}=parties(),batch=snapshotBatch(run);
 let total=0;
 const bank={read:key=>({total:total+Number(key),result:'previous'})};
 for(const [i,p] of players.entries()){
  p.message='quoted "}\n雪';
  const key=String(i);
  for(const full of [true,false]){
   for(const text of [batch(p,full),JSON.stringify(snapshot(run,p,[],[],full))]){
    const stream={admission:{epoch:128}};
    const expected=JSON.parse(text);
    expected.bankTotal=bank.read(key).total;
    assert.equal(clientFrame(text,true,undefined,key,stream,bank),JSON.stringify(expected));
    assert.equal(stream.admission,null);
    total+=100;
   }
  }
 }
});

test('lobby admission, error and settlement preserve their distinct account rules',()=>{
 const stream={},bank={read:()=>({total:47,result:{secured:42}})};
 const entries={list:(key,epoch)=>[key,epoch]};
 const deliver=(frame,posts)=>JSON.parse(clientFrame(JSON.stringify(frame),false,posts,'a',stream,bank,entries));
 assert.deepEqual(deliver({epoch:129},[3]),{epoch:129,squads:['a',129],bankTotal:47,result:{secured:42}});
 assert.deepEqual(stream.admission,{epoch:129,posts:[3]});
 assert.deepEqual(deliver({error:'retry'}),{error:'retry'});
 assert.deepEqual(stream.admission,{epoch:129,posts:[3]});
 const done={active:true,done:true,result:{secured:1}};
 assert.deepEqual(deliver(done),{...done,bankTotal:47,result:{secured:42}});
 assert.equal(stream.admission,null);
 bank.read=()=>({total:0});
 assert.deepEqual(deliver(done),{...done,bankTotal:0});
});
