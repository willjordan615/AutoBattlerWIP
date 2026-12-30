import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rallyFeedback,RALLY_PULSE_MS} from '../src/expedition/field-feedback.js';
import {drawRallyPulse} from '../src/expedition/tactical-cues.js';
import {createOrderVoice} from '../src/expedition/order-voice.js';

test('rally tap pulse is immediate, stays through its receipt, replaces previous tap and expires',()=>{
 const r=rallyFeedback(),p={x:12,y:20},q={x:34,y:56};
 const request=r.request(1,p,0,1);
 assert.deepEqual(r.pulse(0),{point:p,progress:0});
 r.receive(request,false);
 assert.equal(r.pulse(100).point,p);
 r.request(2,q,120,2);
 assert.deepEqual(r.pulse(120),{point:q,progress:0});
 assert.equal(r.pulse(120+RALLY_PULSE_MS),null);
 r.request(3,p,1000,3);r.receive(null,true);assert.equal(r.pulse(1100),null);
});

test('pulse uses a fixed small number of drawing operations and respects reduced motion',()=>{
 const calls=[];
 const g=new Proxy({},{get(_obj,k){return (...a)=>calls.push([k,...a]);},set(){return true;}});
 drawRallyPulse(g,{x:200,y:100},1.5,0,false);
 assert.equal(calls.filter(v=>v[0]==='arc').length,6);
 assert.deepEqual(calls.find(v=>v[0]==='translate'),['translate',200,100]);
 calls.length=0;
 drawRallyPulse(g,{x:200,y:100},1.5,.5,true);
 assert.equal(calls.filter(v=>v[0]==='arc').length,0);
 calls.length=0;drawRallyPulse(g,{x:200,y:100},1,1);assert.equal(calls.length,0);
});

test('rally voice varies by fighter, respects mute and throttles without overlap',()=>{
 let clock=0,hidden=false,volume=25;const clips=[];
 const voice=createOrderVoice({now:()=>clock,hidden:()=>hidden,settings:()=>({soundEnabled:true,interfaceVolume:volume}),
  makeMedia:url=>{const a={url,paused:true,ended:false,play(){this.paused=false;return Promise.resolve();},pause(){this.paused=true;}};clips.push(a);return a;}});
 assert.equal(voice.play('bruiser'),true);assert.match(clips[0].url,/rally-heavy-1\.ogg/);assert.equal(clips[0].volume,.425);
 clock=200;assert.equal(voice.play('rogue'),false);
 clock=1600;assert.equal(voice.play('rogue'),false); // clip is still playing
 clips[0].ended=true;assert.equal(voice.play('rogue'),true);assert.match(clips[1].url,/rally-scout-1\.ogg/);
 clock=3200;clips[1].ended=true;assert.equal(voice.play('ranged'),true);assert.match(clips[2].url,/rally-scout-2\.ogg/);
 hidden=true;assert.equal(voice.play('bruiser'),false);assert.ok(clips[2].paused);
 hidden=false;volume=0;clock=5000;assert.equal(voice.play('bruiser'),false);assert.equal(clips.length,3);
});

test('eight exact compact original rally voice assets are served as audio/ogg',async()=>{
 const {createStaticDelivery}=await import('../server/static-delivery.js');
 let bytes=0;
 for(const role of ['heavy','scout'])for(let i=1;i<=4;i++){
  const path='/assets/audio/rally-'+role+'-'+i+'.ogg',expected=readFileSync(new URL('..'+path,import.meta.url));
  bytes+=expected.length;assert.equal(expected.toString('ascii',0,4),'OggS');
  let status,headers,body;
  await createStaticDelivery()({method:'GET',url:path,headers:{}},{writeHead(s,h){status=s;headers=h;},end(b){body=b;}},path);
  assert.equal(status,200);assert.equal(headers['Content-Type'],'audio/ogg');assert.deepEqual(body,expected);
 }
 assert.ok(bytes<100*1024);
});


