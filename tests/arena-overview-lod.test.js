import test from 'node:test';
import assert from 'node:assert/strict';
import {overviewTokenMode,drawOverviewTokens} from '../src/browser/arena-lod.js';
test('token LOD depends on CSS projection, not backing-store resolution or actor count',()=>{
 const c={clientWidth:390,width:720,height:632};
 assert.equal(overviewTokenMode({world:true,zoom:1/13},c),true);
 assert.equal(overviewTokenMode({world:true,zoom:1/13},{...c,width:1440},2),true);
 assert.equal(overviewTokenMode({world:true,zoom:1},c),false);
 assert.equal(overviewTokenMode({zoom:1/13},c),false);
 assert.equal(overviewTokenMode({world:true,zoom:1/13},c,1,'full'),false);
 assert.equal(overviewTokenMode({world:true,zoom:1/2},c),false);
 assert.equal(overviewTokenMode({world:true,zoom:1/13},{...c,clientWidth:1600}),false);
});
test('overview token draws every visible living actor without mutating simulation or invoking a pose renderer',()=>{
 const ops=[],ctx={canvas:{clientWidth:390,width:720,height:632},save(){},restore(){},beginPath(){},moveTo(){},arc(...a){ops.push(a)},fill(){},stroke(){}};
 const units=[{id:1,x:200,y:200,hp:10,owner:0,attack:{}},{id:2,x:500,y:500,hp:10,owner:1,actorOpacity:.45},{id:3,x:600,y:600,hp:0,owner:1},{id:4,x:9000,y:9000,hp:10,owner:1}];
 const b={units,projectiles:[],time:1},before=JSON.stringify(b);
 assert.equal(drawOverviewTokens(ctx,b,{camera:{world:true,zoom:1/13,left:0,top:0},colors:['#fff','#faa'],localSeat:0}),2);
 assert.ok(ops.some(a=>a[0]===200&&a[1]===200));assert.ok(ops.some(a=>a[0]===500&&a[1]===500));
 assert.ok(!ops.some(a=>a[0]===600&&a[1]===600));
 assert.equal(JSON.stringify(b),before);
});
