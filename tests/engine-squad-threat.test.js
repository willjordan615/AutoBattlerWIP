import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,spawn,makeChassis,stats,chooseTarget,targetScoreDetails,tick} from '../src/simulation.js';

function fixture(size=2){
 const players=[1,size,1,1].map(n=>({hp:100,squad:Array.from({length:n},()=>makeChassis('bruiser'))}));
 const state=spawn(players,ARENAS[0],12345);
 const [u,target,ally]=state.units;
 const solo=state.units.at(-1);
 const score=()=>targetScoreDetails(state,u,target,state.units.slice(1)).features;
 return {state,u,target,ally,solo,score};
}

test('a supported Bruiser now draws opening focus ahead of a comparable solo rival',()=>{
 const {state,u,target,solo,score}=fixture();
 assert.ok(score().threat>targetScoreDetails(state,u,solo).features.threat);
 state.decisionAudit={units:{},interval:2};
 tick(state);
 assert.equal(state.decisionAudit.units[u.id].intentTarget,target.id);
});

test('support scales with live damage and fades away with separation or stasis',()=>{
 const {state,target,ally,score}=fixture();
 const alone=stats(target).damage/30,near=score().threat;
 ally.chassis.mods.damage=1;
 assert.ok(score().threat>near);
 ally.x=target.x;ally.y=target.y+100;
 assert.ok(score().threat<near&&score().threat>alone);
 ally.stasisUntil=1;
 assert.equal(score().threat,alone);
 ally.stasisUntil=0;ally.y=target.y+200;
 assert.equal(score().threat,alone);
 ally.y=target.y+35;ally.hp=0;
 assert.equal(score().threat,alone);
 assert.equal(score().isolation,1);
});

test('support is bounded and in-range isolation and forced targets still apply',()=>{
 const {state,u,target,ally,solo,score}=fixture(3);
 ally.chassis.mods.damage=50;
 assert.equal(score().threat,stats(target).damage/30+20/30);
 u.x=target.x-45;u.y=target.y;
 assert.ok(Math.abs(score().isolation-35/200)<1e-8);
 u.tauntedBy=solo.id;u.tauntedUntil=1;
 assert.equal(chooseTarget(state,u,state.units.slice(1)),solo);
});

test('the last rival team and exploration keep individual threat scoring',()=>{
 const {state,target,score}=fixture();
 state.exploration={};
 assert.equal(score().threat,stats(target).damage/30);
 delete state.exploration;
 for(const e of state.units)if(e.owner>1)e.hp=0;
 assert.equal(score().threat,stats(target).damage/30);
});
