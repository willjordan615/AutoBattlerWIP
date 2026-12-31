import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bindArmoryVoice} from '../src/browser-armory-voice.js';
import {voiceStyles,readVoiceStyle} from '../src/armory-voice-style.js';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('voice picker is a primary control in standalone and embedded Armory',()=>{
 const html=read('armory.html'),top=html.slice(html.indexOf('id="armory-fighter-top"'),html.indexOf('id="armory-fighter-preview"'));
 for(const id of ['armoryVoicePanel','armoryVoiceStyle','armoryVoicePreview','armoryVoiceStatus'])assert.ok(top.includes('id="'+id+'"'),id);
 assert.ok(!top.includes('<details'));
 assert.match(read('src/browser/armory-scene-controls.js'),/top\.prepend\(\$\('armoryVoicePanel'\),outfitGroup\.group,bodyGroup\.group\)/);
});

test('voice controls offer all packs, persist per chassis, preview, and report failure',()=>{
 const old=globalThis.Option;globalThis.Option=class{constructor(text,value){Object.assign(this,{text,value});}};
 try {
  const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
  const select={options:[],disabled:true,add(o){this.options.push(o)}},preview={disabled:true},status={hidden:true};
  const nodes={'#armoryVoiceStyle':select,'#armoryVoicePreview':preview,'#armoryVoiceStatus':status};
  let role='bruiser',heard=[],stops=0,enabled=true;
  const voice={clear(){},stop(){stops++},play(r){heard.push(r);return enabled}};
  const binding=bindArmoryVoice({querySelector:k=>nodes[k]},()=>role,{makeVoice:()=>voice,storage});
  assert.deepEqual(select.options.map(o=>o.value),Object.keys(voiceStyles));
  assert.equal(select.disabled,false);assert.equal(preview.disabled,false);assert.equal(select.value,'auto');
  select.value='grim';select.onchange();assert.equal(readVoiceStyle('bruiser',storage),'grim');
  role='rogue';binding.update();assert.equal(select.value,'auto');
  select.value='warden';select.onchange();preview.onclick();assert.deepEqual(heard,['rogue']);
  role='bruiser';binding.update();assert.equal(select.value,'grim');
  enabled=false;preview.onclick();assert.equal(status.hidden,false);assert.match(status.textContent,/Enable interface sound/);
  storage.setItem=()=>{throw Error('storage unavailable')};select.value='female';select.onchange();
  assert.equal(select.value,'grim');assert.match(status.textContent,/could not be saved/);binding.stop();assert.ok(stops>0);
 }finally{if(old===undefined)delete globalThis.Option;else globalThis.Option=old;}
});
