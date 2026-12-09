import test from 'node:test';
import assert from 'node:assert/strict';
import {TERRAIN_TAGS,defineTerrain,terrainLayers,terrainRouteCost} from '../src/engine/terrain.js?v=engine-360-r16';
import {navigationPath,navigationCost,physicalLineClear} from '../src/engine/navigation.js?v=engine-360-r16';
import {ARENAS} from '../src/engine/config.js?v=engine-360-r16';
const point=(x,y)=>({x,y});
const region=(x,y,w,h,tags,properties={})=>({x,y,w,h,tags,properties});
const arena=(...terrain)=>({name:'Terrain diagnostic',obstacles:[],terrain});
function assertLegal(start,route,map,r){
 assert.ok(route?.length,'route exists');
 const movement={obstacles:terrainLayers(map).voluntary};
 for(let i=0;i<route.length;i++)assert.ok(physicalLineClear(i?route[i-1]:start,route[i],movement,r),'segment clears terrain');
}
test('terrain tags compose, independently of movement, sight and projectile collision',()=>{
 assert.equal(Object.keys(TERRAIN_TAGS).length,8);
 const wall=region(100,100,30,30,['solid']);
 const low=region(200,100,30,30,['barrier']);
 const fog=region(300,100,30,30,['obscure','slow']);
 const pit=region(400,100,30,30,['lethal']);
 const shrine=region(500,100,30,30,['beneficial','periodic']);
 const t=terrainLayers(arena(wall,low,fog,pit,shrine));
 assert.deepEqual(t.movement.map(o=>o.x),[100,200]);
 assert.deepEqual(t.voluntary.map(o=>o.x),[100,200,400]);
 assert.deepEqual(t.sight.map(o=>o.x),[100,300]);
 assert.deepEqual(t.projectiles.map(o=>o.x),[100]);
 assert.deepEqual(t.interest.map(o=>o.x),[500]);
 assert.equal(t.regions[2].speedMultiplier,.5);
 assert.equal(t.regions[4].periodic,true);
 assert.equal(defineTerrain({...fog,properties:{blocksSight:false}}).blocksSight,false);
 assert.throws(()=>defineTerrain({...fog,tags:['unknown']}));
 assert.throws(()=>defineTerrain({...fog,properties:{speedMultiplier:0}}));
 assert.throws(()=>defineTerrain({...shrine,cycle:{period:2,active:3}}));
});
test('segment cost accounts for partial and overlapping terrain exposure',()=>{
 const slow=defineTerrain(region(100,0,100,100,['slow']));
 const harm=defineTerrain(region(150,0,100,100,['damage']));
 const a=point(50,50),b=point(300,50);
 // 50 normal + 50 slow + 50 slow & harm + 50 harm + 50 normal.
 assert.equal(terrainRouteCost(a,b,[slow,harm],{damageWeight:2}),650);
 assert.equal(terrainRouteCost(a,b,[slow,harm],{damageWeight:0}),350);
});
test('global planner finds a multi-turn route through alternating labyrinth walls',()=>{
 const map=arena(region(180,20,20,320,['solid']),region(340,180,20,320,['solid']),region(500,20,20,320,['solid']));
 const start=point(80,260),end=point(640,260),r=14;
 const route=navigationPath(start,end,map,r);
 assertLegal(start,route,map,r);
 assert.ok(route.length>=4);
 assert.deepEqual(route.at(-1),end);
 assert.deepEqual(navigationPath(start,end,map,r),route);
});
test('radius determines whether a narrow passage is traversable',()=>{
 const map=arena(region(280,20,160,220,['solid']),region(280,270,160,230,['solid']));
 const start=point(100,255),end=point(620,255);
 assert.deepEqual(navigationPath(start,end,map,14),[end]);
 assert.equal(navigationPath(start,end,map,18),null);
});
test('damaging terrain allows a deliberate crossing or a cheaper safe detour',()=>{
 const map=arena(region(300,190,120,140,['damage']));
 const start=point(100,260),end=point(620,260);
 const direct=navigationPath(start,end,map,14,{damageWeight:0});
 assert.deepEqual(direct,[end]);
 const cautious=navigationPath(start,end,map,14,{damageWeight:2});
 assertLegal(start,cautious,map,14);
 assert.ok(cautious.length>1);
 assert.ok(navigationCost(start,cautious,map)<navigationCost(start,[end],map));
});
test('slow ground can be worth avoiding, fog alone does not block travel',()=>{
 const start=point(100,260),end=point(620,260);
 const slow=arena(region(250,180,220,160,['slow']));
 assert.ok(navigationPath(start,end,slow,14).length>1);
 const fog=arena(region(250,180,220,160,['obscure']));
 assert.deepEqual(navigationPath(start,end,fog,14),[end]);
});
test('lethal ground is never crossed voluntarily; barriers do not obstruct sight',()=>{
 const map=arena(region(300,190,120,140,['lethal']),region(200,80,40,40,['barrier']));
 const start=point(100,260),end=point(620,260),r=14;
 const route=navigationPath(start,end,map,r);
 assertLegal(start,route,map,r);
 assert.ok(route.length>1);
 assert.equal(navigationPath(start,point(350,260),map,r),null);
 assert.equal(terrainLayers(map).sight.length,0);
 assert.equal(terrainLayers(map).movement.length,1);
});
test('cache is invalidated if a diagnostic arena geometry is changed',()=>{
 const map=arena(region(300,190,120,140,['solid']));
 const start=point(100,260),end=point(620,260);
 assert.ok(navigationPath(start,end,map,14).length>1);
 map.terrain[0].y=20;
 assert.deepEqual(navigationPath(start,end,map,14),[end]);
});
test('legacy arenas still route around obstacles without terrain metadata',()=>{
 const start=point(255,215),end=point(360,215);
 const route=navigationPath(start,end,ARENAS[1],18);
 assert.ok(route?.length>1);
 assertLegal(start,route,ARENAS[1],18);
 assert.deepEqual(navigationPath(start,end,ARENAS[0],18),[end]);
});
