import test from 'node:test';import assert from 'node:assert/strict';
import {startCombatLog,recordCombatEvent,collectCombatCues,completedCombatLog,ROUND_EVENT_LIMIT} from '../src/engine/combat-log.js';
import {createCombatLogArchive,LOG_TTL} from '../server/combat-log-archive.js';
import {formatCombatLog} from '../src/browser/combat-log-view.js';
test('log preserves identities, explicit evades and coalesces periodic effects',()=>{
 const b={round:2,time:.2,units:[{id:0,owner:0,type:'bruiser'},{id:100,owner:1,type:'rogue'}],visualEvents:[]};startCombatLog(b);
 recordCombatEvent(b,'hit',0,100,null,7,{bonus:{precision:2}});recordCombatEvent(b,'evade',0,100);
 b.visualEvents=[{kind:'moduleCue',cue:'castUtility',phase:'windup',ability:'hook',sourceId:0,targetId:100},{kind:'heal',ability:'regen',targetId:0,value:.2}];collectCombatCues(b);b.time=.4;b.visualEvents=[{kind:'heal',ability:'regen',targetId:0,value:.3}];collectCombatCues(b);
 const l=completedCombatLog(b);assert.equal(l.events.find(e=>e.kind==='heal').value,.5);assert.equal(l.events.find(e=>e.kind==='heal').count,2);
 assert.ok(formatCombatLog(l).some(s=>s.includes('evades')));assert.ok(!formatCombatLog(l).some(s=>s.includes('begins Hook')));assert.ok(formatCombatLog(l,'verbose').some(s=>s.includes('Precision 2')));
 for(let i=0;i<ROUND_EVENT_LIMIT+5;i++)recordCombatEvent(b,'hit',0,100,null,1);
 assert.equal(completedCombatLog(b).events.length,ROUND_EVENT_LIMIT);assert.ok(b.combatLog.dropped>0);
});
test('completed logs expire at one hour; only match participants can read; oldest evicted at cap',()=>{
 let now=1000;const a=createCombatLogArchive({now:()=>now,maxRounds:2});const l={round:1,events:[],fighters:[]};a.add('match1',['one'],l);
 assert.ok(a.read('one','match1',1));assert.equal(a.read('other','match1',1),null);assert.equal(a.list('other').rounds.length,0);
 a.add('match2',['one'],l);a.add('match3',['one'],l);assert.equal(a.read('one','match1',1),null);
 now+=LOG_TTL;assert.equal(a.list('one').rounds.length,0);assert.equal(a.read('one','match3',1),null);
});
