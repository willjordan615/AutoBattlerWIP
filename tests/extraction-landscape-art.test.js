import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {landscapeFiles,landscapePatterns,loadLandscapeArt} from '../src/expedition/terrain-materials.js';
import {paintTerrain} from '../src/expedition/terrain-art.js';
import {generateWorld} from '../src/expedition/world.js';
import {landscape} from '../src/expedition/travel.js';
import {paintBridge,bridgeStyle,bridgeKitParts,prepareBridgeForeground,bridgeDepthItems} from '../src/expedition/crossing-art.js';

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
 assert.deepEqual(left.grass.matrix.values,[22/224,0,0,22/224,0,0]);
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
 assert(bytes<350*1024);
});
test('authored bridges preserve the same crossing location, variant and usable lane',()=>{
 const w=generateWorld(128),before=landscape(w);
 const atlas=Object.fromEntries(['timber','stone','iron'].map(key=>[key,{naturalWidth:512,naturalHeight:384,key}]));
 const styles=new Set();
 for(const r of w.bridges){
  styles.add(bridgeStyle(w,r));
  const a=recording();paintBridge(a.ctx,w,r,true,atlas);
  assert(a.calls.some(c=>c[0]==='translate'&&c[1]===w.river[r]*20-10&&c[2]===r*20-1));
  const draws=a.calls.filter(c=>c[0]==='drawImage');
  assert.equal(draws.length,17);
  assert(draws.every(c=>c[1]===atlas[['timber','stone','iron'][bridgeStyle(w,r)]]));
  const deck=draws.filter(c=>c[3]===bridgeKitParts.deck[1]);
  assert.equal(deck.length,7);
  for(const y of [1,11]){
   const row=deck.filter(c=>c[7]===y);
   assert.equal(row[0][6],0);
   assert.equal(row.reduce((sum,c)=>sum+c[8],0),60);
   assert(row.every(c=>c[9]===10));
  }
  const far=draws.filter(c=>c[3]===bridgeKitParts.far[1]&&c[2]===0);
  assert.equal(far.length,3);
  assert(far.every(c=>c[7]+c[9]===1));
  assert(draws.filter(c=>c[3]===bridgeKitParts.near[1]).every(c=>c[7]>=20.8));
  const piers=draws.filter(c=>[bridgeKitParts.left[0],bridgeKitParts.right[0]].includes(c[2]));
  assert.equal(piers.length,4);
  assert(piers.every(c=>c[5]<bridgeKitParts.left[3]&&c[7]+c[9]<=3||c[7]>=17.5));
  assert(piers.every(c=>c[9]<10)); // no full-height threshold across east/west lane
  const baked=recording();paintBridge(baked.ctx,w,r,true,atlas,false);
  const bakedDraws=baked.calls.filter(c=>c[0]==='drawImage');
  assert.equal(bakedDraws.length,12);
  assert(bakedDraws.every(c=>c[7]<17.5||c[3]===bridgeKitParts.deck[1]));
  const foreground=recording(),view={left:w.river[r]*20-30,top:r*20-10,z:8,width:760,height:480};
  const items=bridgeDepthItems(foreground.ctx,view,prepareBridgeForeground(w,atlas),20);
  assert.equal(items.length,1);assert.equal(items[0].y,(r*20-1+27)*20);
  items[0].draw();
  const frontDraws=foreground.calls.filter(c=>c[0]==='drawImage');
  assert.equal(frontDraws.length,5);
  assert(frontDraws.every(c=>c[7]>=17.5));
 }
 assert.equal(styles.size,3);
 assert.deepEqual(landscape(w),before);
 // Tactical render still uses the old simplified geometry, without loading any raster sources.
 const b=recording();paintTerrain(b.ctx,w);
 assert(!b.calls.some(c=>c[0]==='drawImage'||c[0]==='pattern'));
});

