import test from 'node:test';import assert from 'node:assert/strict';import {introFrame,MATCH_INTRO_MS,INTRO_BANNER_MS,INTRO_ACTOR_MS,INTRO_SWEEP_MS,INTRO_SUMMON_MS} from '../src/match-intro-timing.js';
test('host banner precedes individual summons, entrances, and settling',()=>{
 assert.equal(introFrame(500).banner,1);assert.equal(introFrame(500).actors.filter(a=>a.visible).length,0);
 for(let i=0;i<4;i++){const t=INTRO_BANNER_MS+i*INTRO_ACTOR_MS;assert.equal(introFrame(t).index,i);assert.equal(introFrame(t).seat,(i+1)%4);assert.equal(introFrame(t).actors.filter(a=>a.visible).length,i);const a=introFrame(t+INTRO_SWEEP_MS+100);assert.equal(a.actors.filter(x=>x.visible).length,i+1);assert.ok(a.actors[(i+1)%4].summon>0);assert.ok(introFrame(t+INTRO_SWEEP_MS+INTRO_SUMMON_MS+100).actors[(i+1)%4].emote>0);}
 assert.equal(introFrame(MATCH_INTRO_MS).complete,true);assert.equal(introFrame(MATCH_INTRO_MS).settle,1);assert.equal(introFrame(500,true).actors.filter(a=>a.visible).length,0);
 for(let t=0;t<=MATCH_INTRO_MS;t+=50)assert.deepEqual(introFrame(t,true).actors,introFrame(t,false).actors,'character timeline must be independent of camera preference');
});

test('every viewer introduces three opponents before their own seat',()=>{for(let local=0;local<4;local++){const order=Array.from({length:4},(_,i)=>introFrame(INTRO_BANNER_MS+i*INTRO_ACTOR_MS,false,local).seat);assert.equal(order[3],local);assert.equal(new Set(order).size,4);}});

import {createMatch,previewCombatSpawn,beginCombat,draftPool,assign,skipDraft} from '../src/headless.js';
import {openingFormation,openingScene} from '../src/browser/match-intro.js';
const coords=b=>b.units.map(u=>[u.id,u.x,u.y]);
test('intro and actual combat share seeded starting positions without consuming match RNG',()=>{
 const types=['bruiser','rogue','ranged'];
 for(let seed=1;seed<=81;seed++){
  const roster=Array.from({length:4},(_,i)=>types[(seed+i)%3]),m=createMatch(roster,seed),control=createMatch(roster,seed);
  const formation=openingFormation(m);assert.equal(m.lastSpawnSlots,null);assert.equal(m.phase,'draft');
  assert.equal(m.random(),control.random());
  for(let seat=0;seat<4;seat++){
   const opened=openingScene(m,seat,MATCH_INTRO_MS,{reduced:false,headroom:112,aspect:.6,backingWidth:360,scale:1,saver:false,emoteFor:()=>null,formation});
   assert.deepEqual(coords(opened.scene),coords(formation));assert.equal(opened.frame.seat,seat);
   const u=formation.units.find(u=>u.owner===seat),c=opened.camera;assert.ok(u.x>=c.left&&u.x<=c.left+c.width&&u.y>=c.top&&u.y<=c.top+c.height);
  }
  draftPool(m);while(m.phase==='draft'){const seat=m.draft.order[m.draft.turn],card=m.draft.pool.find(c=>c.kind==='unit'||c.kind==='morphology');if(card)assign(m,seat,card.uid);else skipDraft(m,seat);}
  const prepared=previewCombatSpawn(m),actual=beginCombat(m);
  assert.deepEqual(prepared.spawnSlots,formation.spawnSlots,'first-round corner remains stable after recruitment or morphology');
  assert.deepEqual(coords(prepared),coords(actual),'final drafted roster preview matches combat tick zero');
 }
});

