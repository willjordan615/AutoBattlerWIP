import test from 'node:test';
import assert from 'node:assert/strict';
import {generateWorld,open,row,col,W,H} from '../src/expedition/world.js';
test('seed replay and world variation',()=>{
 assert.deepEqual(generateWorld(82),generateWorld(82));
 assert.notDeepEqual(generateWorld(82).sites,generateWorld(83).sites);
});
import {field,steer} from '../src/expedition/rally.js';
test('one shared central gate varies by world and is reachable from all open land',()=>{
 const gates=new Set();
 for(let seed=0;seed<500;seed++){
  const w=generateWorld(seed),exits=w.sites.filter(s=>s.kind==='exit');
  assert.equal(exits.length,1);
  const goal=exits[0].id;gates.add(goal);
  assert(col(goal)>=W/3&&col(goal)<2*W/3&&row(goal)>=H/3&&row(goal)<2*H/3);
  assert(!w.water.has(goal));
  const costs=field(w,goal);
  for(let i=0;i<W*H;i++)assert.equal(Number.isFinite(costs[i]),open(w,i));
  for(const s of w.sites){
   let i=s.id;
   while(i!==goal){
    const j=steer(w,costs,i,goal);
    assert(costs[j]<costs[i]&&open(w,j));i=j;
   }
  }
 }
 assert(gates.size>30);
});
test('change goal from open country with no road dependencies',()=>{
 const w=generateWorld(617),start=w.sites[0].id,gate=w.sites.at(-1).id;
 const i=steer(w,field(w,gate),start,gate);
 assert.equal(steer(w,field(w,start),i,start),start);
});
import {landscape,deploy,scale} from '../src/expedition/travel.js';
import {physicalLineClear,navigationPath} from '../src/engine/navigation.js';
test('engine paths to extraction clear walls at individual fighter radii',()=>{
 for(const seed of [617,42,103]){
  const w=generateWorld(seed),arena=landscape(w),goal=deploy(w.sites.at(-1).id);
  for(const radius of [14,18]){
   let from=deploy(w.sites[0].id);
   const path=navigationPath(from,goal,arena,radius);
   assert(path?.length);
   for(const next of path){
    assert(physicalLineClear(from,next,arena,radius));
    from=next;
   }
   assert(Math.hypot(from.x-goal.x,from.y-goal.y)<1);
  }
 }
});
import {clearLine,projectileLine} from '../src/engine/geometry.js';
import {concealed,spotted} from '../src/expedition/cover.js';
test('wheat blocks sight only, with close contacts limited to the same patch',()=>{
 for(let seed=0;seed<40;seed++){
  const w=generateWorld(seed),arena=landscape(w);
  assert.equal(w.fields.length,10);
  const f=w.fields[0],s=deploy(f.id),enemy={...s,x:s.x+120,hp:1},party=[{...s,hp:1}];
  const a={x:(f.x+3)*scale,y:s.y},b={x:(f.x+55)*scale,y:s.y};
  assert(!clearLine(a,b,arena));
  assert(projectileLine(a,b,arena));
  assert(physicalLineClear(a,b,arena,15));
  assert.equal(concealed(arena,party),1);
  assert(spotted(arena,party,enemy));
  assert(!spotted(arena,party,{...enemy,x:a.x}));
  assert(!spotted(arena,[{...deploy(w.sites[0].id),hp:1}],enemy));
 }
});
test('building doors admit a scout while walls block sight and movement',()=>{
 for(let seed=0;seed<100;seed++){
  const w=generateWorld(seed),arena=landscape(w);
  assert.equal(w.rooms.length,4+w.cottages.length);assert(w.cottages.length>0);
  for(const room of w.rooms){
   const inside=deploy(room.plan.lot);
   for(const offset of [W,-1,-W,1]){
    const outside=deploy(room.plan.lot+offset);
    const door=room.plan.doors.some(d=>d.id===outside.id);
    assert.equal(physicalLineClear(inside,outside,arena,21),door);
    assert.equal(clearLine(inside,outside,arena),door);
    assert.equal(!!projectileLine(inside,outside,arena),door);
   }
  }
 }
});
test('wheat reveals the occupied patch but hides even nearby actors in another patch',()=>{
 const w=generateWorld(617),arena=landscape(w);
 for(const f of w.fields){
  assert.equal(f.patches.length,6);
  const [a,b]=f.patches;
  const point=(x,y)=>({x:x*scale,y:y*scale,hp:1});
  const eye=point(a.x+a.w-.1,a.y+7),other=point(b.x+.1,b.y+7);
  assert(Math.hypot(eye.x-other.x,eye.y-other.y)<160);
  assert(!spotted(arena,[eye],other));
  assert(!clearLine(other,eye,arena));
  assert(spotted(arena,[eye],point(a.x+.1,a.y+7)));
  assert(physicalLineClear(eye,other,arena,15));
 }
});
