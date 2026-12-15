import test from 'node:test';
import assert from 'node:assert/strict';
import {createSupportSessions,SUPPORT_SESSION} from '../server/agent-support-session.js';
import {createQuickPlay} from '../server/quick-play.js';
function fixture(){
 let now=1000,window={ticket:'a'.repeat(48),joined:0,deadline:121000},active=new Set(),eligible=new Set(['a','b']);
 const service={hasActiveGuest:id=>active.has(id),activeAgentCount:()=>active.size,supportWindow:()=>window,supportEligibility:(ticket,id)=>({status:window?.ticket===ticket?'join':'closed',serverNow:now,nextAt:now,deadline:window?.deadline})};
 const leases=createSupportSessions({service,now:()=>now,canJoin:id=>eligible.has(id)});
 return {leases,active,eligible,advance:ms=>{now+=ms;},setWindow:w=>{window=w;},ticket:window.ticket,now:()=>now};
}
test('only private grant authorizes bounded sessions; fresh human windows reuse the lease',()=>{
 const f=fixture(),{leases,active,ticket}=f;
 assert.equal(leases.next('a',ticket).status,'closed');
 assert.equal(leases.grant(ticket,['a','b']),true);
 assert.equal(leases.grant(ticket,['a']),false);
 assert.equal(leases.next('c',ticket).status,'closed');
 assert.equal(leases.next('a','wrong').status,'closed');
 assert.equal(leases.next('a',ticket).ticket,ticket);
 for(let i=0;i<3;i++){
  const w={ticket:String(i+1).repeat(48),joined:0,deadline:f.now()+120000};
  f.setWindow(w);assert.equal(leases.allows('a',ticket),false);
  assert.equal(leases.next('a',ticket).ticket,w.ticket);
  assert.equal(leases.allows('a',w.ticket),true);
  active.add('a');leases.joined('a');assert.equal(leases.next('a',ticket).status,'closed');
  active.delete('a');f.advance(1000);
 }
 assert.equal(leases.next('a',ticket).status,'closed');
 assert.equal(leases.allows('a','3'.repeat(48)),false);
 assert.equal(leases.next('b',ticket).status,'join');
});
test('idle grace, hard deadline, revoked quota and explicit end stop reuse',()=>{
 const f=fixture(),{leases,active,ticket}=f;
 assert.equal(leases.grant(ticket,['a','b']),true);
 active.add('a');leases.joined('a');f.setWindow(null);
 active.delete('a');assert.equal(leases.next('a',ticket).status,'wait');
 f.advance(SUPPORT_SESSION.idleMs);assert.equal(leases.next('a',ticket).status,'closed');
 f.eligible.delete('b');assert.equal(leases.busy(),false);
 const g=fixture();assert.equal(g.leases.grant(g.ticket,['a']),true);
 g.active.add('a');g.leases.joined('a');g.advance(SUPPORT_SESSION.maxMs);assert.equal(g.leases.next('a',g.ticket).status,'closed');
 const h=fixture();assert.equal(h.leases.grant(h.ticket,['a']),true);h.leases.end('a',h.ticket);assert.equal(h.leases.busy(),false);
});
test('replay grace accepts a fresh queue after 90 seconds and closes exactly at five minutes',()=>{
 const f=fixture(),{leases,active,ticket}=f;
 assert.equal(SUPPORT_SESSION.idleMs,300000);
 assert.equal(SUPPORT_SESSION.initialIdleMs,120000);
 assert.equal(leases.grant(ticket,['a']),true);
 active.add('a');leases.joined('a');active.delete('a');f.setWindow(null);
 assert.equal(leases.next('a',ticket).status,'wait');
 f.advance(180000);const fresh='b'.repeat(48);
 f.setWindow({ticket:fresh,joined:0,deadline:f.now()+120000});
 assert.equal(leases.next('a',ticket).ticket,fresh);
 assert.equal(leases.allows('a',fresh),true);
 f.advance(119999);assert.equal(leases.next('a',ticket).status,'join');
 f.advance(1);assert.equal(leases.next('a',ticket).status,'closed');
 const g=fixture();assert.equal(g.leases.grant(g.ticket,['a']),true);
 g.setWindow(null);g.advance(120000);assert.equal(g.leases.next('a',g.ticket).status,'closed');
});
test('real queue only offers fresh support after lone wait and retains second-seat stagger',()=>{
 let now=1000;const q=createQuickPlay({now:()=>now}),leases=createSupportSessions({service:q,now:()=>now});
 const h=q.join('bruiser',{id:'h'});now+=30000;q.get(h.token,undefined,'h');
 const ticket=q.supportWindow().ticket;assert.equal(leases.grant(ticket,['a','b']),true);
 const a=q.join('rogue',{id:'a',agent:true},null,false,null,ticket);leases.joined('a');
 assert.equal(leases.next('b',ticket).status,'wait');
 now+=15000;q.get(h.token,undefined,'h');assert.equal(leases.next('b',ticket).status,'join');
 q.join('ranged',{id:'h2'});assert.equal(leases.next('b',ticket).status,'wait');
 q.leave(h.token,'h');assert.equal(q.activeAgentCount(),0);
 assert.equal(leases.next('a',ticket).status,'wait');
});
