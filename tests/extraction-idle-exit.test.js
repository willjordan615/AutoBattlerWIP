import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {command,resolveParty} from '../server/extraction-party.js';
import {idleExitAdvice} from '../server/extraction-idle-exit.js';
import {snapshot} from '../server/extraction-stream.js';
import {takeCargo} from '../src/expedition/cargo.js';
import {activityReporter} from '../src/expedition/player-activity.js';

function setup(clock=100){
 const r=createWorld(123,clock),p=join(r,'one',{goal:r.world.sites[0].id,types:['bruiser']});
 return {r,p,pack(value=150,weight=22){takeCargo(p.bag,p,p.team[0],[{name:'Relic',kind:'relic',value,weight}],p.team[0]);}};
}
test('auto extracts at exactly five minutes of real idle time only when recommendation applies',()=>{
 const {r,p,pack}=setup();pack();
 assert.deepEqual(idleExitAdvice(p,100),{seconds:300});
 // Hold is superseded only after the full five-minute human idle timeout.
 command(p,{action:'Hold'},100);
 resolveParty(p,[],399.999);assert.equal(p.directive,'Hold');
 assert.equal(p.risk.secured,0);
 r.clock=400;resolveParty(p,[],400);
 assert.equal(p.directive,'Extract');assert.equal(p.order.extract,true);
 assert.equal(p.lastPlayerAt,100);assert.equal(p.risk.secured,0);
 assert.equal(snapshot(r,p).bag.autoExtract,null);
 assert.ok(p.team.every(u=>p.state.exploration.goals[u.id]));
});
test('recent player activity resets even without a tactical order; cancel is not overridden for five more minutes',()=>{
 const {p,pack}=setup();pack();
 command(p,{action:'Activity'},399);
 resolveParty(p,[],400);assert.notEqual(p.directive,'Extract');
 assert.deepEqual(idleExitAdvice(p,400),{seconds:299});
 resolveParty(p,[],698.999);assert.notEqual(p.directive,'Extract');
 resolveParty(p,[],699);assert.equal(p.directive,'Extract');
 command(p,{action:'Hold'},700);resolveParty(p,[],701);
 assert.equal(p.directive,'Hold');assert.equal(idleExitAdvice(p,701).seconds,299);
});
test('autonomous orders never count as player interaction; underweight or low-value bags cannot force extraction',()=>{
 for(const [value,weight] of [[149,24],[200,19]]){
  const {p,pack}=setup();pack(value,weight);
  command(p,{action:'Hold'},null);
  assert.equal(p.lastPlayerAt,100);
  resolveParty(p,[],1000);assert.notEqual(p.directive,'Extract');assert.equal(idleExitAdvice(p,1000),null);
 }
 const {p,pack}=setup();
 command(p,{action:'Hold'},null);resolveParty(p,[],400);assert.notEqual(p.directive,'Extract');
 pack();resolveParty(p,[],401);assert.equal(p.directive,'Extract');
});
test('snapshot shows recommendation countdown without changing current order',()=>{
 const {r,p,pack}=setup();pack();r.clock=180;
 const s=snapshot(r,p);assert.equal(s.bag.autoExtract.seconds,220);
 assert.match(s.message,/Auto exit 3:40 if idle/);assert.equal(p.directive,'Rally');
});
test('input reporter sends no idle heartbeat, coalesces real input and cancels a stale run timer',()=>{
 let time=0,sent=0,next=0;const timers=new Map();
 const report=activityReporter(()=>{sent++;return true;},{now:()=>time,later:(f,delay)=>{const id=++next;timers.set(id,{f,due:time+delay});return id;},cancel:id=>timers.delete(id)});
 function tick(to){time=to;for(const [id,t] of timers)if(t.due<=time){timers.delete(id);t.f();}}
 report.report();assert.equal(sent,0);
 report.setRun('one');report.report();assert.equal(sent,1);
 tick(2000);report.report();tick(4000);report.report();assert.equal(sent,1);
 tick(5000);assert.equal(sent,2);tick(11000);assert.equal(sent,2);
 report.report();assert.equal(sent,3);tick(12000);report.report();
 report.setRun('two');tick(20000);assert.equal(sent,3);
 report.report();assert.equal(sent,4);
});
test('manual input pauses new autonomous destinations for ten real seconds, with renewal',()=>{
 const {r,p}=setup();
 p.order=null;p.room=null;p.autoAt=0;
 r.state.time=200; // sim time deliberately unrelated to the real clock
 command(p,{action:'Activity'},100);
 resolveParty(p,[],109.99);
 assert.equal(p.order,null);assert.equal(p.room,null);
 command(p,{action:'Activity'},109);
 resolveParty(p,[],118.99);
 assert.equal(p.order,null);assert.equal(p.room,null);
 resolveParty(p,[],119);
 assert.ok(p.order?.auto||p.autoRoom||p.autoDrop);
});
test('manual rally and queued movement remain available during the grace period',()=>{
 const {r,p}=setup(),goal=r.world.sites[1].id,next=r.world.sites[2].id;
 command(p,{action:'Rally',goal},100);
 command(p,{action:'Queue',goal:next},101);
 resolveParty(p,[],102);
 assert.equal(p.order.goal,goal);assert.deepEqual(p.queue,[{goal:next}]);
 const u=p.team[0];Object.assign(u,p.state.exploration.goals[u.id]);
 resolveParty(p,[],103);
 assert.equal(p.order.goal,next);
 assert.equal(p.manualUntil,111);
});

test('idle carrier retaliates and extracts after 30 seconds of sustained undead attacks',()=>{
 const {r,p,pack}=setup();pack();
 command(p,{action:'Hold'},100);
 r.clock=400;resolveParty(p,[],400);
 assert.equal(p.directive,'Extract');
 const u=p.team[0],hp=u.hp;
 Object.assign(u,p.state.exploration.goals[u.id]);
 const z=r.factory.live.spawnAt({x:u.x,y:u.y+70,type:'bruiser',bodyMod:'skeletal'});
 // Keep the attacker alive for the full countdown even under return fire.
 z.maxHp=z.hp=1000;
 z.id=r.nextId++;r.state.units.push(z);
 for(let i=0;i<=900;i++){
  // Run real combat without spawning unrelated patrols or rivals.
  const clock=400+i/30;
  r.lastSecond=Math.floor(clock);advance(r,clock);
  if(i===899)assert.equal(p.risk.secured,0);
 }
 assert.ok(z.hp>0&&z.hp<z.maxHp);
 assert.ok(u.hp<hp&&u.hp>0);
 assert.equal(p.done,'extracted');assert.equal(p.risk.secured,150);
});