test('contextual sound clips are delivered byte-identically as audio/ogg',async()=>{
 const {createStaticDelivery}=await import('../server/static-delivery.js');
 const serve=createStaticDelivery();
 for(const name of ['discovery','danger','channel','blocked','banked']){
  const path='/assets/audio/extraction-'+name+'.ogg',expected=readFileSync(new URL('..'+path,import.meta.url));
  let status,headers,body;
  await serve({method:'GET',url:path,headers:{}},{writeHead(s,h){status=s;headers=h;},end(b){body=b;}},path);
  assert.equal(status,200);assert.equal(headers['Content-Type'],'audio/ogg');assert.deepEqual(body,expected);
 }
});

test('Armory voice choice is per chassis, independent and backward compatible',async()=>{
 const {readVoiceStyle,saveVoiceStyle,resolveVoiceStyle}=await import('../src/armory-voice-style.js');
 const state=new Map(),storage={getItem:k=>state.get(k),setItem:(k,v)=>state.set(k,v)};
 assert.equal(readVoiceStyle('bruiser',storage),'auto');
 assert.equal(resolveVoiceStyle('bruiser','auto'),'heavy');
 assert.equal(resolveVoiceStyle('rogue','auto'),'scout');
 assert.ok(saveVoiceStyle('bruiser','female',storage));
 assert.ok(saveVoiceStyle('ranged','heavy',storage));
 assert.equal(readVoiceStyle('bruiser',storage),'female');
 assert.equal(readVoiceStyle('rogue',storage),'auto');
 assert.equal(readVoiceStyle('ranged',storage),'heavy');
 assert.ok(saveVoiceStyle('rogue','warden',storage));assert.equal(readVoiceStyle('rogue',storage),'warden');
 assert.ok(saveVoiceStyle('ranged','grim',storage));assert.equal(resolveVoiceStyle('ranged',readVoiceStyle('ranged',storage)),'grim');
 assert.equal(saveVoiceStyle('rogue','invalid',storage),false);
 assert.equal(resolveVoiceStyle('bruiser',readVoiceStyle('bruiser',storage)),'female');
});

test('context speech is local, baseline silent, sparse, and respects the chosen profile',()=>{
 let time=0;const urls=[];
 const voice=createOrderVoice({now:()=>time,settings:()=>({soundEnabled:true,interfaceVolume:50}),roleFor:t=>t==='bruiser'?'heavy':t==='rogue'?'female':'scout',
  makeMedia:url=>{urls.push(url);return {paused:true,ended:true,play(){return Promise.resolve();},pause(){}};}});
 const team=[{id:1,type:'bruiser',hp:30},{id:2,type:'rogue',hp:30}];
 const scene={team,context:'discovery',finds:[],baseline:true,done:false};
 assert.equal(voice.observe(scene),false);assert.equal(urls.length,0);
 assert.equal(voice.observe({...scene,baseline:false}),true);assert.match(urls.at(-1),/heavy-discovery/);
 time=2000;assert.equal(voice.observe({...scene,baseline:false,context:'danger'}),false);
 assert.equal(voice.command('Hold',team),false);time=6000;assert.ok(voice.command('Hold',team));assert.match(urls.at(-1),/female-hold/);
 time=12000;assert.equal(voice.observe({...scene,baseline:false}),false);
 assert.ok(voice.observe({...scene,baseline:false,context:'danger'}));assert.match(urls.at(-1),/heavy-danger/);
 time=19000;assert.equal(voice.observe({...scene,team:[],context:'banked',baseline:false,done:true}),false);
 time=28000;assert.ok(voice.command('Hold',[{id:3,type:'ranged',hp:30}]));assert.match(urls.at(-1),/scout-hold/);
 time=34000;assert.ok(voice.command('Rally',[{id:3,type:'ranged',hp:30}]));assert.match(urls.at(-1),/rally-scout/);
 voice.clear();
 assert.equal(voice.observe({...scene,team:[],context:'banked',baseline:false,done:true}),false);
});

