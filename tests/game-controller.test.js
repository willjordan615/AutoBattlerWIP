import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {createGameDraftController} from '../src/game/draft-controller.js';
import {createGameFrameLoop} from '../src/game/frame-loop.js';
import {createGameViewportLayout} from '../src/game/viewport-layout.js';

test('feature composition is lazy and complete',async()=>{
 const root=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');
 const guarded=new Proxy({}, {get(_target,key){throw Error('Eager context read: '+String(key));},set(_target,key){throw Error('Eager context write: '+String(key));}});
 const provided=new Set([...root.matchAll(/\bget\s+([\w$]+)\(\)|\bgame\.([\w$]+)\s*=(?!=)/g)].map(m=>m[1]||m[2]));
 const source=[];
 for(const file of readdirSync(new URL('../src/game/',import.meta.url)).filter(p=>p.endsWith('.js'))){
  const url=new URL('../src/game/'+file,import.meta.url),body=readFileSync(url,'utf8');
  const module=await import(url.href),factory=Object.keys(module).find(n=>n.startsWith('createGame'));
  assert.ok(factory,file);const methods=module[factory](guarded);
  assert.match(root,new RegExp('Object\\.assign\\(game,'+factory+'\\(game\\)\\)'),file);
  for(const [name,fn] of Object.entries(methods)){assert.equal(typeof fn,'function',file+': '+name);assert.ok(!provided.has(name),'duplicate context member: '+name);provided.add(name);}
  source.push([file,body]);
 }
 for(const [file,body] of source)for(const [,name] of body.matchAll(/\bgame\.([\w$]+)/g))assert.ok(provided.has(name),file+': unresolved live context member '+name);
});
test('draft staging uses the current authoritative revision and selection',()=>{
 const staged=[],controls={slot:{value:'2'},passiveSlot:{value:'1'}};
 const game={view:'draft',pendingDraft:null,localSeat:1,onlineState:{turn:1,revision:7},match:{draft:{pool:[{uid:'card'}]}},chosen:'card',$:id=>controls[id],online:{stageDraft:(value,revision)=>staged.push({value,revision})}};
 const draft=createGameDraftController(game);
 draft.stageHighlighted();assert.deepEqual(game.draftAssignment,{uid:'card',slot:2,passiveSlot:1});
 assert.deepEqual(staged,[{value:game.draftAssignment,revision:7}]);
 game.onlineState={turn:0,revision:8};draft.stageHighlighted();assert.equal(staged.length,1);
 game.onlineState={turn:1,revision:9};game.chosen='skip';draft.stageHighlighted();
 assert.equal(game.draftAssignment,null);assert.deepEqual(staged.at(-1),{value:null,revision:9});
});
test('frame stepping cannot advance menu, finished replay or finale',()=>{
 const game={view:'mode'};const frames=createGameFrameLoop(game);
 frames.step();assert.equal(frames.entranceElapsed(),null);
 game.view='fight';game.replayDone=true;frames.step();
 game.replayDone=false;game.finale={};frames.step();
});
test('draft alignment does not re-scroll repeated selections and cancels stale phase callbacks',()=>{
 const callbacks=[],scrolls=[],priorRAF=globalThis.requestAnimationFrame,priorWindow=globalThis.window;
 globalThis.requestAnimationFrame=fn=>{callbacks.push(fn);return callbacks.length;};
 globalThis.window={innerHeight:600};
 const hud={getBoundingClientRect:()=>({top:0}),scrollIntoView:()=>scrolls.push('hud')},decision={scrollTop:42,getBoundingClientRect:()=>({bottom:400}),scrollIntoView:()=>scrolls.push('decision')};
 const game={view:'draft',match:{seed:5,round:1},draftScrollKey:null,$:id=>id==='gameHud'?hud:decision};
 try{
  const layout=createGameViewportLayout(game);layout.alignNewDraft();layout.alignNewDraft();assert.equal(callbacks.length,1);
  callbacks.shift()();assert.equal(decision.scrollTop,0);assert.deepEqual(scrolls,[]);
  decision.scrollTop=80;layout.alignNewDraft();assert.equal(callbacks.length,0);
  game.match.round=2;layout.alignNewDraft();game.view='fight';callbacks.shift()();
  assert.equal(decision.scrollTop,80);assert.deepEqual(scrolls,[]);
 }finally{if(priorRAF===undefined)delete globalThis.requestAnimationFrame;else globalThis.requestAnimationFrame=priorRAF;if(priorWindow===undefined)delete globalThis.window;else globalThis.window=priorWindow;}
});
