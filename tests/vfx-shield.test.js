import test from 'node:test';
import assert from 'node:assert/strict';
import {standeeShieldBounds,artScale,poseFor} from '../src/standee-renderer.js';
test('shield surrounds scaled art and follows its bob, not its collision center',()=>{
 for(const type of ['bruiser','rogue','ranged']){
  const p={id:1,x:100,y:200,r:11,type,moving:true,facing:0};const s=artScale(p.r,p.y,0,type),b=standeeShieldBounds(p,0,false);
  assert.equal(b.x,p.x);assert.equal(b.y,p.y-40*s);assert.ok(b.rx>48*s&&b.ry>56*s);assert.ok(b.y+b.ry>p.y);assert.ok(b.y-b.ry<p.y-96*s);
  const pose=poseFor(p,1,true),moving=standeeShieldBounds(p,1,true);assert.ok(moving.y<p.y-pose.bob);
  const growth=standeeShieldBounds({...p,r:15},0,false);assert.ok(growth.rx>b.rx&&growth.ry>b.ry);
 }
});

import {bodyBounds,bodyPoint,eventBody,projectilePoint} from '../src/browser/vfx-anchor.js';
test('body anchors use the identical shield bounds and respect classic and upper arena edge',()=>{
 for(const type of ['bruiser','rogue','ranged']){const u={id:0,type,owner:0,x:120,y:180,chassis:{mods:{}}};const b=bodyBounds(u,0,true,false);
  assert.ok(b.y<u.y);assert.ok(b.headY<b.y);assert.deepEqual(bodyPoint(b),{x:b.x,y:b.y});assert.deepEqual(bodyPoint(bodyBounds(u,0,false,false)),{x:u.x,y:u.y});
  assert.ok(bodyBounds({...u,y:23},0,true,false).headY>=5-112);assert.ok(bodyBounds({...u,y:23},0,true,false).headY<23);
  assert.equal(eventBody([u],120,180,0,true,false,{id:0}).y,b.y);assert.equal(eventBody([u],400,400,0,true,false,{owner:0}).y,400);
 }
});

test('projectile projection follows weapon, mirrors heading, and stays stable after source movement',()=>{
 const source={id:1,type:'ranged',owner:0,x:100,y:200,chassis:{mods:{}}};
 const shot={source,x:100,y:200,vx:1,vy:0,distanceTraveled:0,volley:{origin:{x:100,y:200},direction:0}};
 const arrow=projectilePoint(shot,true,0),magic=projectilePoint(shot,true,1);
 assert.ok(arrow.x>100&&arrow.y<200&&magic.y<arrow.y);
 assert.deepEqual(projectilePoint(shot,false,1),{x:100,y:200});
 source.x=300;source.y=400;assert.deepEqual(projectilePoint(shot,true,0),arrow);
 const left=projectilePoint({...shot,volley:{...shot.volley,direction:Math.PI}},true,0);
 assert.ok(Math.abs(left.x+arrow.x-200)<1e-9);assert.equal(left.y,arrow.y);
 const flight=projectilePoint({...shot,x:180,distanceTraveled:80},true,1);
 assert.equal(flight.x,180);assert.ok(flight.y<200);
});

import {drawShieldShimmer,drawStatuses} from '../src/browser/vfx-status.js';
import {PALETTES} from '../src/browser/vfx-particles.js';
function shimmerRecorder(){
 const gradients=[],ellipses=[],ops=[];
 const ctx={save(){},restore(){},beginPath(){},ellipse(...a){ellipses.push(a);},fill(){ops.push(['fill',this.globalAlpha]);},stroke(){ops.push(['stroke',this.globalAlpha]);},createLinearGradient(...a){const stops=[];gradients.push({a,stops});return {addColorStop:(...s)=>stops.push(s)};}};
 return {ctx,gradients,ellipses,ops};
}
test('shield shimmer sweeps a soft highlight over the unchanged ellipse, with static reduced-motion treatment',()=>{
 const b={x:100,y:180,rx:34,ry:43,angle:.05},draw=(time,animate)=>{const r=shimmerRecorder();drawShieldShimmer(r.ctx,b,time,7,animate,PALETTES.frost);return r;};
 const a=draw(0,true),c=draw(.4,true);
 assert.notDeepEqual(a.gradients[0].a,c.gradients[0].a);
 assert.deepEqual(a.ellipses[0].slice(0,5),[b.x,b.y,b.rx,b.ry,b.angle]);
 assert.equal(a.gradients[0].stops[0][1].slice(-2),'00');
 assert.equal(a.gradients[0].stops.at(-1)[1].slice(-2),'00');
 assert.ok(a.ops.some(v=>v[0]==='stroke'&&v[1]>.8));
 assert.deepEqual(draw(0,false).gradients,draw(3,false).gradients);
});
test('only active shield states get the shimmer',()=>{
 const u={id:0,owner:0,type:'bruiser',x:120,y:180,hp:100,maxHp:100,chassis:{mods:{},passives:[]}};
 for(const status of [{shield:4,shieldUntil:2},{bulwarkUntil:2},{fortifyUntil:2},{shield:0,shieldUntil:2},{shield:4,shieldUntil:1}]){
  const r=shimmerRecorder();drawStatuses(r.ctx,{time:1,units:[{...u,...status}]},()=>null,false,true,true);
  assert.equal(r.gradients.length,status.bulwarkUntil||status.fortifyUntil||status.shield>0&&status.shieldUntil>1?1:0);
 }
});
