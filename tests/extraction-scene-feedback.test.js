import test from 'node:test';
import assert from 'node:assert/strict';
import {gatePresentation,pressureStatus,sceneFeedback,interactionPoint,activeSearchCue} from '../src/expedition/scene-feedback.js';
import {drawExitChannels,drawGateMarker,drawInteractionCue,drawSearchCue} from '../src/expedition/scene-cues.js';
import {discoveries} from '../src/expedition/field-feedback.js';
import {createFieldAudio} from '../src/expedition/field-audio.js';

test('each exit channel reports only its authoritative duration and reason',()=>{
 const view=gatePresentation({escaped:1,remaining:2,channels:[{id:1,progress:3.2},{id:2,progress:3,blocked:'hit'}]});
 assert.equal(view.text,'Taking damage');assert.equal(view.escaped,1);assert.equal(view.remaining,2);
 assert.equal(view.channels[0].seconds,2);assert.equal(view.channels[0].progress,.64);
 assert.equal(view.channels[1].progress,0);assert.equal(view.channels[1].blocked,'hit');
 assert.equal(gatePresentation({remaining:2,channels:[]}).text,'To Crown Gate');
 assert.equal(gatePresentation({channels:[{id:2,progress:0,blocked:'contested'}]}).text,'Hostiles nearby');
 assert.equal(gatePresentation(null),null);
});
test('pressure labels distinguish visible danger, pressure, audible clues and cover',()=>{
 assert.deepEqual(pressureStatus({gate:{blocked:'moved'},hostile:false}),{kind:'danger',text:'Exit blocked'});
 assert.equal(pressureStatus({hostile:true,concealed:1}).kind,'danger');
 assert.equal(pressureStatus({wave:true,dusk:true}).text,'Dusk wave');
 assert.equal(pressureStatus({heard:true}).kind,'watch');
 assert.equal(pressureStatus({concealed:1}).kind,'cover');
 assert.equal(pressureStatus({}).kind,'quiet');
});
test('announcements are edge-triggered, prioritize confirmed escapes and suppress reconnect replay',()=>{
 const track=sceneFeedback(),base={runId:'r1',risk:{escaped:0,secured:0},now:0};
 const observe=(now,extra={})=>track.receive({...base,now,...extra});
 assert.equal(observe(0,{baseline:true,hostile:true}),null);
 assert.equal(observe(100,{hostile:true}),null);
 assert.equal(observe(200),null);
 assert.equal(observe(500,{hostile:true}).kind,'danger');
 assert.equal(observe(600,{hostile:false}),null);
 assert.equal(observe(700,{hostile:true}),null);
 assert.equal(observe(1500,{gate:{running:1}}).kind,'channel');
 assert.equal(observe(1900,{gate:{blocked:'hit'}}).detail,'Taking damage');
 assert.equal(observe(2000,{gate:{blocked:'hit'}}),null);
 const bank=observe(3000,{risk:{escaped:1,secured:40},done:true});
 assert.equal(bank.kind,'banked');assert.equal(bank.title,'+40 Crowns secured');
 assert.equal(observe(3100,{risk:{escaped:1,secured:40},done:true}),null);
 assert.equal(observe(3200,{baseline:true,risk:{escaped:2,secured:80},done:true}),null);
 assert.equal(observe(3300,{runId:'r2',hostile:true}),null);
 assert.equal(observe(3500,{runId:'r2',discovery:{name:'Lost caravan',kind:'cart'}}).title,'Lost caravan');
});
test('all entrances may reveal a discovery; hidden sites require actual sight',()=>{
 const d=discoveries(),site={id:30};
 assert.equal(d.update([site],[{x:0,y:0}],()=>[{x:10000,y:0},{x:10,y:0}],()=>false),null);
 assert.equal(d.update([site],[{x:0,y:0}],()=>[{x:10000,y:0},{x:10,y:0}],()=>true),site);
 assert.equal(d.update([site],[{x:0,y:0}],()=>[{x:10,y:0}],()=>true),null);
});
test('interaction highlights real doors and current local search workers only',()=>{
 const lead={id:1,x:400,y:400,activity:'Searching'},site={name:'Mill',plan:{lot:1}};
 const p=interactionPoint({label:'Enter',site},lead,()=>[2,3],id=>({x:id*400,y:400}));
 assert.deepEqual(p.point,{x:600,y:400});assert.equal(p.kind,'door');
 assert.equal(interactionPoint({label:'Leave',site},lead,()=>[2],()=>({x:0,y:0})),null);
 assert.equal(interactionPoint({label:'Stop loot',site},lead,()=>[2],()=>({x:0,y:0})),null);
 assert.equal(interactionPoint({label:'Searched',site:{name:'Camp',outdoor:true},spent:true},lead,()=>[2],()=>({x:400,y:400})).kind,'spent');
 const cache={center:{x:430,y:400},search:{start:10},type:'Chest'};
 assert.equal(activeSearchCue([cache],[{...lead,activity:'Travelling'}],lead,11),null);
 assert.equal(activeSearchCue([cache],[lead],lead,11).progress,1/3);
 assert.equal(activeSearchCue([cache],[lead],lead,20).progress,1);
});
test('world cues draw only on-screen, own channel positions, and no permanent clutter',()=>{
 const calls=[],g={save(){},restore(){},setTransform(){},beginPath(){},ellipse(){calls.push('ellipse')},stroke(){},fill(){},arc(){calls.push('arc')},roundRect(){},fillRect(){},measureText(t){return {width:t.length*6}},fillText(t){calls.push(t)}};
 const rect={left:0,right:200,top:0,bottom:200},project=p=>p;
 drawExitChannels(g,{channels:[{id:1,progress:.5,seconds:3},{id:2,progress:0,blocked:'hit'},{id:3,progress:.9,seconds:1}]},[{id:1,x:50,y:50},{id:2,x:500,y:500}],project,rect,1,1);
 assert.deepEqual(calls,['arc','arc','3s']);
 drawInteractionCue(g,{point:{x:300,y:300},label:'Enter',kind:'door'},project,rect,1);
 drawSearchCue(g,null,project,rect,1);
 assert.equal(calls.length,3);
 drawGateMarker(g,{text:'Exit 3s'}, {x:100,y:100},rect,1);
 assert.equal(calls.at(-1),'Exit 3s');
});
test('context cues take precedence, can play on tactical map and final bank confirmation is bounded',async()=>{
 let hidden=false;const sources=[];
 const ctx={state:'running',destination:{},resume:async()=>{},createGain:()=>({gain:{value:0},connect(){}}),createBufferSource(){const s={connect(){},disconnect(){},start(){},stop(){this.stopped=true}};sources.push(s);return s}};
 const a=createFieldAudio({settings:()=>({soundEnabled:true,combatVolume:40}),hidden:()=>hidden,makeContext:()=>ctx,getClip:async n=>n});
 a.sync({active:true,zoomed:true});a.unlock();await Promise.resolve();await Promise.resolve();
 a.sync({active:true,zoomed:true,cue:'grass'});a.sync({active:true,zoomed:true,context:'danger'});
 assert.equal(sources[1].stopped,true);
 a.sync({active:true,zoomed:true,cue:'door'});assert.equal(sources.at(-1).buffer,'danger');
 a.sync({active:true,zoomed:false,context:'blocked'});assert.equal(sources.at(-1).buffer,'blocked');
 a.finish('banked');assert.equal(sources[0].stopped,true);assert.equal(sources.at(-1).buffer,'banked');
 hidden=true;a.visibility();assert.equal(sources.at(-1).stopped,true);
});
