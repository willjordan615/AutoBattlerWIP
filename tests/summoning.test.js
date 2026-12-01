import test from 'node:test';
import assert from 'node:assert/strict';
import {summonPose,drawSummonGround,drawSummonMotes,summonWarmTasks,SUMMON_DURATION} from '../src/browser/summoning.js';
test('summoning is short, bounded, and never fully hides a fighter',()=>{
 const first=summonPose(0),middle=summonPose(.15);
 assert.equal(SUMMON_DURATION,.35);assert.ok(first.opacity>=.35&&first.opacity<1);assert.ok(middle.opacity>first.opacity);assert.ok(middle.glow<first.glow);
 assert.equal(summonPose(.30).opacity,1);assert.equal(summonPose(.35),null);assert.equal(summonPose(30),null);
 assert.equal(summonPose(0,{saver:true}).motes,0);
 const reduced=summonPose(.05,{reducedMotion:true});assert.equal(reduced.motes,0);assert.equal(reduced.glow,0);assert.equal(summonPose(.12,{reducedMotion:true}),null);
});
test('bounded deterministic motes and team glow do not mutate fighters',()=>{
 const calls=[],ctx=new Proxy({}, {get:(o,k)=>o[k]??((...args)=>calls.push([k,...args]))});
 const p=Object.freeze({id:1,x:100,y:100,r:12,color:'#64b3ff'}),pose=summonPose(.15);
 drawSummonMotes(ctx,p,pose);assert.equal(calls.filter(c=>c[0]==='arc').length,3);
 const before=calls.length;drawSummonMotes(ctx,p,summonPose(.15,{saver:true}));assert.equal(calls.length,before);
 const battle=Object.freeze({units:Object.freeze([Object.freeze({...p,owner:0,hp:10})]),arena:Object.freeze({obstacles:[]})});
 drawSummonGround(ctx,battle,['#64b3ff'],pose);assert.equal(battle.units[0].x,100);
 assert.equal(summonWarmTasks(['#64b3ff','#f58086','#f4d16f','#d3a2ff']).length,4);
});
