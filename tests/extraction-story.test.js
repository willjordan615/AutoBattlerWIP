import {archetypeAt} from '../src/expedition/archetypes.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWorld,join,leave} from '../server/extraction-world.js';
import {snapshot} from '../server/extraction-stream.js';
import {createClues,clueFrame,updateClues,soundFrame,clueLife} from '../server/extraction-clues.js';
import {generateWorld,open,W} from '../src/expedition/world.js';
import {deploy} from '../src/expedition/travel.js';
import {physicalLineClear,navigationPath} from '../src/engine/navigation.js';
import {sweep,cancelSweep} from '../src/expedition/sweep.js';
import {restock} from '../src/expedition/loot.js';
import {command} from '../server/extraction-party.js';
import {createStaticDelivery} from '../server/static-delivery.js';
import {applySnapshot} from '../src/expedition/shared.js';
import {pack} from '../src/expedition/loot.js';
import {scenerySources} from '../src/expedition/scenery-loot.js';
import {advertised,knownSites} from '../src/expedition/story-sites.js';
import {drawStoryProp,drawClues} from '../src/expedition/story-visual.js';
import {markSearches} from '../src/expedition/map.js';
import {storyArtwork} from '../src/expedition/story-art.js';
import {rotation} from '../src/expedition/archetypes.js';