test('shoreline decorations use bounded deterministic atlas cells without touching navigation',async()=>{
 const {shoreDetail,paintShoreDetail}=await import('../src/expedition/shoreline-art.js');
 const image={naturalWidth:512,naturalHeight:192},a=recording();
 const variants=new Set();
 for(let i=0;i<1024;i++){
  const p=shoreDetail(i*262147,100,200);variants.add(p.variant);
  assert.deepEqual(p,shoreDetail(i*262147,100,200));
  assert(p.width>=3.6&&p.width<=5.25&&p.height<4);
  assert(paintShoreDetail(a.ctx,image,i*262147,100,200));
 }
 assert.equal(variants.size,8);
 for(const c of a.calls.filter(c=>c[0]==='drawImage')){
  assert(c[2]>=0&&c[2]+c[4]<=512);
  assert(c[3]>=0&&c[3]+c[5]<=192);
 }
 assert(!paintShoreDetail(a.ctx,{naturalWidth:1,naturalHeight:1},1,0,0));
 const w=generateWorld(128),before=landscape(w),r=[...w.bridges][0],x=w.river[r]*20;
 const b=recording();paintTerrain(b.ctx,w,{detail:true,art:{shore:image},region:{left:x-20,top:r*20-60,right:x+60,bottom:r*20+80}});
 const details=b.calls.filter(c=>c[0]==='drawImage'&&c[1]===image);
 assert(details.length>0);
 for(const c of details){
  const bottom=c[7]+c[9];
  assert(![...w.bridges].some(row=>Math.abs(bottom-(row*20+10))<20));
 }
 assert.deepEqual(landscape(w),before);
});

test('illustrated road ribbons are deterministic, bounded and preserve the route network',async()=>{
 const {paintRoads}=await import('../src/expedition/settlement-art.js');
 const w=generateWorld(128),before=landscape(w);
 const material={kind:'dry'},dampMaterial={kind:'damp'};
 const a=recording(),b=recording();
 paintRoads(a.ctx,w,54,{detail:true,material,dampMaterial});
 paintRoads(b.ctx,w,54,{detail:true,material,dampMaterial});
 assert.deepEqual(a.calls,b.calls);
 assert(a.calls.some(c=>c[0]==='set'&&c[1]==='fillStyle'&&c[2]===material));
 assert(a.calls.some(c=>c[0]==='set'&&c[1]==='fillStyle'&&c[2]===dampMaterial));
 assert(a.calls.some(c=>c[0]==='closePath'));
 assert.deepEqual(landscape(w),before);
});

test('the actual static server delivers every landscape image requested by the browser',async()=>{
 const {createStaticDelivery}=await import('../server/static-delivery.js');
 const serve=createStaticDelivery({version:'test-release',cacheVersioned:true});
 async function request(url,method='GET'){
  const parsed=new URL(url,'https://example.test/');
  const result={};
  await serve({method,url:parsed.pathname+parsed.search,headers:{}},{
   writeHead(status,headers){Object.assign(result,{status,headers});},
   end(data){result.data=data;},setHeader(){}
  },parsed.pathname);
  return result;
 }
 const loaded=await loadLandscapeArt(async(image,url)=>{
  const result=await request(url);
  assert.equal(result.status,200,url);
  assert.equal(result.headers['Content-Type'],'image/webp');
  assert.equal(result.headers['Cache-Control'],'no-cache');
  assert.deepEqual(result.data,readFileSync(new URL('../'+url.split('?')[0].slice(2),import.meta.url)));
  const head=await request(url,'HEAD');
  assert.equal(head.status,200);
  assert.equal(head.headers['Content-Length'],result.data.length);
  assert.equal(head.data,undefined);
  image.url=url;
 },()=>({}));
 // Loader intentionally catches individual errors; verify no fallback occurred.
 assert.deepEqual(Object.keys(loaded).sort(),Object.keys(landscapeFiles).sort());
 assert.equal((await request('./assets/art/arena-skins/expedition/landscape/unlisted.webp')).status,404);
});
