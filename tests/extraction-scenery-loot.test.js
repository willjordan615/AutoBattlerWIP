import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join,leave} from '../server/extraction-world.js';
import {command} from '../server/extraction-party.js';
import {snapshot} from '../server/extraction-stream.js';
import {scenerySources,scavengerRefill,escortSalvage} from '../src/expedition/scenery-loot.js';
import {storyArtwork} from '../src/expedition/story-art.js';
import {storyScenes} from '../src/expedition/story-scenes.js';
import {knownSites,outdoorSites} from '../src/expedition/story-sites.js';
import {open,generateWorld,W} from '../src/expedition/world.js';
import {deploy} from '../src/expedition/travel.js';
import {physicalLineClear} from '../src/engine/navigation.js';
import {sweep,cancelSweep} from '../src/expedition/sweep.js';
import {restock} from '../src/expedition/loot.js';
import {lootCell} from '../src/expedition/loot-visual.js';

test('seeded scavenging selects only actual existing scene pieces, with legal approaches and no extra blockers or heat slots',()=>{
 const labels=new Set(),groups=new Set();let min=Infinity,max=0;
 for(let epoch=0;epoch<30;epoch++){
  const r=createWorld(epoch),w=r.world,{sites,existing}=scenerySources(w),art=storyArtwork(w);
  const fresh=generateWorld(w.seed,w.archetype);
  assert.deepEqual(sites,scenerySources(fresh).sites);assert.deepEqual(w.blocked,fresh.blocked);
  assert.equal(w.stashes.length,8);assert.equal(r.stock.cycle.length,9);assert.equal(existing.size,6);
  assert.ok(sites.length>=18&&sites.length<=24,epoch+': '+sites.length);min=Math.min(min,sites.length);max=Math.max(max,sites.length);
  const all=[...w.rooms,...outdoorSites(w)];
  assert.equal(new Set(all.map(s=>s.id)).size,all.length);
  for(const s of sites){
   const {kit,cell,group,trail}=s.scavenge,c=r.stock.caches.get(s.id);
   const scene=trail?art.trails.find(t=>t.id===s.lot)?.scene:art.props.get(s.lot)?.scene;
   assert.ok(storyScenes[scene].some(p=>p[0]===kit&&p[1]===cell));
   assert.ok(open(w,s.id)&&!w.water.has(s.id));
   assert.ok(trail?s.lot===s.id:w.blocked.has(s.lot)&&s.id===s.lot+W);
   assert.ok(physicalLineClear(deploy(s.id),c.stand,r.arena,21,true),s.name);
   assert.ok(physicalLineClear(c.stand,c.center,r.arena,21,true),s.name);
   assert.ok(c.items.length>=1&&c.items.length<=3);
   assert.ok(c.items.every(i=>lootCell(i.name)!=null&&i.kind!=='treasure'));
   assert.equal(c.type,s.name);labels.add(s.name);groups.add(group);
  }
 }
 assert.ok(labels.size>=20,labels.size);assert.equal(groups.size,7);
 assert.ok(min>=18&&max<=24);
});

test('new scenery is a local, shared, interruptible search with slow restock and actual source feedback',()=>{
 const r=createWorld(123),site=outdoorSites(r.world).find(s=>s.scavenge?.trail),cache=r.stock.caches.get(site.id);
 const a=join(r,'a',{goal:r.world.sites[0].id,types:['bruiser']}),b=join(r,'b',{goal:r.world.sites[0].id,types:['rogue']});
 const u=a.team[0],v=b.team[0];
 assert.ok(!knownSites(r.world,[]).includes(site));
 assert.ok(!snapshot(r,a).stashes.some(s=>s.id===site.id));
 assert.ok(!snapshot(r,a).bag.caches.some(c=>c[0]===site.id));
 command(a,{action:'Loot',goal:site.id});assert.ok(!a.room);
 Object.assign(u,cache.center);Object.assign(v,cache.center);
 assert.ok(knownSites(r.world,[cache]).includes(site));
 command(a,{action:'Loot',goal:site.id});command(b,{action:'Loot',goal:site.id});
 assert.equal(a.room,site);assert.equal(b.room,site);
 sweep(a.bag,a,site);sweep(b.bag,b,site);
 u.hp-=1;r.state.time=r.clock=3;assert.equal(sweep(a.bag,a,site).length,0);
 sweep(a.bag,a,site);r.state.time=r.clock=6;
 const count=cache.items.length;assert.equal(sweep(a.bag,a,site).length,count);assert.equal(sweep(b.bag,b,site).length,0);
 assert.ok(snapshot(r,b).stashes.find(s=>s.id===site.id).empty);
 const e=r.stock.lootFeed.events.at(-1);assert.deepEqual({x:e.x,y:e.y},cache.source);
 leave(r,'a');cancelSweep(b.bag);assert.equal(cache.refillAt,6+scavengerRefill);
 restock(r.stock,r.world,6+scavengerRefill-1);assert.equal(cache.items.length,0);
 restock(r.stock,r.world,6+scavengerRefill,new Set([site.id]));assert.equal(cache.items.length,0);
 restock(r.stock,r.world,6+scavengerRefill+1);assert.ok(cache.items.length>0);assert.equal(cache.cycle,1);
 assert.equal(join(r,'a',{goal:r.world.sites[0].id}).bag.caches.get(site.id),cache);
});

test('escort salvage vocabulary matches material-bearing ranks, not bodies, and uses existing loot visuals',()=>{
 for(const k of ['coffin','urn','sack','wagon','barrel','chest','bow','arrows','chain','spade']){
  const i=escortSalvage(k);assert.ok(i&&i.value<=15&&i.weight>0&&lootCell(i.name)!=null);
  assert.notEqual(i,escortSalvage(k));
 }
 for(const k of ['warden','oracle','ringer','banner','candle','wreath','shield'])assert.equal(escortSalvage(k),null);
});
