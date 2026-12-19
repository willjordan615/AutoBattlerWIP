import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,STEP,makeChassis,spawn,stats,encirclementContext,encirclementRisk,chooseMovement,positionScore} from '../src/simulation.js';
function scene(){
 const b=spawn(['ranged','bruiser','bruiser'].map(type=>({hp:100,squad:[makeChassis(type)]})),ARENAS[0],41);
 const [u,a,z]=b.units;
 u.chassis.tactics={combatsense:1};
 Object.assign(u,{x:360,y:260});
 Object.assign(a,{x:245,y:260,intent:{x:1,y:0},focus:u.id});
 Object.assign(z,{x:475,y:260,intent:{x:-1,y:0},focus:u.id});
 return {b,u,a,z,enemies:[a,z]};
}
test('hostile convergence raises risk regardless of faction; safe lateral space reduces it',()=>{
 const {b,u,a,z,enemies}=scene(),ctx=encirclementContext(b,u,enemies);
 const risk=encirclementRisk(ctx,u);
 assert.ok(risk>.7);assert.ok(encirclementRisk(ctx,{x:360,y:325})<risk*.55);
 z.owner=a.owner;
 assert.equal(encirclementRisk(encirclementContext(b,u,enemies),u),risk);
 b.combatJudgment=false;
 assert.equal(encirclementRisk(encirclementContext(b,u,enemies),u),0);
});
test('distant stationary, same-side and terrain-occluded pieces are not treated as encirclement',()=>{
 const {b,u,a,z,enemies}=scene();
 a.intent=z.intent={x:0,y:0};
 assert.equal(encirclementRisk(encirclementContext(b,u,enemies),u),0);
 a.intent={x:1,y:0};z.intent={x:-1,y:0};
 b.arena={obstacles:[{x:417,y:180,w:12,h:160}]};
 assert.equal(encirclementRisk(encirclementContext(b,u,enemies),u),0);
 b.arena=ARENAS[0];Object.assign(z,{x:245,y:290,intent:{x:1,y:0}});
 assert.equal(encirclementRisk(encirclementContext(b,u,enemies),u),0);
});
test('nearby allied support reduces but does not erase risk',()=>{
 const {b,u,enemies}=scene(),risk=encirclementRisk(encirclementContext(b,u,enemies),u);
 b.units.push({...u,id:9,x:360,y:292});
 const supported=encirclementRisk(encirclementContext(b,u,enemies),u);
 assert.ok(supported>0&&supported<risk);
});
test('ranged movement chooses a direction that lowers forecast exposure; zero Safety disables the extra preference',()=>{
 const {b,u,a,enemies}=scene(),st=stats(u),ctx=encirclementContext(b,u,enemies);
 const dir=chooseMovement(b,u,a,st,enemies,STEP);
 assert.ok(Math.abs(dir.y)>.5,JSON.stringify(dir));
 assert.ok(encirclementRisk(ctx,{x:u.x+dir.x*st.speed*.85,y:u.y+dir.y*st.speed*.85})<encirclementRisk(ctx,u));
 u.chassis.weights.safety=0;
 assert.equal(encirclementContext(b,u,enemies),null);
 const point={x:360,y:260},before=positionScore(b,u,a,point,st,enemies);
 b.aiExperiment='threat-position';
 assert.equal(positionScore(b,u,a,point,st,enemies),before);
});

test('deferred forecast clearance matches eager endpoint geometry in dense mixed and singleton fights',async()=>{
 const {movementLine}=await import('../src/engine/geometry.js?v=engine-360-r16');
 const {b,u}=scene();
 b.arena={obstacles:[{x:320,y:100,w:18,h:300},{x:460,y:40,w:20,h:220}]};
 const enemies=Array.from({length:100},(_,i)=>({...b.units[1],id:i+10,owner:i+1,x:80+i%10*55,y:70+Math.floor(i/10)*41,intent:{x:Math.cos(i),y:Math.sin(i)}}));
 b.units=[u,...enemies];u.owner=0;
 for(const mixed of [false,true]){
  if(mixed)enemies.forEach((e,i)=>{e.owner=1+i%3;});
  const ctx=encirclementContext(b,u,enemies);
  const eager={...ctx,threats:ctx.threats.map(row=>{
   const endpoint=movementLine(row.e,row.future,b.arena,row.forecastRadius)?row.future:row.e;
   return {...row,future:endpoint,stationary:endpoint.x===row.e.x&&endpoint.y===row.e.y,forecastRadius:undefined,forecastClear:undefined};
  })};
  for(let x=100;x<=650;x+=31)for(let y=100;y<=450;y+=47){
   const point={x,y};assert.equal(encirclementRisk(ctx,point),encirclementRisk(eager,point));
  }
 }
});