test('seeded discoveries and quiet scenes reuse existing geometry and never rotate hotspot prizes',()=>{
 for(let seed=0;seed<30;seed++){
  const r=createWorld(seed),w=r.world;
  assert.deepEqual(w.stashes,generateWorld(r.seed,archetypeAt(r.epoch)).stashes);
  assert.equal(w.stashes.length,8);
  assert.equal(w.props.filter(p=>p.story).length,20);
  assert.equal(w.props.filter(p=>p.story==='barricade').length,4);
  assert.equal(w.props.filter(p=>p.story==='vigil').length,4);
  assert.equal(w.props.filter(p=>p.story==='grave').length,5);
  assert.equal(w.stashes.filter(s=>!advertised(s)).length,2);
  assert.deepEqual(new Set(w.stashes.map(s=>s.kind)),new Set(['camp','cart','expedition','grave','hidden']));
  assert.equal(r.stock.caches.size,17+w.rooms.filter(r=>r.secondary).length+w.fixtures.length+scenerySources(w).sites.length);
  assert.ok(w.props.filter(p=>p.story).every(p=>w.blocked.has(p.id)));
  assert.equal(r.stock.cycle.length,9);
  for(const s of w.stashes){
   assert.ok(open(w,s.id));assert.ok(w.blocked.has(s.id-W));
   assert.ok(!w.rooms.some(a=>a.id===s.id));
   const c=r.stock.caches.get(s.id);
   assert.ok(c.items.every(i=>i.kind==='relic'&&i.value<=8));
   assert.ok(physicalLineClear(deploy(s.id),{x:c.center.x,y:c.center.y-40},r.arena,21,true));
   assert.ok(navigationPath(deploy(w.sites[seed%5].id),c.center,r.arena,21));
  }
 }
});
test('outdoor search is shared, visible only nearby, interruptible, and refills without a Crown prize',()=>{
 const r=createWorld(91),goal=r.world.sites[0].id;
 const a=join(r,'a',{goal,types:['bruiser']}),b=join(r,'b',{goal,types:['rogue']});
 const site=r.world.stashes[0],cache=r.stock.caches.get(site.id),u=a.team[0],v=b.team[0];
 assert.equal(snapshot(r,a).stashes.some(s=>s.id===site.id),false);
 assert.ok(!snapshot(r,a).bag.caches.some(c=>c[0]===site.id));
 Object.assign(u,cache.center);Object.assign(v,cache.center);
 command(a,{action:'Loot',goal:site.id});command(b,{action:'Loot',goal:site.id});
 assert.equal(a.room,site);assert.equal(b.room,site);
 sweep(a.bag,a,site);sweep(b.bag,b,site);
 const items=cache.items.length;
 assert.equal(snapshot(r,b).stashes.find(s=>s.id===site.id).start,0);
 r.state.time=3;
 assert.equal(sweep(a.bag,a,site).length,items);assert.equal(sweep(b.bag,b,site).length,0);
 const frame=snapshot(r,b);assert.ok(frame.stashes.find(s=>s.id===site.id).empty);
 assert.equal(frame.units.find(x=>x.id===u.id).wealth,1);
 assert.equal(snapshot(r,b).bag.value,0);
 const local=pack(r.world);applySnapshot({state:{}},local,frame);
 leave(r,'a');cancelSweep(b.bag);
 restock(r.stock,r.world,600,new Set([site.id]));assert.equal(cache.items.length,0);
 restock(r.stock,r.world,601);assert.equal(cache.items.length,0);
 restock(r.stock,r.world,1200);assert.ok(cache.items.length>0);assert.ok(cache.items.every(i=>i.value<=8));
});
function scene(){
 return {clues:createClues(),arena:{bounds:{right:5000,bottom:5000},obstacles:[],terrain:[]},
  stock:{lootFeed:{serial:0,events:[]}},noise:new Map(),state:{time:0,units:[]}};
}
test('tracks are delayed historical samples; concealed or distant marks are not sent; all clues decay',()=>{
 const r=scene(),eye={x:100,y:200,hp:100},u={partyId:'mine',id:90,x:200,y:200,hp:100};
 r.state.units=[u];updateClues(r);
 r.state.time=1;u.x=400;updateClues(r);
 assert.deepEqual(clueFrame(r,[eye]),[]);
 r.state.time=3;
 const marks=clueFrame(r,[eye]);assert.equal(marks.length,1);assert.equal(marks[0].x,200);
 assert.deepEqual(Object.keys(marks[0]).sort(),['angle','kind','life','x','y']);
 assert.equal(marks[0].angle,Math.PI/2);
 assert.deepEqual(clueFrame(r,[{...eye,partyId:'mine'}]),[]);
 assert.notEqual(marks[0].x,u.x);assert.deepEqual(clueFrame(r,[{...eye,x:1800}]),[]);
 r.arena.obstacles=[{x:140,y:0,w:20,h:500}];assert.deepEqual(clueFrame(r,[eye]),[]);
 r.arena.obstacles=[];r.state.time=1+clueLife.track;assert.deepEqual(clueFrame(r,[eye]),[]);
 updateClues(r);assert.ok(!r.clues.marks.some(m=>m.kind==='track'&&m.time===1));
});
test('defeats leave no ambiguous corpse marks; plants and confirmed loot debris are bounded, reset with rotation and do not expose actor IDs',()=>{
 const r=scene(),eye={x:200,y:200,hp:100},u={id:1,x:200,y:200,hp:10};
 r.arena.terrain=[{x:180,y:180,w:100,h:100,tags:['obscure']}];r.state.units=[u];updateClues(r);
 u.x=400;r.state.time=1;
 r.stock.lootFeed={serial:1,events:[{id:1,x:400,y:200,time:1}]};
 updateClues(r,[{id:99,x:400,y:200,hp:0}]);
 assert.deepEqual(new Set(r.clues.marks.map(m=>m.kind)),new Set(['plant','debris']));
 r.arena.terrain=[];
 r.state.time=2;
 r.stock.lootFeed={serial:501,events:Array.from({length:500},(_,n)=>({id:n+2,x:400,y:200,time:2}))};
 updateClues(r);
 assert.equal(r.clues.marks.length,384);
 r.state.time=4;assert.equal(clueFrame(r,[eye]).length,24);
 r.state.time=100;updateClues(r);assert.equal(r.clues.marks.length,0);
 assert.equal(createWorld(92).clues.marks.length,0);
});
test('old corpse clues are ignored by the renderer even if received from a previous build',()=>{
 const g=new Proxy({},{get(){assert.fail('corpse clue should not draw');}});
 drawClues(g,[{kind:'corpse',x:400,y:200,life:1}],()=>true,40);
});
test('sound sends only delayed, local sectors without coordinates or identity',()=>{
 const r=scene(),eye={x:200,y:200,hp:100};
 r.noise.set(0,{x:600,y:200,time:0,kind:'combat'});r.noise.set(1,{x:2400,y:200,time:0,kind:'loot'});
 assert.deepEqual(soundFrame(r,[eye]),[]);
 r.state.time=1;assert.deepEqual(soundFrame(r,[eye]),[{sector:0,kind:'combat'}]);
 r.state.time=5;assert.deepEqual(soundFrame(r,[eye]),[]);
});
test('four compact story atlases are exact delivered alpha WebPs',async()=>{
 let bytes=0;
 for(const name of ['story','story-remnants','story-rural','story-frontier']){
  const path='/assets/art/arena-skins/expedition/'+name+'.webp',expected=readFileSync(new URL('..'+path,import.meta.url));
  let status,body,headers;
  await createStaticDelivery()({method:'GET',url:path,headers:{}},{writeHead(s,h){status=s;headers=h;},end(b){body=b;}},path);
  assert.equal(status,200);assert.equal(headers['Content-Type'],'image/webp');assert.deepEqual(body,expected);
  assert.equal(body.toString('ascii',8,12),'WEBP');assert.equal(body.toString('ascii',12,16),'VP8X');
  assert.ok(body[20]&16,'alpha flag');
  assert.equal(body.readUIntLE(24,3)+1,512);assert.equal(body.readUIntLE(27,3)+1,256);
  bytes+=body.length;
 }
 assert.ok(bytes<256*1024);
});
test('all 32 discovery designs occur across seeded maps without exposing hidden stores or changing lots',()=>{
 const all=new Set();
 for(const archetype of rotation)for(let seed=0;seed<12;seed++){
  const w=generateWorld(seed,archetype),{props,hidden,trails}=storyArtwork(w);
  assert.deepEqual(storyArtwork(generateWorld(seed,archetype)),{props,hidden,trails});
  assert.equal(hidden.size,2);
  assert.ok(props.size<=54+w.fixtures.length);
  assert.ok(trails.length>=70&&trails.length<=96);
  assert.ok(trails.every(t=>open(w,t.id)));
  assert.ok(props.size>=18);
  for(const [id,{kind,art}] of props){
   if(art!=null)all.add(art);
   assert.ok(w.blocked.has(id));
   assert.ok(!w.props.find(p=>p.id===id).settlement);
   if(kind==='quiet')assert.ok(!w.stashes.some(s=>s.lot===id));
  }
  for(const [id,art] of hidden){
   all.add(art);assert.ok(w.stashes.some(s=>s.id===id&&s.kind==='hidden'));
   assert.ok(!props.has(id-W));
  }
 }
 assert.equal(all.size,32);
});
test('loaded atlases sample all calibrated regions once with a consistent footprint',async()=>{
 const old=globalThis.Image,draws=[];
 globalThis.Image=class {
  complete=true;naturalWidth=512;naturalHeight=256;
  set src(value){this.url=value;this.onload();}
 };
 try{
  const {prepareStoryArt,drawStoryProp}=await import('../src/expedition/story-visual.js?loaded-atlas-test');
  await prepareStoryArt();
  for(let i=0;i<32;i++)assert.equal(drawStoryProp({drawImage:(...v)=>draws.push(v)},'quiet',0,0,20,i),true);
  assert.equal(draws.length,32);
  for(const [im,x,y,w,h,dx,dy,dw,dh] of draws){
   assert.ok(im.url.includes('/story'));
   assert.ok(x>=0&&y>=0&&x+w<=512&&y+h<=256);
   assert.ok(w>0&&h>0&&Math.abs(dw/dh-w/h)<1e-9);
   assert.ok(Math.abs(Math.max(dw,dh)-22)<1e-9);
  }
 }finally{globalThis.Image=old;}
});

