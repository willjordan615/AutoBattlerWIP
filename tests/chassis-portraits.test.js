import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHASSIS_PORTRAITS,PORTRAIT_TYPES,createChassisPortraits} from '../src/browser/chassis-portraits.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('initial requests preload the actual default gameplay atlases, not the painted placeholders',()=>{
 const html=read('index.html'),css=read('presentation.css');
 assert.equal(CHASSIS_PORTRAITS.length,3);
 for(const [i,url] of CHASSIS_PORTRAITS.entries()){
  assert.ok(html.includes('rel="preload" as="image" type="image/webp" href="'+url+'"'));
  const filename=url.split('/').at(-1).split('?')[0],type=PORTRAIT_TYPES[i],loader=type==='bruiser'?read('src/bruiser-paperdoll.js'):read('src/modular-'+type+'-data.js')+read('src/modular-paperdoll.js');
  assert.ok(loader.includes(type==='bruiser'?filename:filename.replace('.webp','')));assert.ok(loader.includes(url.split('?')[1]));
  assert.ok(css.includes('--portrait-'+PORTRAIT_TYPES[i]));
 }
 assert.doesNotMatch(html,/-painted\.webp/);
});
test('ready gameplay frames populate CSS once, unavailable art is retried later',()=>{
 const ready=new Set(['bruiser']),props=new Map(),calls=[];
 const portraits=createChassisPortraits({root:{style:{setProperty:(k,v)=>props.set(k,v)}}});
 const renderer={portrait(type,color){calls.push([type,color]);return ready.has(type)?{toDataURL:()=> 'data:image/png;base64,AA=='}:null;}};
 assert.equal(portraits.refresh(renderer),1);assert.equal(props.size,1);
 ready.add('rogue');ready.add('ranged');assert.equal(portraits.refresh(renderer),3);
 assert.equal(props.size,3);assert.equal(calls.filter(([t])=>t==='bruiser').length,1);
 const n=calls.length;portraits.refresh(renderer);assert.equal(calls.length,n);
});