test('intro names use glowing chassis-style lettering without any rectangular nameplate',async()=>{
 const {drawCourtNames}=await import('../src/browser/match-intro.js');
 const strokes=[],fills=[],rectangles=[];
 const ctx={save(){},restore(){},setTransform(){},measureText(text){return {width:text.length*7};},fillRect(...args){rectangles.push(args);},strokeRect(...args){rectangles.push(args);},strokeText(text){strokes.push({text,font:this.font,color:this.strokeStyle,glow:this.shadowColor,blur:this.shadowBlur});},fillText(text){fills.push({text,font:this.font,color:this.fillStyle});}};
 drawCourtNames(ctx,{units:[{id:0,owner:0,x:200,y:100},{id:100,owner:1,x:500,y:300}]},{zoom:1,left:0,top:0},1,['Player','Bot 1'],['#58adff','#ff7777'],390,{actors:[{summon:null},{summon:null}]},0);
 assert.deepEqual(rectangles,[]);assert.equal(strokes.length,2);assert.equal(fills.length,2);
 assert.ok(strokes.every(s=>s.font==='bold 13px system-ui'&&s.color==='#171d1e'&&s.blur>0));
 assert.deepEqual(strokes.map(s=>s.glow),['#58adff','#ff7777']);assert.ok(fills.every(s=>s.color==='#eee9d9'));
});

test('first draft deals cards and fades controls without animating the live arena',async()=>{
 const {createPhaseTransitions}=await import('../src/browser/phase-transition.js');
 const calls=[],make=(id)=>({id,animate(frames,options){const a={cancel(){}};calls.push({id,frames,options,a});return a;}});
 const cards=Array.from({length:6},(_,i)=>({...make('card'+i),classList:{contains:tag=>tag==='draft-card'}}));
 const nodes=Object.fromEntries(['standings','phaseTitle','phaseInfo','squadDock','draftOpponents','draftSelection','advance','skipDraft','arena','decision'].map(id=>[id,make(id)]));
 nodes.choices={children:cards};const controller=createPhaseTransitions(id=>nodes[id]);
 assert.equal(controller.revealDraftBoard({reducedMotion:true}),false);assert.equal(calls.length,0);
 assert.equal(controller.revealDraftBoard(),true);
 const dealt=calls.filter(c=>c.a.id==='draft-card-arrival');
 assert.deepEqual(dealt.map(c=>c.options.delay),[70,112,154,196,238,280]);
 assert.ok(calls.every(c=>c.id!=='arena'&&c.id!=='decision'&&c.options.duration+c.options.delay<=580));
 assert.ok(calls.some(c=>c.id==='advance'));assert.ok(calls.some(c=>c.id==='standings'));
});

import {openingViewportGeometry,openingSurfaceCamera} from '../src/browser/match-intro.js';
test('opening sweep holds one backing rectangle and preserves uniform visible projection',()=>{
 for(const [from,target] of [[{left:6,top:44,width:378,height:332},{left:5,top:109,width:380,height:730}],[{left:200,top:32,width:392,height:344},{left:5,top:86,width:834,height:298}],[{left:350,top:35,width:666,height:585},{left:4,top:105,width:1358,height:658}]]){
  const fixed=openingViewportGeometry(from,target,0).surface;
  for(let j=0;j<=100;j++){
   const v=openingViewportGeometry(from,target,j/100),c={left:90,top:-25,width:320,height:320/v.aspect,zoom:1},expanded=openingSurfaceCamera(c,v),unit=c.width/v.rect.width;
   assert.deepEqual(v.surface,fixed);assert.ok(v.clip.every(n=>n>=0));
   assert.ok(Math.abs(expanded.width/expanded.height-fixed.width/fixed.height)<1e-9);
   assert.ok(Math.abs((c.left-expanded.left)/unit-v.clip[3])<1e-8);
   assert.ok(Math.abs((c.top-expanded.top)/unit-v.clip[0])<1e-8);
  }
  const settled=openingViewportGeometry(from,target,1,true);assert.deepEqual(settled.surface,target);assert.deepEqual(settled.rect,target);assert.deepEqual(settled.clip,[0,0,0,0]);
 }
});
