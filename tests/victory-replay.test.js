import test from 'node:test';
import assert from 'node:assert/strict';
import {couldFinishMatch,createFinishBuffer,replayCamera,replayFrame,victoryHop} from '../src/browser/victory-replay.js';
test('record only rounds that could decide the match',()=>{
 assert.equal(couldFinishMatch({round:1,players:[{hp:100},{hp:100}]}),false);
 assert.equal(couldFinishMatch({round:5,players:[{hp:100},{hp:1}]}),true);
});
test('bounded final replay preserves recorded snapshots and requires confirmed final result',()=>{
 const b=createFinishBuffer();b.reset({round:5,players:[{hp:100},{hp:1}]});
 const battle={tick:0,time:0,units:[{id:0,owner:0,x:100,y:120,hp:10},{id:100,owner:1,x:150,y:120,hp:2}],zones:[],projectiles:[]};
 for(let i=0;i<=60;i++){battle.tick=i;battle.time=i/30;if(i===60)battle.units[1].hp=0;b.capture(battle,[],[],i===60);}
 assert.equal(b.read({remaining:[100,1],time:2}),null);
 assert.equal(b.read({remaining:[100,0],time:3}),null);
 const seq=b.read({remaining:[100,0],time:2});
 assert.equal(seq.winner,0);assert.ok(seq.frames.length<=18);assert.ok(seq.duration>1000);
 assert.equal(seq.frames[0].battle.units[1].hp,2);assert.equal(seq.frames.at(-1).battle.units[1].hp,0);
 battle.units[0].x=999;assert.equal(seq.frames.at(-1).battle.units[0].x,100);
 assert.equal(replayFrame(seq,0),seq.frames[0]);assert.equal(replayFrame(seq,seq.duration+1),seq.frames.at(-1));
});
test('camera keeps arena coverage at edges and hop ends cleanly',()=>{
 for(const x of [0,360,720])for(const y of [-96,260,520]){
  const c=replayCamera({x,y,spreadX:0,spreadY:0},1,96);
  assert.ok(c.zoom>1&&c.zoom<=1.55);assert.ok(c.left>=0&&c.left+720/c.zoom<=720+1e-8);assert.ok(c.top>=-96&&c.top+616/c.zoom<=520+1e-8);
 }
 assert.equal(victoryHop(0,0),0);assert.ok(victoryHop(0,150)>0);assert.equal(victoryHop(0,1000),0);
});
