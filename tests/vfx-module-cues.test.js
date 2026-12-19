import test from 'node:test';
import assert from 'node:assert/strict';
import {drawChainArc} from '../src/browser/effects-renderer.js';
import {drawModuleCue} from '../src/browser/vfx-module-cues.js';
import {drawBuffGlyphs} from '../src/browser/vfx-buff-glyphs.js';
import {drawStatuses,drawDisengageTrails} from '../src/browser/vfx-status.js';
import {createParticles,BUDGETS,PALETTES,effectPalette,EFFECT_FAMILIES} from '../src/browser/vfx-particles.js';
import {ARENAS,STEP,tick} from '../src/simulation.js';
import {projectileFixture,testShot} from './simulation-fixtures.js';
const unit=(id,owner,x=160)=>({id,owner,type:'bruiser',x,y:220,hp:80,maxHp:100,chassis:{mods:{},passives:[]},intent:{x:1,y:0}});
const recorder=()=>{const calls=[];const ctx=new Proxy({}, {get:(o,k)=>o[k]??((...args)=>{for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a),String(k)+' received '+a);calls.push([k,...args]);})});return {ctx,calls};};
test('every discrete cue renders finite coordinates in both themes and reduced motion without mutating state',()=>{
 const a=unit(0,0),b=unit(1,1,250),battle={time:1,units:[a,b]},before=JSON.stringify(battle);
 const base={kind:'moduleCue',x:b.x,y:b.y,sourceId:a.id,targetId:b.id,owner:0,angle:0,area:2,momentum:3};
 const events=[{...base,cue:'enhancedHit',cues:['precision','momentum','resonance','retaliation','rear','area']},...['shieldAbsorb','shieldBreak','evade','bounce'].map(cue=>({...base,cue})),{...base,cue:'aegisTransfer',x:a.x,y:a.y,toX:b.x,toY:b.y}];
 for(const standee of [false,true])for(const reducedMotion of [false,true])for(const e of events){const {ctx,calls}=recorder();drawModuleCue(ctx,e,.25,battle,standee,!reducedMotion,reducedMotion);assert.ok(calls.length>4,e.cue);}
 assert.equal(JSON.stringify(battle),before);
});
test('new persistent statuses fit illustrated model and remain visible without animation',()=>{
 const a=unit(0,0),b=unit(1,0,230);b.chassis.passives=['inspiration'];
 Object.assign(a,{anchorUntil:2,steadfastUntil:2,focusUntil:2,retaliationReady:2,disengageUntil:2,livingAllies:1});a.chassis.mods.coordinated=1;
 const battle={time:1,units:[a,b]},before=JSON.stringify(battle),{ctx,calls}=recorder();
 drawStatuses(ctx,battle,()=>null,true,true,false);
 assert.ok(calls.filter(c=>c[0]==='arc').length>=3);assert.ok(calls.filter(c=>c[0]==='stroke').length>=5);assert.equal(JSON.stringify(battle),before);
});
test('activation particles obey existing preset caps and reduced motion',()=>{
 const u=unit(0,0),event={kind:'moduleCue',cue:'shieldBreak',x:u.x,y:u.y,targetId:u.id,owner:0};
 const state={time:1,tick:30,units:[u],visualEvents:Array(200).fill(event),projectiles:[],zones:[]};
 for(const fps of [20,30,60]){const p=createParticles();p.sync(state,{fps},{standeeActive:true});assert.ok(p.active.length>0&&p.active.length<=BUDGETS[fps]);p.sync(state,{fps},{reducedMotion:true});assert.equal(p.active.length,0);}
});
function impact({hpRatio=1,shield=0,evade=false}={}){
 const state=projectileFixture(ARENAS[0],['ranged','bruiser']),[a,b]=state.units;
 a.cd=b.cd=1000;a.chassis.mods.precision=2;b.hp=b.maxHp*hpRatio;
 if(shield){b.shield=shield;b.shieldUntil=10;}if(evade)b.evadingUntil=10;
 const shot=testShot(state,a,{damage:20,speed:900});shot.x=b.x-20;shot.y=b.y;shot.aimedAtId=b.id;
 tick(state,STEP);return {state,b,cues:state.visualEvents.filter(e=>e.kind==='moduleCue')};
}
test('precision is credited only for a qualifying landed hit; evasion suppresses it',()=>{
 const full=impact();assert.ok(full.cues.some(e=>e.cue==='enhancedHit'&&e.cues.includes('precision')));
 const low=impact({hpRatio:.5});assert.ok(!low.cues.some(e=>e.cues?.includes('precision')));
 const evaded=impact({evade:true});assert.ok(evaded.cues.some(e=>e.cue==='evade'));assert.ok(!evaded.cues.some(e=>e.cue==='enhancedHit'));assert.equal(evaded.b.hp,evaded.b.maxHp);
});
test('shield absorbs or breaks according to actual remaining shield and suppresses fully absorbed damage cues',()=>{
 const guarded=impact({shield:100});assert.ok(guarded.cues.some(e=>e.cue==='shieldAbsorb'&&e.value>0));assert.ok(!guarded.cues.some(e=>e.cue==='enhancedHit'));assert.equal(guarded.b.hp,guarded.b.maxHp);
 const broken=impact({shield:1});assert.ok(broken.cues.some(e=>e.cue==='shieldBreak'&&e.value===1));assert.equal(broken.b.shield,0);
});