test('hidden stores are local discoveries; reconnect, depletion and restock reuse one shared cache',()=>{
 const r=createWorld(93),goal=r.world.sites[0].id;
 const a=join(r,'a',{goal,types:['bruiser']}),b=join(r,'b',{goal,types:['rogue']});
 const site=r.world.stashes.find(s=>!advertised(s)),cache=r.stock.caches.get(site.id);
 const frame=()=>snapshot(r,a);
 assert.ok(!knownSites(r.world,[]).includes(site));
 assert.ok(!frame().stashes.some(s=>s.id===site.id));
 assert.ok(!frame().bag.caches.some(c=>c[0]===site.id));
 command(a,{action:'Loot',goal:site.id});assert.ok(!a.room);
 Object.assign(a.team[0],cache.center);Object.assign(b.team[0],cache.center);
 assert.ok(knownSites(r.world,[cache]).includes(site));
 assert.equal(frame().stashes.find(s=>s.id===site.id).empty,false);
 command(a,{action:'Loot',goal:site.id});command(b,{action:'Loot',goal:site.id});
 sweep(a.bag,a,site);sweep(b.bag,b,site);
 const count=cache.items.length;
 r.state.time=3;
 assert.equal(sweep(a.bag,a,site).length,count);
 assert.equal(sweep(b.bag,b,site).length,0);
 assert.equal(join(r,'a',{goal}),a);
 assert.equal(frame().stashes.find(s=>s.id===site.id).empty,true);
 assert.equal(b.bag.value,0);
 leave(r,'a');cancelSweep(b.bag);
 const rejoined=join(r,'a',{goal,types:['bruiser']});
 assert.equal(rejoined.bag.value,0);assert.equal(rejoined.bag.caches.get(site.id),cache);
 assert.ok(!snapshot(r,rejoined).stashes.some(s=>s.id===site.id));
 restock(r.stock,r.world,600,new Set([site.id]));assert.equal(cache.items.length,0);
 restock(r.stock,r.world,601);assert.equal(cache.items.length,0);
 restock(r.stock,r.world,1200);assert.ok(cache.items.length>0);
 assert.ok(cache.items.every(i=>i.kind==='relic'&&i.value<=8));
 assert.equal(snapshot(r,b).stashes.find(s=>s.id===site.id).empty,false);
});

test('discovery motifs and sight-filtered stock markers draw with balanced canvas state',()=>{
 let depth=0,marks=0;
 const g=new Proxy({save(){depth++;},restore(){depth--;},ellipse(){marks++;}},
  {get:(o,k)=>o[k]??(()=>{})});
 for(const kind of ['camp','cart','expedition','grave','vigil','barricade']){
  drawStoryProp(g,kind,0,0,24);assert.equal(depth,0,kind);
 }
 marks=0;markSearches(g,[]);assert.equal(marks,0);
 markSearches(g,[{center:{id:200},refillAt:null},{center:{id:300},refillAt:1}]);assert.equal(marks,2);
});

