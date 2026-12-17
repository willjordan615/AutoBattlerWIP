import test from 'node:test';
import assert from 'node:assert/strict';
import {overviewTokenMode,drawOverviewTokens,selectOverviewTier,advanceZoomProgress,interpolatedWorldCamera} from '../src/browser/arena-lod.js';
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

test('progressive LOD hysteresis prevents threshold oscillation in both directions',()=>{
 let tier=selectOverviewTier(5);
 assert.equal(tier,'tokens');
 for(const height of [11,12,13,12,13.4,12])assert.equal(tier=selectOverviewTier(height,tier),'tokens');
 assert.equal(tier=selectOverviewTier(14,tier),'silhouette');
 for(const height of [12,11,12,13])assert.equal(tier=selectOverviewTier(height,tier),'silhouette');
 assert.equal(tier=selectOverviewTier(27,tier),'cached');
 for(const height of [24,22,25,23])assert.equal(tier=selectOverviewTier(height,tier),'cached');
 assert.equal(tier=selectOverviewTier(53,tier),'full');
 assert.equal(selectOverviewTier(45,tier),'full');
 assert.equal(tier=selectOverviewTier(43,tier),'cached');
 assert.equal(tier=selectOverviewTier(21,tier),'silhouette');
 assert.equal(selectOverviewTier(10,tier),'tokens');
});
test('logarithmic camera travels monotonically and reaches exact world and follow endpoints',()=>{
 let p=0,last=0;const args={width:11520,height:8320,headroom:112,partyX:80,partyY:100};
 const start=interpolatedWorldCamera({...args,progress:p});
 assert.equal(start.zoom,1/16);
 for(let i=0;i<60;i++){p=advanceZoomProgress(p,1,33);const c=interpolatedWorldCamera({...args,progress:p});assert.ok(c.zoom>=last);assert.ok(Number.isFinite(c.left)&&Number.isFinite(c.top));last=c.zoom;}
 assert.equal(p,1);assert.equal(last,1);
 for(let i=0;i<60;i++)p=advanceZoomProgress(p,0,33);
 assert.equal(p,0);assert.deepEqual(interpolatedWorldCamera({...args,progress:p}),start);
});
test('reduced recognizable tiers render each living visible actor once and keep input immutable',()=>{
 const units=[{id:1,x:150,y:120,hp:1,owner:0},{id:2,x:140,y:90,hp:2,owner:1},{id:3,x:120,y:100,hp:0,owner:1}];
 const b={units,time:1},before=JSON.stringify(b),seen=[];
 const ctx={canvas:{clientWidth:390,width:720,height:632},save(){},restore(){},beginPath(){},moveTo(){},arc(){},fill(){},stroke(){}};
 for(const tier of ['silhouette','cached']){
  seen.length=0;
  assert.equal(drawOverviewTokens(ctx,b,{camera:{zoom:.5,world:true},colors:['#fff','#faa'],localSeat:0,tier,standees:{lodPiece:(ctx,u,color,kind)=>{seen.push([u.id,kind]);return true;}}}),2);
  assert.deepEqual(seen,[[2,tier],[1,tier]]);
 }
 assert.equal(JSON.stringify(b),before);
});