test('semantic palettes distinguish stability, movement, healing, protection and offense',()=>{
 const groups=[['anchor','steadfast','resolve'],['haste','rally','dash','dodge','backstep','flank','intercept','evade','disengage','followthrough'],['precision','momentum','rear','focus'],['aegis','bulwark','fortify'],['regen'],['siphon'],['hazard','burning'],['resonance','coordinated']];
 const hues=groups.map(group=>{const p=effectPalette(group[0]);for(const key of group)assert.equal(effectPalette(key),p,key);return p.primary;});
 assert.equal(new Set(hues).size,groups.length);
 assert.equal(effectPalette('anchor','arcane'),PALETTES.arcane);
 assert.equal(effectPalette('anchor',{primary:'#123456'}).highlight,PALETTES.stability.highlight);
});
test('stability rim and mobility colors have strong nominal contrast on the arena palette',()=>{
 const L=hex=>{const v=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2];};
 for(const bg of ['#484d49','#3e4543','#626760','#19263a'])for(const color of [PALETTES.stability.highlight,PALETTES.agility.primary])assert.ok((L(color)+.05)/(L(bg)+.05)>4.4);
});
test('regen, anchor and focus share a rising soft glyph stream with recognizable distinct shapes',()=>{
 const b={x:200,y:180,rx:34,ry:43,scale:1.3};
 for(const animate of [false,true])for(const kind of ['regen','anchor','focus']){
  const {ctx,calls}=recorder();drawBuffGlyphs(ctx,kind,b,.52,0,animate,effectPalette(kind),1);
  const count=calls.filter(v=>v[0]==='beginPath').length;
  assert.ok(count>1&&count<=(animate?5:3));
  assert.equal(calls.some(v=>v[0]==='quadraticCurveTo'),kind==='anchor');
  assert.equal(calls.some(v=>v[0]==='arc'),kind==='anchor');
  assert.equal(calls.some(v=>v[0]==='closePath'),kind==='focus');
  assert.ok(calls.filter(v=>v[0]==='moveTo').every(v=>Math.abs(v[1]-b.x)<b.rx*1.5));
  assert.ok(calls.some(v=>v[0]==='stroke'));
 }
 const first=recorder(),later=recorder();
 drawBuffGlyphs(first.ctx,'regen',b,.25,0,true,PALETTES.emerald);
 drawBuffGlyphs(later.ctx,'regen',b,.30,0,true,PALETTES.emerald);
 assert.ok(later.calls.find(v=>v[0]==='moveTo')[2]<first.calls.find(v=>v[0]==='moveTo')[2]);
 const expired=recorder();drawBuffGlyphs(expired.ctx,'anchor',b,1,0,true,PALETTES.stability,0);assert.equal(expired.calls.length,0);
});
test('active anchor and injured regen render glyphs even with reduced motion',()=>{
 const u=unit(0,0);u.chassis.passives=['regen'];u.anchorUntil=2;const battle={time:1,units:[u]},active=recorder();
 drawStatuses(active.ctx,battle,()=>null,true,true,false);
 assert.ok(active.calls.some(v=>v[0]==='quadraticCurveTo'));
 assert.ok(active.calls.filter(v=>v[0]==='beginPath').length>=6);
 u.hp=u.maxHp;u.anchorUntil=1;const inactive=recorder();drawStatuses(inactive.ctx,battle,()=>null,true,true,false);
 assert.equal(inactive.calls.filter(v=>v[0]==='beginPath').length,0);
});
test('actual particles use the semantic movement and stability families',()=>{
 for(const name of ['haste','rally','evade','anchor']){const p=createParticles();p.emit(name,100,100);assert.ok(p.active.length);assert.ok(p.active.every(v=>Object.values(effectPalette(name)).includes(v.color)));}
});

test('disengage streaks trail actual movement direction, fade before expiry and stop when stationary',()=>{
 const u=unit(0,0);u.disengageUntil=1.5;
 const battle={time:1,units:[u]};
 const render=()=>{const {ctx,calls}=recorder();drawDisengageTrails(ctx,battle,()=>null,true,false);return {calls,alpha:ctx.globalAlpha};};
 const first=render();const starts=first.calls.filter(c=>c[0]==='moveTo'),ends=first.calls.filter(c=>c[0]==='lineTo');
 assert.equal(starts.length,2);assert.ok(starts.every((c,i)=>c[1]<ends[i][1]&&ends[i][1]<u.x));
 battle.time=1.45;assert.ok(render().alpha<first.alpha);
 battle.time=1.5;assert.equal(render().calls.length,0);
 battle.time=1;u.intent={x:0,y:0};assert.equal(render().calls.length,0);
});

