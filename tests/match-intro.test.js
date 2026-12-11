import test from 'node:test';
import assert from 'node:assert/strict';
import {introFrame,MATCH_INTRO_MS,INTRO_ESTABLISH_MS,INTRO_ACTOR_MS,INTRO_SUMMON_MS} from '../src/match-intro-timing.js';
test('opening reveals one fighter at a time and settles before the deadline',()=>{
 assert.equal(introFrame(0).actors.filter(a=>a.visible).length,0);
 for(let seat=0;seat<4;seat++){
  const start=INTRO_ESTABLISH_MS+seat*INTRO_ACTOR_MS;
  const first=introFrame(start);
  assert.equal(first.actors.filter(a=>a.visible).length,seat+1);
  assert.equal(first.actors[seat].summon,0);
  assert.equal(introFrame(start+INTRO_SUMMON_MS).actors[seat].emote,0);
  assert.equal(introFrame(start+INTRO_ACTOR_MS-1).actors[seat].emote,null);
 }
 assert.equal(introFrame(MATCH_INTRO_MS-1).complete,false);
 assert.equal(introFrame(MATCH_INTRO_MS).settle,1);
 assert.equal(introFrame(MATCH_INTRO_MS).complete,true);
});
test('reduced motion shows all players without camera motion, summons or emotes',()=>{
 const f=introFrame(0,true);
 assert.equal(f.index,-1);assert.equal(f.actors.filter(a=>a.visible).length,4);
 assert.ok(f.actors.every(a=>a.summon===null&&a.emote===null));
});
