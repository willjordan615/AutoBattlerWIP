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
 assert.equal(voice.play('bruiser'),true);assert.match(clips[0].url,/rally-heavy-1\.ogg/);assert.equal(clips[0].volume,.2125);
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