test('chain arc is angular, connects the two resolved endpoints and uses the lightning family',()=>{
 const {ctx,calls}=recorder();drawChainArc(ctx,{x:20,y:40},{x:100,y:40},.2,PALETTES.lightning);
 assert.ok(calls.some(v=>v[0]==='moveTo'&&v[1]===20&&v[2]===40));
 assert.ok(calls.some(v=>v[0]==='lineTo'&&v[1]===100&&v[2]===40));
 assert.ok(calls.some(v=>v[0]==='lineTo'&&v[2]!==40));
 assert.equal(effectPalette('chain'),PALETTES.lightning);
});

test('Focus swords are visible only while the resolved buff is active, even with reduced motion',()=>{
 const u=unit(0,0);u.focusUntil=2;const battle={time:1,units:[u]},active=recorder();
 drawStatuses(active.ctx,battle,()=>null,true,true,false);
 assert.equal(active.calls.filter(v=>v[0]==='closePath').length,3);
 assert.equal(active.calls.filter(v=>v[0]==='arc').length,0);
 u.focusUntil=1;const expired=recorder();drawStatuses(expired.ctx,battle,()=>null,true,true,false);
 assert.equal(expired.calls.filter(v=>v[0]==='beginPath').length,0);
});

import {supportLinks,inspirationAuras,drawSupportLinks,drawSupportAuras} from '../src/browser/vfx-support-links.js';
test('support cues connect actual living beneficiaries and sources without duplicate coordination links',()=>{
 const a=unit(0,0,100),b=unit(1,0,180),c=unit(2,0,250),enemy=unit(100,1,160);
 a.chassis.mods.coordinated=1;b.chassis.mods.coordinated=1;b.chassis.passives=['inspiration'];a.reactionCd={focus:2};c.reactionCd={focus:1};
 c.rallyUntil=2;c.rallySource=b.id;c.shieldUntil=2;c.shield=5;c.shieldSource=a.id;
 const battle={time:1,units:[a,b,c,enemy]},before=JSON.stringify(battle),links=supportLinks(battle);
 assert.equal(links.filter(l=>l.kind==='coordinated').length,3);
 assert.deepEqual(links.filter(l=>l.kind==='rally').map(l=>[l.source.id,l.target.id]),[[1,2]]);
 assert.deepEqual(links.filter(l=>l.kind==='aegis').map(l=>[l.source.id,l.target.id]),[[0,2]]);
 assert.ok(links.every(l=>l.source.owner===l.target.owner));
 assert.deepEqual(inspirationAuras(battle).map(u=>u.id),[1,0]);
 const r=recorder();drawSupportLinks(r.ctx,battle,true,true);assert.equal(r.calls.filter(v=>v[0]==='quadraticCurveTo').length,links.length);
 const aura=recorder();drawSupportAuras(aura.ctx,battle,false);assert.equal(aura.calls.filter(v=>v[0]==='ellipse').length,6);
 assert.equal(JSON.stringify(battle),before);
 b.hp=0;assert.ok(supportLinks(battle).every(l=>l.source!==b&&l.target!==b));assert.equal(inspirationAuras(battle).length,0);
 battle.time=2;assert.ok(supportLinks(battle).every(l=>l.kind==='coordinated'));
});

test('Coordinated uses local living allies and bounds the dense 97-enemy tether mesh',()=>{
 const a=unit(0,1,100),near=Array.from({length:4},(_,i)=>unit(i+1,1,110+i*10));
 const far=Array.from({length:92},(_,i)=>unit(i+5,1,500+i*10));
 const opposing=unit(100,0,105),dead=unit(101,1,102);dead.hp=0;
 a.chassis.mods.coordinated=1;
 const battle={time:1,units:[a,...near,...far,opposing,dead]},before=JSON.stringify(battle);
 assert.deepEqual(supportLinks(battle).map(l=>l.source.id),[1,2,3]);
 assert.equal(JSON.stringify(battle),before);
 // Fully clustered, all Coordinated: no more than three outgoing choices per actor.
 for(const u of battle.units.filter(u=>u.owner===1&&u.hp>0)){u.x=100+(u.id%10)*10;u.y=100+Math.floor(u.id/10)*10;u.chassis.mods.coordinated=1;}
 const links=supportLinks(battle);
 assert.ok(links.length<=97*3);
 assert.ok(links.every(l=>l.source.hp>0&&l.target.hp>0&&l.source.owner===l.target.owner));
 const r=recorder();drawSupportLinks(r.ctx,battle,true,true);
 assert.equal(r.calls.filter(v=>v[0]==='quadraticCurveTo').length,links.length);
 // Links are recomputed from live positions rather than retained across movement.
 a.x=2000;a.rallyUntil=2;a.rallySource=1;a.shieldUntil=2;a.shield=10;a.shieldSource=2;
 assert.deepEqual(supportLinks(battle).filter(l=>l.source===a||l.target===a).map(l=>l.kind),['rally','aegis']);
});
