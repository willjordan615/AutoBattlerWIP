import test from 'node:test';import assert from 'node:assert/strict';import {introFrame,MATCH_INTRO_MS,INTRO_BANNER_MS,INTRO_ACTOR_MS,INTRO_SWEEP_MS,INTRO_SUMMON_MS} from '../src/match-intro-timing.js';
test('host banner precedes individual summons, entrances, and settling',()=>{
 assert.equal(introFrame(500).banner,1);assert.equal(introFrame(500).actors.filter(a=>a.visible).length,0);
 for(let i=0;i<4;i++){const t=INTRO_BANNER_MS+i*INTRO_ACTOR_MS;assert.equal(introFrame(t).index,i);assert.equal(introFrame(t).actors.filter(a=>a.visible).length,i);const a=introFrame(t+INTRO_SWEEP_MS+100);assert.equal(a.actors.filter(x=>x.visible).length,i+1);assert.ok(a.actors[i].summon>0);assert.ok(introFrame(t+INTRO_SWEEP_MS+INTRO_SUMMON_MS+100).actors[i].emote>0);}
 assert.equal(introFrame(MATCH_INTRO_MS).complete,true);assert.equal(introFrame(MATCH_INTRO_MS).settle,1);assert.equal(introFrame(500,true).actors.filter(a=>a.visible).length,4);
});
