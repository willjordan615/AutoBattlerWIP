import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bindArmoryVoice} from '../src/browser-armory-voice.js';
import {voiceStyles,readVoiceStyle} from '../src/armory-voice-style.js';
import {wireArmoryGroups} from '../src/browser/armory-scene-controls.js';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('voice is a collapsed primary disclosure with direct suboptions in both Armory hosts',()=>{
 const html=read('armory.html'),top=html.slice(html.indexOf('id="armory-fighter-top"'),html.indexOf('id="armory-fighter-preview"'));
 assert.match(top,/<details id="armoryVoicePanel" class="armory-group" data-armory-group="voice"><summary>Voice<\/summary>/);
 const panel=top.slice(top.indexOf('<details id="armoryVoicePanel"'),top.indexOf('</details>'));
 for(const id of ['armoryVoiceStyle','armoryVoicePreview','armoryVoiceStatus'])assert.ok(panel.includes('id="'+id+'"'),id);
 assert.deepEqual([...panel.matchAll(/data-voice-style="([^"]+)"/g)].map(m=>m[1]),Object.keys(voiceStyles));
 const controls=read('src/browser/armory-scene-controls.js');
 assert.match(controls,/top\.prepend\(voiceGroup,outfitGroup\.group,bodyGroup\.group\)/);
 assert.match(controls,/wireArmoryGroups\(\[outfitGroup\.group,bodyGroup\.group,voiceGroup\]\)/);
});

test('Outfit, Body and Voice use the same mutually exclusive accordion',()=>{
 const [outfit,body,voice]=Array.from({length:3},()=>Object.assign(new EventTarget(),{open:false}));
 wireArmoryGroups([outfit,body,voice]);
 const open=group=>{group.open=true;group.dispatchEvent(new Event('toggle'))};
 open(outfit);assert.deepEqual([outfit.open,body.open,voice.open],[true,false,false]);
 open(voice);assert.deepEqual([outfit.open,body.open,voice.open],[false,false,true]);
 open(body);assert.deepEqual([outfit.open,body.open,voice.open],[false,true,false]);
 voice.dispatchEvent(new Event('toggle'));assert.equal(body.open,true);
});

test('direct voice choices persist per chassis, preview, and report failure',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 const buttons=Object.keys(voiceStyles).map(id=>({dataset:{voiceStyle:id},disabled:true,setAttribute(k,v){this[k]=v}}));
 const preview={disabled:true},status={hidden:true},nodes={'#armoryVoicePreview':preview,'#armoryVoiceStatus':status};
 let role='bruiser',heard=[],stops=0,enabled=true;
 const voice={clear(){},stop(){stops++},play(r){heard.push(r);return enabled}};
 const binding=bindArmoryVoice({querySelector:k=>nodes[k],querySelectorAll:()=>buttons},()=>role,{makeVoice:()=>voice,storage});
 const selected=()=>buttons.filter(b=>b['aria-pressed']==='true').map(b=>b.dataset.voiceStyle);
 const choose=id=>buttons.find(b=>b.dataset.voiceStyle===id).onclick();
 assert.ok(buttons.every(b=>!b.disabled));assert.equal(preview.disabled,false);assert.deepEqual(selected(),['auto']);
 choose('grim');assert.equal(readVoiceStyle('bruiser',storage),'grim');assert.deepEqual(selected(),['grim']);
 role='rogue';binding.update();assert.deepEqual(selected(),['auto']);
 choose('warden');preview.onclick();assert.deepEqual(heard,['rogue']);
 role='bruiser';binding.update();assert.deepEqual(selected(),['grim']);
 enabled=false;preview.onclick();assert.equal(status.hidden,false);assert.match(status.textContent,/Enable interface sound/);
 storage.setItem=()=>{throw Error('storage unavailable')};choose('female');
 assert.deepEqual(selected(),['grim']);assert.match(status.textContent,/could not be saved/);binding.stop();assert.ok(stops>0);
});
