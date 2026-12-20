import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHASSIS_PORTRAITS,PORTRAIT_TYPES,createChassisPortraits} from '../src/browser/chassis-portraits.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
import {stylesheet} from './stylesheet-helper.js';
const presentationCSS=await stylesheet('presentation.css');
test('initial requests preload the actual default gameplay atlases, not the painted placeholders',()=>{
 const html=read('index.html'),css=presentationCSS;
 assert.equal(CHASSIS_PORTRAITS.length,9);
 for(const url of CHASSIS_PORTRAITS){
  const type=url.includes('.webp')?'image/webp':'image/png';
  assert.ok(html.includes('rel="preload" as="image" type="'+type+'" href="'+url+'"'));
  const filename=url.split('/').at(-1).split('?')[0];assert.ok(readFileSync(new URL('../assets/art/'+filename,import.meta.url)).length>0);assert.ok(read('src/armory-renderer.js').includes(url.split('?')[1]));
 }
 for(const type of PORTRAIT_TYPES)assert.ok(css.includes('--portrait-'+type));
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
