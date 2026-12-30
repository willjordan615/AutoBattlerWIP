import test from 'node:test';
import assert from 'node:assert/strict';
import {createExtractionCombatAudio,localCombatEvents} from '../src/expedition/combat-audio.js';
import {createOrderVoice} from '../src/expedition/order-voice.js';
const own={id:1,owner:0,hp:20,x:1000,y:1000}, visible={id:2,owner:1,hp:10,x:1200,y:1000};
const attack={kind:'attackRelease',type:'bruiser',sourceId:1,targetId:2,x:1000,y:1000,eventSeq:1};
test('local combat reuses semantic events, limits range and never locates an unseen actor',()=>{
 const hidden={...attack,sourceId:99,targetId:98,eventSeq:2,x:1100};
 const far={...attack,x:5000,eventSeq:3};
 const miss={...attack,kind:'attackMiss',sourceId:2,type:'ranged',eventSeq:4,x:1200};
 const dot={...attack,kind:'dotDamage',eventSeq:5};
 const heard=localCombatEvents([attack,hidden,far,miss,dot],[own,visible],own);
 assert.deepEqual(heard.map(e=>e.eventSeq),[1,4]);
 assert.equal(heard[0].x,360);assert.ok(heard[1].x>360);
 assert.deepEqual(localCombatEvents([attack],[own],null),[]);
});
test('snapshot audio skips baseline, duplicates, hidden and finished battles',()=>{
 let hidden=false;const batches=[],calls=[];
 const manager={configure:p=>calls.push(p),stop:()=>calls.push('stop'),unlock:()=>calls.push('unlock'),play:c=>calls.push(c),visibility:v=>calls.push(v),events:e=>batches.push(e)};
 const audio=createExtractionCombatAudio({manager,hidden:()=>hidden,settings:()=>({soundEnabled:true,combatVolume:30,interfaceVolume:25})});
 const frame=(tick,events,more={})=>audio.receive({runId:'A',tick,units:[own,visible],events,...more});
 const next=n=>({...attack,eventSeq:n});
 frame(1,[attack],{baseline:true});frame(2,[attack,next(2)]);frame(2,[attack,next(2)]);
 frame(3,[next(2),next(3)]);hidden=true;frame(4,[next(4)]);hidden=false;frame(5,[next(4),next(5)]);
 frame(6,[next(6)],{done:true});frame(1,[next(1)],{runId:'B'});frame(2,[next(2)],{runId:'B'});
 assert.deepEqual(batches.map(b=>b.map(e=>e.eventSeq)),[[2],[3],[5],[2]]);
 audio.unlock();audio.confirm();audio.visibility(true);audio.clear();
 assert.ok(calls.includes('unlock')&&calls.includes('confirm')&&calls.includes(true));
 assert.equal(calls[0].interfaceVolume,50);assert.ok(calls[0].combatVolume>50&&calls[0].combatVolume<55);
});
test('shared squad speech cooldown covers automatic and explicit callouts',()=>{
 let time=0;const clips=[];
 const voice=createOrderVoice({now:()=>time,roleFor:t=>t==='bruiser'?'heavy':'scout',settings:()=>({soundEnabled:true,interfaceVolume:25}),
  makeMedia:url=>{const c={url,paused:false,ended:false,play(){return Promise.resolve()},pause(){this.paused=true}};clips.push(c);return c;}});
 const team=[{...own,type:'bruiser'},{...visible,owner:0,type:'rogue'}];
 assert.ok(voice.observe({team,context:'danger'}));time=100;
 assert.equal(voice.command('Regroup',team),false);assert.equal(clips[0].paused,false);
 time=5500;clips[0].ended=true;assert.ok(voice.command('Regroup',team));assert.match(clips[1].url,/rally-scout/);
 assert.equal(voice.command('Hold',team),false);
 time=11000;clips[1].ended=true;assert.ok(voice.command('Avoid',team));assert.match(clips[2].url,/heavy-flee/);
 time=16500;clips[2].ended=true;assert.ok(voice.command('Loot',team));assert.match(clips[3].url,/rally-scout/);
 assert.equal(clips[3].volume,.365);assert.equal(clips[3].playbackRate,.90);
});
test('a blocked native voice requests the nonverbal fallback once',async()=>{
 let fallback=0;
 const v=createOrderVoice({settings:()=>({soundEnabled:true,interfaceVolume:25}),roleFor:()=> 'heavy',
  onCommandFailure:()=>fallback++,makeMedia:()=>({paused:false,ended:false,pause(){},play:()=>Promise.reject(Error('blocked'))})});
 assert.ok(v.command('Hold',[{...own,type:'bruiser'}]));await Promise.resolve();
 assert.equal(fallback,1);
});
