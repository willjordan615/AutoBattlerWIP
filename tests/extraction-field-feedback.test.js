import test from 'node:test';
import assert from 'node:assert/strict';
import {rallyFeedback,nearbyAction,discoveries} from '../src/expedition/field-feedback.js';
import {threatSectors} from '../src/expedition/tactical-cues.js';
import {fighterActivity} from '../server/extraction-status.js';
import {installDial} from '../src/expedition/dial.js';
import {readFileSync} from 'node:fs';

test('a pending rally is acknowledged only by its own receipt, or expires',()=>{
 const r=rallyFeedback(),a=r.request(4,{x:7,y:12},0,10),b=r.request(5,{x:8,y:12},30,10);
 assert.equal(b,a+1);
 r.receive(a,false);assert.equal(r.current(40).request,b);
 r.receive(b,false);assert.equal(r.current(50),null);
 r.request(4,{x:7,y:12},100,10);assert.equal(r.current(1900),null);
 r.request(4,{x:7,y:12},2000,10);r.receive(null,true);assert.equal(r.current(2001),null);
});
test('nearby interaction selects recover, door, outdoor loot and leave without selecting unseen sites',()=>{
 const unit={x:0,y:0},door={id:1},outdoor={id:2,outdoor:true},drop={x:100,y:0};
 const args={team:[unit],drops:[drop],sites:[door,outdoor],doors:s=>[s.id],position:id=>({x:id*100,y:0})};
 assert.equal(nearbyAction(args).label,'Recover');
 assert.equal(nearbyAction({...args,forced:true}).label,'Enter');
 assert.equal(nearbyAction({...args,drops:[],sites:[outdoor]}).label,'Loot');
 assert.equal(nearbyAction({...args,room:door}).label,'Leave');
 assert.equal(nearbyAction({...args,drops:[],sites:[]}),null);
});
test('discovery requires local sight and records a landmark once',()=>{
 const d=discoveries(),site={id:1},unit={x:0,y:0},position=()=>({x:50,y:0});
 assert.equal(d.update([site],[unit],position,()=>false),null);
 assert.equal(d.visited.size,0);
 assert.equal(d.update([site],[unit],position,()=>true),site);
 assert.equal(d.update([site],[unit],position,()=>true),null);
 d.clear();assert.equal(d.visited.size,0);
});
test('edge threats are coarse sectors of visible hostile contacts only',()=>{
 const rect={left:0,right:100,top:0,bottom:100};
 assert.deepEqual(threatSectors([{x:200,y:50,owner:1},{x:300,y:50,owner:1},{x:50,y:-80,owner:2,relation:{hostile:false}},{x:50,y:50,owner:1},{x:50,y:-90,owner:2,relation:{alert:true}}],u=>u,rect),[0,6]);
});
test('activity is derived from own movement, combat, search and exit channels',()=>{
 const u={id:1,x:0,y:0,hp:20};
 const p={directive:'Rally',risk:{channels:new Map()},state:{time:3,exploration:{goals:{1:{x:100,y:0}}}},bag:{jobs:[]}};
 assert.equal(fighterActivity(p,u),'Travelling');
 assert.equal(fighterActivity(p,{...u,focus:5}),'Fighting');
 p.room={};p.bag.jobs=[{worker:u,search:{}}];assert.equal(fighterActivity(p,u),'Searching');
 p.directive='Extract';p.risk.channels.set(1,{blocked:'contested'});assert.equal(fighterActivity(p,u),'Exit blocked');
 p.risk.channels.set(1,{});assert.equal(fighterActivity(p,u),'Extracting');
 p.directive='Flee';assert.equal(fighterActivity(p,{...u,focus:4}),'Fleeing');
});
test('two-finger zoom changes only magnification, never issuing a tap or radial order',()=>{
 const ch=new Map(),wh=new Map(),dh=new Map();
 const old={document:globalThis.document,window:globalThis.window};
 const dial={open:false,addEventListener(type,fn){dh.set(type,fn);}};
 globalThis.document={getElementById:()=>dial};globalThis.window={addEventListener(type,fn){wh.set(type,fn);}};
 try{
  let value=58;
  installDial({addEventListener(type,fn){ch.set(type,fn);}},()=>assert.fail('pinch opened radial'),()=>assert.fail('pinch ordered'),{get:()=>value,set:v=>{value=v;}});
  const a={button:0,isPrimary:true,pointerType:'touch',pointerId:1,clientX:10,clientY:50,preventDefault(){}};
  const b={...a,isPrimary:false,pointerId:2,clientX:110};
  ch.get('pointerdown')(a);ch.get('pointerdown')(b);
  ch.get('pointermove')({...b,clientX:210});
  assert.equal(value,100);
  wh.get('pointerup')(a);ch.get('pointerup')(a);wh.get('pointerup')(b);ch.get('pointerup')(b);
  let blocked=false;
  ch.get('click')({preventDefault(){},stopImmediatePropagation(){blocked=true;}});
  assert.equal(blocked,true);
 }finally{Object.assign(globalThis,old);}
});
test('live view remains anchored to the focused living fighter; cues use filtered contacts',()=>{
 const code=readFileSync(new URL('../src/expedition/preview.js',import.meta.url),'utf8');
 assert.match(code,/cameraBounds\(width,height,z,scale,focus\)/);
 assert.match(code,/state\.units\.filter\(u=>u\.owner!==0&&spotted\(arena,team,u\)\)/);
 assert.match(code,/drawThreatEdges\(g,contacts/);
 assert.doesNotMatch(code,/panCamera|dragCamera/);
});
