import test from 'node:test';
import assert from 'node:assert/strict';
import {createQuickPlay} from '../server/quick-play.js';
function fixture(){let time=1000;const q=createQuickPlay({now:()=>time});const h=q.join('bruiser',{id:'h'});return {q,h,advance:n=>{time+=n;q.get(h.token,undefined,'h');}};}
test('support window opens after 30s; second admission waits 15s after first',()=>{
 const {q,advance}=fixture();advance(29999);assert.equal(q.supportWindow(),null);advance(1);const {ticket}=q.supportWindow();
 assert.equal(q.supportEligibility(ticket,'a').status,'join');
 const a=q.join('rogue',{id:'a',agent:true},null,false,null,ticket);q.ready(a.token,{ready:true},'a');
 assert.equal(q.supportEligibility(ticket,'b').status,'wait');advance(14999);assert.equal(q.supportEligibility(ticket,'b').status,'wait');advance(1);
 assert.equal(q.supportEligibility(ticket,'b').status,'join');q.join('ranged',{id:'b',agent:true},null,false,null,ticket);assert.equal(q.supportEligibility(ticket,'c').status,'closed');
});
test('human departure drops support seats instead of creating an agent-only match',()=>{
 const {q,h,advance}=fixture();advance(30000);const {ticket}=q.supportWindow();const a=q.join('rogue',{id:'a',agent:true},null,false,null,ticket);q.ready(a.token,{ready:true},'a');q.leave(h.token,'h');assert.equal(q.counts().queued,0);assert.equal(q.activeAgentCount(),0);assert.equal(q.supportEligibility(ticket,'b').status,'closed');
});
test('another human closes outstanding ticket without admitting another support agent',()=>{
 const {q,advance}=fixture();advance(30000);const {ticket}=q.supportWindow();q.join('rogue',{id:'a',agent:true},null,false,null,ticket);q.join('ranged',{id:'h2'});assert.equal(q.supportEligibility(ticket,'b').status,'closed');assert.equal(q.counts().queued,3);
});

test('simultaneous eligibility checks cannot turn second admission into a fatal rejection',()=>{
 const {q,advance}=fixture();advance(30000);const {ticket}=q.supportWindow();
 assert.equal(q.supportEligibility(ticket,'a').status,'join');
 assert.equal(q.supportEligibility(ticket,'b').status,'join');
 q.join('rogue',{id:'a',agent:true},null,false,null,ticket);
 const delayed=q.join('ranged',{id:'b',agent:true},null,false,null,ticket);
 assert.equal(delayed.status,'wait');assert.equal(delayed.nextAt-delayed.serverNow,15000);assert.equal(q.activeAgentCount(),1);
 advance(15000);assert.equal(q.join('ranged',{id:'b',agent:true},null,false,null,ticket).status,'queued');assert.equal(q.activeAgentCount(),2);
});
