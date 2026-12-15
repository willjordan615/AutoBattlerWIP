import test from 'node:test';
import assert from 'node:assert/strict';
import {CAST_KEYS} from '../src/engine/cast-definitions.js';
import {drawCastCue,drawCastStates,drawCastGround,castCueDuration} from '../src/browser/vfx-cast-utilities.js';
import {createAnimationMotion} from '../src/browser/animation-motion.js';
import {armoryMotionPose} from '../src/character-motion.js';
function canvas(){let depth=0,draws=0;const ctx=new Proxy({}, {get(o,k){if(k==='save')return ()=>depth++;if(k==='restore')return ()=>{assert.ok(depth>0);depth--;};if(k==='stroke'||k==='fill'||k==='fillText')return ()=>draws++;return (...args)=>{for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a),k);};},set(){return true;}});return {ctx,check(){assert.equal(depth,0);assert.ok(draws>0);}};}
test('all cast cue phases render finite balanced Canvas paths',()=>{for(const ability of CAST_KEYS)for(const phase of ['windup','release','fizzle',...(ability==='summon'?['summoned','expire']:[])])for(const animate of [true,false]){
 const c=canvas(),units=[{id:1,x:50,y:100,hp:20,cast:{key:ability}},{id:2,x:110,y:130,hp:20}];
 const e={ability,phase,x:50,y:100,toX:110,toY:130,sourceId:1,targetId:2,owner:0,castSeconds:.15};assert.ok(castCueDuration(e)>0);
 drawCastCue(c.ctx,e,.35,{time:1,units},false,animate);if(ability!=='hook'||phase!=='release')c.check();
}});
test('status cues are derived from authoritative live lifetimes',()=>{const c=canvas();drawCastStates(c.ctx,{time:1,units:[{id:1,hp:1,x:50,y:70,owner:0,stasisUntil:2,hexUntil:2,suppressedUntil:2,spellMorphTier:1,spellMorphUntil:2,echoUntil:2,tether:{targetId:2,until:2}},{id:2,hp:1,x:120,y:90}]},false,true);c.check();});
test('cast pose uses shared clip and never overrides actual attack',()=>{const cast={key:'hook',phase:'windup',born:1,until:1.3},p={type:'bruiser',visualCast:cast};const pose=armoryMotionPose(p,1.15,true);assert.ok(pose);assert.deepEqual(armoryMotionPose({...p,attackPhase:'windup',attackDuration:.2,attackElapsed:.1},1.15,true),armoryMotionPose({...p,visualCast:undefined,attackPhase:'windup',attackDuration:.2,attackElapsed:.1},1.15,true));});
test('motion decorator clears canceled windup and preserves real release',()=>{const m=createAnimationMotion(),u={id:1,type:'bruiser',hp:20,x:50,y:70,cast:{key:'hook',until:1.2}},b={time:1,tick:30,units:[u],visualEvents:[]};assert.equal(m.decorate(b).units[0].visualCast.phase,'windup');assert.equal(m.decorate({...b,time:1.1,units:[{...u,cast:null}]}).units[0].visualCast,undefined);assert.equal(m.decorate({...b,time:1.2,units:[{...u,cast:null}],visualEvents:[{kind:'moduleCue',cue:'castUtility',phase:'release',sourceId:1,ability:'hook'}]}).units[0].visualCast.phase,'recovery');});

test('quake retains an exact ground cue until authoritative expiry',()=>{const c=canvas();drawCastGround(c.ctx,{time:1,zones:[{x:100,y:100,radius:54,spellKey:'quake',until:2}]},true);c.check();});

import {drawMovementEffects} from '../src/browser/effects-renderer.js';
test('exchange ground trails restore canvas alpha before drawing miniatures',()=>{
 const stack=[],ctx=new Proxy({globalAlpha:1},{get(o,k){if(k==='save')return ()=>stack.push(o.globalAlpha);if(k==='restore')return ()=>{o.globalAlpha=stack.pop();};if(k in o)return o[k];return ()=>undefined;}});
 drawMovementEffects({ctx,battle:{time:1,units:[]},effects:[{kind:'mobility',ability:'exchange',owner:0,sourceId:1,x:50,y:50,toX:100,toY:100,born:.9,duration:.3}],standeeActive:false,COLORS:['#abcdef']});
 assert.equal(ctx.globalAlpha,1);assert.equal(stack.length,0);
});
