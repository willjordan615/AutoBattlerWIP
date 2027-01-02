import test from 'node:test';
import assert from 'node:assert/strict';
import {createPerceptionIndex,createActionPerceptionIndex,perceivedOpponents} from '../src/engine/exploration.js?v=engine-360-r16';
import {recoverClearance} from '../src/engine/navigation.js?v=navmesh1';
import {radiusOf} from '../src/engine/config.js?v=engine-360-r16';

test('many squads preserve one-hop sightings, roster order and live movement',()=>{
 const units=Array.from({length:60},(_,i)=>({owner:Math.floor(i/3),x:1000+i*25,y:200,hp:10,id:i}));
 const [eye,ally,other,reported,direct]=units;
 eye.x=100;ally.x=235;other.x=360;reported.x=410;direct.x=200;
 units[6].x=520;
 const state={units,arena:{obstacles:[]},time:1,exploration:{awarenessDistance:200}};
 const phase=createPerceptionIndex(state,{phaseLocal:true});
 const live=createActionPerceptionIndex(state,phase);
 const check=actor=>{
  const index=live.refresh(actor);
  assert.deepEqual(perceivedOpponents(state,eye,index),perceivedOpponents(state,eye));
  return perceivedOpponents(state,eye,index).map(u=>u.id);
 };
 try{
  assert.deepEqual(check(ally),[3,4]);
  ally.x=500;
  assert.deepEqual(check(other),[4]);
  other.x=250;
  assert.deepEqual(check(eye),[3,4]);
  units.push({owner:0,x:245,y:200,hp:10,id:60,awarenessDistance:300});
  assert.deepEqual(check(eye),[3,4,6]);
  units[60].hp=0;
  reported.stasisUntil=2;
  assert.deepEqual(check(eye),[4]);
 }finally{live.close();}
});

test('clearance recovery skips ordinary walls but still walks away from pits',()=>{
 const u={type:'bruiser',x:150,y:200};
 const patch={x:u.x+radiusOf(u)+1,y:150,w:80,h:100,tags:['solid']};
 const arena={width:500,height:500,obstacles:[],terrain:[patch]};
 assert.equal(recoverClearance({arena},u,5),null);
 patch.tags=['lethal'];
 assert.ok(recoverClearance({arena},u,5)?.x<0);
 patch.tags=['obscure'];
 assert.equal(recoverClearance({arena},u,5),null);
});
