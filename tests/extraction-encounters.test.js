import test from 'node:test';
import assert from 'node:assert/strict';
import {split} from '../server/encounter-partition.js';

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

