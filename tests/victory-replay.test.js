import test from 'node:test';
import assert from 'node:assert/strict';
import {createFinishBuffer,replayCamera,replayFrame,victoryHop,pairVictoryHighFives} from '../src/browser/victory-replay.js';
test('every round records a bounded final sequence, using actual placement winner',()=>{
 const b=createFinishBuffer();b.reset({round:1,players:[{hp:100},{hp:100}]});
 const battle={tick:0,time:0,units:[{id:0,owner:0,x:100,y:120,hp:10},{id:100,owner:1,x:150,y:120,hp:2}],zones:[],projectiles:[]};
 for(let i=0;i<=60;i++){battle.tick=i;battle.time=i/30;if(i===60)battle.units[1].hp=0;b.capture(battle,[],[],i===60);}
 assert.equal(b.read({remaining:[100,97],time:2}),null);
 assert.equal(b.read({ranking:[0,1],remaining:[100,97],time:3}),null);
 const result={ranking:[0,1],remaining:[100,97],time:2};
 const seq=b.read(result);
 assert.equal(seq.winner,0);assert.ok(seq.frames.length<=18);assert.ok(seq.duration>900&&seq.duration<=1200.001);assert.equal(seq.hold,950);
 assert.equal(seq.frames[0].battle.units[1].hp,2);assert.equal(seq.frames.at(-1).battle.units[1].hp,0);
 battle.units[0].x=999;assert.equal(seq.frames.at(-1).battle.units[0].x,100);
 assert.equal(replayFrame(seq,0),seq.frames[0]);assert.equal(replayFrame(seq,seq.duration+1),seq.frames.at(-1));
 const final=b.read(result,{matchFinal:true});assert.ok(final.duration>seq.duration);
 const short=b.read(result,{budget:1300});assert.ok(short.duration+short.hold<=1300.001);
 assert.equal(b.read(result,{budget:100}),null);
 const reduced=b.read(result,{reducedMotion:true});assert.equal(reduced.duration,0);assert.equal(reduced.hold,650);
 const timeout=b.read({...result,ranking:[1,0]});assert.equal(timeout.winner,1);assert.equal(timeout.celebrate,false);
});
test('camera keeps arena coverage at edges and hop ends cleanly',()=>{
 for(const x of [0,360,720])for(const y of [-96,260,520]){
  const c=replayCamera({x,y,spreadX:0,spreadY:0},1,96);
  assert.ok(c.zoom>1&&c.zoom<=1.55);assert.ok(c.left>=0&&c.left+720/c.zoom<=720+1e-8);assert.ok(c.top>=-96&&c.top+616/c.zoom<=520+1e-8);
 }
 assert.equal(victoryHop(0,0),0);assert.ok(victoryHop(0,150)>0);assert.equal(victoryHop(0,1000),0);
});

test('nearby winning allies pair once, face each other and never move',async()=>{
 const {highFiveHandPoint}=await import('../src/standee-renderer.js');
 const a={id:0,owner:0,type:'bruiser',x:100,y:100,hp:10,r:15},b={id:1,owner:0,type:'rogue',x:144,y:100,hp:10,r:11},c={id:2,owner:0,type:'ranged',x:186,y:100,hp:10,r:11},foe={...b,id:100,owner:1},dead={...b,id:3,hp:0};
 const units=[a,b,c,foe,dead],before=structuredClone(units);
 const pairs=pairVictoryHighFives(units,0,highFiveHandPoint);
 assert.equal(pairs.size,2);for(const [id,p] of pairs){assert.equal(pairs.get(p.partner).partner,id);assert.ok(id<3);assert.ok(p.facing===0||p.facing===Math.PI);}
 assert.deepEqual(units,before);
 assert.equal(pairVictoryHighFives([a,{...b,x:180}],0,highFiveHandPoint).size,0);
 assert.equal(pairVictoryHighFives([a,b],0,highFiveHandPoint,[{x:113,y:85,w:5,h:30}]).size,0);
 assert.equal(pairVictoryHighFives([a,foe,dead],0,highFiveHandPoint).size,0);
});
