import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {doodadCatalog} from '../src/expedition/doodad-catalog.js';
import {storyScenes,selectStoryScene} from '../src/expedition/story-scenes.js';
import {generateWorld} from '../src/expedition/world.js';
import {storyArtwork} from '../src/expedition/story-art.js';

test('160 unique calibrated sprites, compact alpha WebP atlases; all appear in bounded scene recipes',()=>{
 const ids=new Set(),used=new Set();let bytes=0;
 for(const [kit,parts] of Object.entries(doodadCatalog)){
  assert.equal(parts.length,16);
  const b=readFileSync(new URL('../assets/art/arena-skins/expedition/doodads-'+kit+'.webp',import.meta.url));
  assert.equal(b.toString('ascii',8,12),'WEBP');assert.equal(b.toString('ascii',12,16),'VP8X');
  assert.ok(b[20]&16);assert.equal(b.readUIntLE(24,3)+1,512);assert.equal(b.readUIntLE(27,3)+1,512);bytes+=b.length;
  for(const [i,{id,rect:[x,y,w,h]}] of parts.entries()){
   ids.add(id);
   assert.ok(x>=i%4*128&&y>=Math.floor(i/4)*128&&x+w<=(i%4+1)*128&&y+h<=(Math.floor(i/4)+1)*128);
   assert.ok(w>0&&h>0);
  }
 }
 assert.equal(ids.size,160);assert.ok(bytes<900*1024);
 for(const [id,parts] of Object.entries(storyScenes)){
  assert.ok(parts.length>=(/^(trail|fixture)-/.test(id)?3:4)&&parts.length<=6,id);
  for(const [kit,index,x,y,size] of parts){
   assert.ok(doodadCatalog[kit]?.[index],id);used.add(kit+':'+index);
   assert.ok(Math.abs(x)+size/2<=10&&y-size>=-16&&y<=4,id);
  }
 }
 assert.equal(used.size,160);
 assert.equal(Object.keys(storyScenes).length,49);
});
test('seeded scenes stay on existing solid lots with no hidden-store exposure or world mutation',()=>{
 const ids=new Set();
 for(const archetype of ['Riverlands','Farmland','Blackwood','Floodplain','Fallen Borough','Borderlands'])for(let seed=1;seed<=8;seed++){
  const w=generateWorld(seed,archetype),snapshot=JSON.stringify(w.props);
  const a=storyArtwork(w);
  assert.equal(JSON.stringify(w.props),snapshot);
  assert.ok(a.props.size<=54+w.fixtures.length);assert.equal(a.hidden.size,2);
  for(const [id,p] of a.props){assert.ok(w.blocked.has(id));assert.ok(p.kind==='bell'||storyScenes[p.scene]);if(p.scene)ids.add(p.scene);}
  for(const [id] of a.hidden)assert.ok(!a.props.has(id-54));
 }
 assert.equal(selectStoryScene('hidden','Riverlands',1,1),null);
 assert.ok(ids.size>=38,Array.from(ids).join(','));
});
test('scene render falls back on missing sheets; ready close scenes depth-sort each piece; far uses one bounded composite',async()=>{
 const oldImage=globalThis.Image,oldDocument=globalThis.document,draws=[];
 globalThis.Image=class{
  complete=true;naturalWidth=512;naturalHeight=512;
  set src(v){this.url=v;this.onload();}
 };
 const ctx={save(){},restore(){},translate(){},scale(){},beginPath(){},ellipse(){},fill(){},drawImage(...args){draws.push(args);}};
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{
  const m=await import('../src/expedition/doodad-renderer.js?doodad-test');
  const id='wrecked-horse-caravan',p={id:42,x:50,y:50,story:{scene:id}};
  assert.equal(m.storySceneReady(id),false);
  assert.equal(m.drawStoryScene(ctx,id,0,0),false);
  await m.prepareDoodadArt();assert.equal(m.storySceneReady(id),true);
  assert.equal(m.drawStoryScene(ctx,id,0,0),true);assert.equal(draws.length,6);
  const close=m.doodadDepthItems(ctx,p,{z:20},20);
  assert.equal(close.length,6);assert.deepEqual(close.map(x=>x.y),close.map(x=>x.y).sort((a,b)=>a-b));
  const far=m.doodadDepthItems(ctx,p,{z:3},20);assert.equal(far.length,1);
  far[0].draw();assert.equal(m.doodadCacheStats().scenes,1);
  for(const name of Object.keys(storyScenes))m.drawStoryScene(ctx,name,0,0,20,true);
  assert.ok(m.doodadCacheStats().scenes<=32);assert.equal(m.doodadCacheStats().atlases,10);
 }finally{globalThis.Image=oldImage;globalThis.document=oldDocument;}
});

