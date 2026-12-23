import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {landscapeFiles,landscapePatterns,loadLandscapeArt} from '../src/expedition/terrain-materials.js';
import {paintTerrain} from '../src/expedition/terrain-art.js';
import {generateWorld} from '../src/expedition/world.js';
import {landscape} from '../src/expedition/travel.js';
import {paintBridge,bridgeStyle} from '../src/expedition/crossing-art.js';

const art=Object.fromEntries(Object.keys(landscapeFiles).map(key=>[key,{naturalWidth:224,key}]));
class Matrix{constructor(values){this.values=values;}}
function recording(){
 const calls=[];const ctx=new Proxy({createPattern(image,repeat){
  const pattern={image,repeat,setTransform(matrix){this.matrix=matrix;}};
  calls.push(['pattern',pattern]);return pattern;
 }},{get(o,k){return k in o?o[k]:(...args)=>calls.push([k,...args]);},set(o,k,v){calls.push(['set',k,v]);o[k]=v;return true;}});
 return {ctx,calls};
}
test('authored material repeats are world-aligned and safe on unsupported APIs',()=>{
 const a=recording(),b=recording();
 const left=landscapePatterns(a.ctx,art,Matrix),right=landscapePatterns(b.ctx,art,Matrix);
 assert.deepEqual(Object.values(left).map(p=>p.matrix.values),Object.values(right).map(p=>p.matrix.values));
 assert.deepEqual(left.grass.matrix.values,[16/224,0,0,16/224,0,0]);
 assert.equal(left.river.repeat,'repeat');
 assert.deepEqual(landscapePatterns({createPattern(){throw Error('unavailable');}},art,Matrix),{});
});
test('art package loads partial assets independently and every published asset is WebP',async()=>{
 const a=await loadLandscapeArt(async(image,path)=>{if(path.includes('bridge-stone'))throw Error('offline');image.path=path;},()=>({}));
 assert(!a.stone);assert.equal(Object.keys(a).length,Object.keys(landscapeFiles).length-1);
 let bytes=0;
 for(const file of Object.values(landscapeFiles)){
  const b=readFileSync(new URL('../assets/art/arena-skins/expedition/landscape/'+file+'.webp',import.meta.url));
  assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');bytes+=b.length;
 }
 assert(bytes<240*1024);
});
test('authored bridges preserve the same crossing location, variant and usable lane',()=>{
 const w=generateWorld(128),before=landscape(w),r=[...w.bridges][0];
 const a=recording();paintBridge(a.ctx,w,r,true,art);
 assert(a.calls.some(c=>c[0]==='translate'&&c[1]===w.river[r]*20-10&&c[2]===r*20-1));
 const sprite=a.calls.find(c=>c[0]==='drawImage');
 assert.equal(sprite[1],art[['timber','stone','iron'][bridgeStyle(w,r)]]);
 assert.deepEqual(sprite.slice(2),[-.6,-2,61.2,25]);
 assert.deepEqual(landscape(w),before);
 // Tactical render still uses the old simplified geometry, without loading any raster sources.
 const b=recording();paintTerrain(b.ctx,w);
 assert(!b.calls.some(c=>c[0]==='drawImage'||c[0]==='pattern'));
});