test('rallies rotate among living speakers and cycle each voice’s own lines',()=>{
 let time=0;const clips=[];
 const voice=createOrderVoice({now:()=>time,settings:()=>({soundEnabled:true,interfaceVolume:50}),
  roleFor:t=>({bruiser:'heavy',rogue:'scout',ranged:'female'})[t],
  makeMedia:url=>{const a={url,paused:false,ended:false,play(){return Promise.resolve();},pause(){this.paused=true;}};clips.push(a);return a;}});
 const team=[{id:1,type:'bruiser',hp:30},{id:2,type:'rogue',hp:20},{id:3,type:'ranged',hp:10}];
 const rally=()=>{if(clips.length)clips.at(-1).ended=true;time+=6000;assert.ok(voice.command('Rally',team,1));};
 for(let i=0;i<6;i++)rally();
 assert.deepEqual(clips.map(c=>c.url.split('/').at(-1).split('?')[0]),[
  'rally-heavy-1.ogg','rally-scout-1.ogg','extraction-voice-female-rally-1.ogg',
  'rally-heavy-2.ogg','rally-scout-2.ogg','extraction-voice-female-rally-2.ogg']);
 team[2].hp=0;clips.at(-1).ended=false;
 assert.equal(voice.observe({team,finds:[],baseline:false}),false);assert.equal(clips.at(-1).paused,true);
 team[0].hp=0;rally();assert.match(clips.at(-1).url,/rally-scout-3/);
 rally();assert.match(clips.at(-1).url,/rally-scout-4/);
 rally();assert.match(clips.at(-1).url,/rally-scout-1/);
 team[1].hp=0;time+=2000;assert.equal(voice.command('Rally',team),false);
 assert.equal(clips.at(-1).paused,true);
});

test('21 contextual and female voice files are compact Ogg assets',()=>{
 let bytes=0;
 for(const role of ['heavy','female'])for(const cue of ['hold','flee','extract','discovery','danger','loot','channel','blocked','banked',...(role==='female'?['rally-1','rally-2','rally-3']:[])]){
  const path='../assets/audio/extraction-voice-'+role+'-'+cue+'.ogg';
  const clip=readFileSync(new URL(path,import.meta.url));assert.equal(clip.toString('ascii',0,4),'OggS');bytes+=clip.length;
 }
 assert.ok(bytes<200*1024);
});

test('each profile rotates its distinct contextual takes without borrowing another voice',()=>{
 for(const role of ['heavy','scout','female']){
  let time=0;const urls=[];
  const v=createOrderVoice({now:()=>time,roleFor:()=>role,settings:()=>({soundEnabled:true,interfaceVolume:50}),
   makeMedia:url=>{urls.push(url);return {paused:true,ended:true,play(){return Promise.resolve();},pause(){}};}});
  const team=[{id:1,type:'bruiser',hp:100,maxHp:100}];
  for(let i=0;i<3;i++){assert.ok(v.observe({team,context:'discovery',finds:[]}));time+=31000;}
  const files=urls.map(u=>u.split('/').at(-1).split('?')[0]);
  assert.ok(files.every(f=>f.startsWith('extraction-voice-'+role+'-discovery')));
  assert.equal(new Set(files).size,role==='scout'?2:3);
  for(let i=0;i<3;i++){assert.ok(v.command('Extract',team));time+=6000;}
  assert.ok(urls.slice(3).every(u=>u.includes(role+'-extract')));
 }
});

test('new local callouts use rising signals, valuable loot and living teammates only',()=>{
 let time=0;const urls=[],team=[{id:1,type:'bruiser',hp:100,maxHp:100},{id:2,type:'rogue',hp:100,maxHp:100}];
 const v=createOrderVoice({now:()=>time,roleFor:t=>t==='bruiser'?'heavy':'scout',settings:()=>({soundEnabled:true,interfaceVolume:50}),
  makeMedia:url=>{urls.push(url);return {paused:true,ended:true,play(){return Promise.resolve();},pause(){}};}});
 const step=(extra={})=>v.observe({team,finds:[],signals:{},...extra});
 assert.equal(step({baseline:true,signals:{heard:true}}),false);time=30000;
 assert.equal(step({signals:{heard:true}}),false);step();
 assert.ok(step({signals:{heard:true}}));assert.match(urls.at(-1),/heavy-heard-1/);
 time+=30000;assert.equal(step({signals:{heard:true}}),false);
 assert.ok(step({signals:{horde:true},context:'danger'}));assert.match(urls.at(-1),/scout-horde-1/);
 time+=30000;team[1].hp=30;assert.ok(step());assert.match(urls.at(-1),/heavy-injured-1/);
 time+=30000;team[1].hp=0;assert.ok(step({finds:[{value:60}]}));assert.match(urls.at(-1),/heavy-valuable-1/);
 time+=30000;assert.ok(step({signals:{bell:true}}));assert.match(urls.at(-1),/heavy-bell-1/);
 time+=30000;assert.equal(step({signals:{bell:true}}),false);
 team[0].hp=0;assert.equal(step({context:'danger'}),false);
});

