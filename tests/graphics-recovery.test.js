import test from 'node:test';
import assert from 'node:assert/strict';
import {createArenaRecovery} from '../src/game/graphics-lifecycle.js';

function fixture(){
 let time=0,writes=0,lost=false;
 const calls=[],canvas={get width(){return 720;},set width(value){assert.equal(value,720);writes++;}};
 const state={tick:42},particles={active:[1]};
 const game={canvas,ctx:{isContextLost:()=>lost},prewarmer:{stop:()=>calls.push('stop')},warmKey:'old',standees:{trim:level=>calls.push(level)},portraitCamera:{invalidate:()=>calls.push('camera')},battle:state,particles};
 const recovery=createArenaRecovery(game,{now:()=>time});
 return {game,recovery,calls,advance:ms=>time+=ms,setLost:value=>lost=value,writes:()=>writes,state,particles};
}

test('long mobile suspension discards stale raster caches once, without resetting battle or particles',()=>{
 const f=fixture();
 f.recovery.suspend();f.advance(6000);f.recovery.suspend();f.advance(5000);
 assert.equal(f.recovery.resume({hidden:true}),false);
 assert.equal(f.recovery.resume(),true);
 assert.deepEqual(f.calls,['stop','pressure','camera']);
 assert.equal(f.writes(),1);assert.equal(f.game.warmKey,'');
 assert.equal(f.game.battle,f.state);assert.equal(f.game.particles,f.particles);
 assert.equal(f.recovery.resume(),false);assert.equal(f.writes(),1);
});

test('brief tab switch retains warm graphics',()=>{
 const f=fixture();f.recovery.suspend();f.advance(3000);
 assert.equal(f.recovery.resume(),false);assert.deepEqual(f.calls,[]);assert.equal(f.writes(),0);
});

test('context restoration while hidden is deferred and lost contexts are not rebuilt prematurely',()=>{
 const f=fixture();f.recovery.lost();f.setLost(true);
 assert.equal(f.recovery.resume(),false);assert.equal(f.writes(),0);
 f.setLost(false);assert.equal(f.recovery.resume({hidden:true,force:true}),false);
 assert.equal(f.recovery.resume(),true);assert.equal(f.writes(),1);
});

test('explicit restoration also recovers without a visibility transition',()=>{
 const f=fixture();
 assert.equal(f.recovery.resume({force:true}),true);
 assert.equal(f.writes(),1);
});
