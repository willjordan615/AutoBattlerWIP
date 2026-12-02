import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {RANGED_MODULAR_NAMES,RANGED_MODULAR_HASHES} from '../src/modular-ranged-data.js';
const url='https://quick-play-production-4fff294f.up.railway.app/',version='2026-12-02-ranged-modular-5333';
const build=await fetch(new URL('build.json',url),{cache:'no-store'});assert.equal(build.status,200);assert.equal((await build.json()).version,version);
for(const n of RANGED_MODULAR_NAMES){const r=await fetch(new URL('assets/art/'+n+'.webp?v='+version,url));assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/^image\/webp/);const b=Buffer.from(await r.arrayBuffer());assert.equal(createHash('sha256').update(b).digest('hex'),RANGED_MODULAR_HASHES[n]);assert.deepEqual(b,readFileSync(new URL('../assets/art/'+n+'.webp',import.meta.url)));console.log(n+' exact production bytes '+b.length);}
const browser=await chromium.launch({headless:true});try{const page=await browser.newPage({viewport:{width:380,height:800}});await page.goto(url);assert.ok(!new URL(page.url()).searchParams.has('modular'));
 const data=await page.evaluate(async version=>{
  const {createStandeeRenderer}=await import('/src/standee-renderer.js?v='+version);
  const makeCanvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h}),r=createStandeeRenderer({makeCanvas});
  for(let i=0;i<160&&!r.portrait('ranged');i++)await new Promise(ok=>setTimeout(ok,50));
  if(r.portrait('ranged')?.width!==144)throw Error('default portrait fell back');
  const grid=makeCanvas(560,160),g=grid.getContext('2d');g.fillStyle='#44494b';g.fillRect(0,0,560,160);
  for(let a=0;a<4;a++){const art=r.previewFrame('ranged',{ranged:a},0);if(art?.width!==144)throw Error('appearance '+a+' fell back');g.drawImage(art,a*140,0);}
  for(const color of ['#64b3ff','#f58086']){const observed=new Set(),c=makeCanvas(380,240),ctx=c.getContext('2d'),native=ctx.drawImage.bind(ctx);let modular=false;ctx.drawImage=(im,...args)=>{if(im.width===144&&im.height===160)modular=true;return native(im,...args);};for(let id=0;id<100&&observed.size<4;id++){const p={id,type:'ranged',color,x:180,y:160,r:18,hp:10,maxHp:10,facing:0};const a=r.appearanceFor(p);if(observed.has(a))continue;modular=false;if(!r.piece(ctx,p,0,false)||!modular)throw Error('default gameplay fallback '+color+' '+a);observed.add(a);}if(observed.size!==4)throw Error('appearance coverage');}
  return grid.toDataURL('image/webp',.9).split(',')[1];
 },version);
 console.log('LIVE_RANGED_PREVIEW='+data);console.log('LIVE_NORMAL_ROUTE_ALL_FOUR_LOCAL_AND_OPPONENT_DEFAULTS_OK');
}finally{await browser.close();}