test('49 new callouts are compact, distinct and served as Ogg',async()=>{
 const {createStaticDelivery}=await import('../server/static-delivery.js');
 const {createHash}=await import('node:crypto');
 const serve=createStaticDelivery(),hashes=new Set();let bytes=0;
 for(const role of ['heavy','scout','female']){
  const cues=['discovery','heard','horde','valuable','injured','bell','extract'].flatMap(c=>[c+'-1',c+'-2']);
  if(role==='scout')cues.push(...['hold','flee','danger','loot','channel','blocked','banked'].map(c=>c+'-1'));
  for(const cue of cues){
   const path='/assets/audio/extraction-voice-'+role+'-'+cue+'.ogg';
   const expected=readFileSync(new URL('..'+path,import.meta.url));bytes+=expected.length;
   assert.equal(expected.toString('ascii',0,4),'OggS');
   hashes.add(createHash('sha256').update(expected).digest('hex'));
   let status,headers,body;
   await serve({method:'GET',url:path,headers:{}},{writeHead(s,h){status=s;headers=h;},end(b){body=b;}},path);
   assert.equal(status,200);assert.equal(headers['Content-Type'],'audio/ogg');assert.deepEqual(body,expected);
  }
 }
 assert.equal(hashes.size,49);assert.ok(bytes<750*1024,bytes);
});


test('Grim and Warden have complete, compact and distinct voice packs',async()=>{
 const {createStaticDelivery}=await import('../server/static-delivery.js');
 const {createHash}=await import('node:crypto');
 const scripts=JSON.parse(readFileSync(new URL('../docs/voice-lines-en.json',import.meta.url),'utf8'));
 const serve=createStaticDelivery(),hashes=new Set();
 for(const role of ['grim','warden']){
  const cues=Object.keys(scripts[role]);
  assert.equal(cues.length,23);
  for(const cue of ['rally','hold','flee','extract','discovery','danger','loot','channel','blocked','banked','heard','horde','valuable','injured','bell'])assert.ok(cues.some(c=>c.startsWith(cue+'-')));
  let bytes=0,time=0;const urls=[];
  const voice=createOrderVoice({now:()=>time,roleFor:()=>role,settings:()=>({soundEnabled:true,interfaceVolume:25}),
   makeMedia:url=>{urls.push(url);return {paused:true,ended:true,play(){return Promise.resolve()},pause(){}}}});
  const team=[{id:1,type:'bruiser',hp:100}];
  for(let i=0;i<4;i++){assert.ok(voice.command('Rally',team));time+=6000;}
  assert.equal(new Set(urls).size,4);
  for(const cue of cues){
   const path='/assets/audio/extraction-voice-'+role+'-'+cue+'.ogg',data=readFileSync(new URL('..'+path,import.meta.url));bytes+=data.length;
   assert.equal(data.subarray(0,4).toString(),'OggS');hashes.add(createHash('sha256').update(data).digest('hex'));
   let status,headers,body;
   await serve({method:'GET',url:path,headers:{}},{writeHead(s,h){status=s;headers=h},end(b){body=b}},path);
   assert.equal(status,200);assert.equal(headers['Content-Type'],'audio/ogg');assert.deepEqual(body,data);
  }
  assert.ok(bytes<400*1024,bytes);
 }
 assert.equal(hashes.size,46);
});
