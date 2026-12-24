import test from 'node:test';
import assert from 'node:assert/strict';
import {generateWorld,open,W,H,col,row} from '../src/expedition/world.js';
import {landscape} from '../src/expedition/travel.js';
import {prepareCountry} from '../src/expedition/countryside.js';
import {storyArtwork} from '../src/expedition/story-art.js';
import {paintRoads} from '../src/expedition/settlement-art.js';

test('500 seeded settlement networks link actual doors and crossings without cutting cover or solid lots',()=>{
 for(let seed=0;seed<500;seed++){
  const w=generateWorld(seed),fields=new Set(w.fields.flatMap(f=>f.patches.map(p=>p.id)));
  const ids=new Set(w.roads.flatMap(r=>r.ids));
  assert(ids.size<W*H*.10);
  const connected=new Set(w.roads[0].ids);
  for(const road of w.roads.slice(1)){
   assert(road.ids.some(id=>connected.has(id)));
   road.ids.forEach(id=>connected.add(id));
  }
  for(const road of w.roads){
   road.ids.forEach((id,i)=>{
    assert(open(w,id)&&!fields.has(id));
    if(!i)return;
    const prev=road.ids[i-1],dx=col(id)-col(prev),dy=row(id)-row(prev);
    assert(Math.max(Math.abs(dx),Math.abs(dy))===1);
    if(dx&&dy)for(const side of [prev+dx,prev+dy*W])assert(open(w,side)&&!fields.has(side));
   });
   if(road.door)assert.equal(road.ids[0],road.door.id);
  }
  for(const r of w.rooms)for(const d of r.plan.doors){
   assert(ids.has(d.id));assert(w.roads.some(p=>p.door?.lot===r.plan.lot&&p.door.id===d.id));
  }
  for(const s of w.sites.filter(s=>!s.plan))assert(ids.has(s.id));
  for(const y of w.bridges)for(const dx of [0,1])assert(ids.has(y*W+w.river[y]+dx));
  for(const p of w.props.filter(p=>p.settlement))assert(w.blocked.has(p.id)&&!ids.has(p.id)&&!p.story);
  assert.equal(w.fields.length,10);
 }
});
test('settlement dressing preserves authoritative landscape and bounded overview allocation',()=>{
 const w=generateWorld(128),before=landscape(w);
 const plain={...w,roads:[],props:w.props.map(({settlement,...p})=>p)};
 assert.deepEqual(landscape(plain),before);
 const calls=[],ctx=new Proxy({canvas:{width:380,height:620}},{
  get(target,key){return key in target?target[key]:(...args)=>calls.push([key,...args]);},
  set(target,key,value){target[key]=value;return true;}
 });
 paintRoads(ctx,w,W);
 assert(calls.some(c=>c[0]==='quadraticCurveTo'));
 const base={getContext:()=>ctx};
 const country=prepareCountry(w,{},base);
 assert.deepEqual([base.width,base.height],[720,960]);
 const low=w.props.filter(p=>p.settlement&&p.settlement!=='orchard');
 assert.equal(country.scenery.length,w.props.length-low.length+w.sites.length+w.cottages.length+storyArtwork(w).trails.length);
 assert.deepEqual(generateWorld(128),w);
});

