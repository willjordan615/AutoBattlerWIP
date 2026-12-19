// Development-only actual-art capture. No synthetic cast events or engine edits.
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createApp} from '../server/index.js';
const server=createApp();
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route(url+'/cast-review',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><canvas id="arena" style="width:390px"></canvas>'}));
 await page.goto(url+'/cast-review');
 const result=await page.evaluate(async()=>{
  const V='?v=2026-12-18-movement-efficiency-6114';
  const {entries,createGlossaryBattle,advanceDemo}=await import('/src/browser/glossary-scenarios.js'+V);
  const {CAST_KEYS}=await import('/src/engine/cast-definitions.js?v=engine-360-r16');
  const {createStandeeRenderer}=await import('/src/standee-renderer.js'+V);
  const {createAnimationMotion}=await import('/src/browser/animation-motion.js'+V);
  const {motionSnapshot,liveRenderBattle}=await import('/src/browser/render-interpolation.js'+V);
  const {drawArena}=await import('/src/browser/arena-renderer.js'+V);
  const {drawCombatEffects,drawMovementEffects}=await import('/src/browser/effects-renderer.js'+V);
  const {castCueDuration}=await import('/src/browser/vfx-cast-utilities.js'+V);
  const {createParticles,drawParticles2D}=await import('/src/browser/vfx-particles.js'+V);
  const {renderProfile,ARENA_HEADROOM}=await import('/src/performance-settings.js'+V);
  const standees=createStandeeRenderer();standees.setArmoryEnabled(true);standees.setAppearanceSeed(716);
  const deadline=performance.now()+15000;while(!standees.armoryReady()&&performance.now()<deadline)await new Promise(r=>setTimeout(r,30));
  if(!standees.armoryReady())throw Error('Actual shared art unavailable');
  const c=document.querySelector('#arena'),ctx=c.getContext('2d'),colors=['#64b3ff','#f58086','#f4d16f','#d3a2ff'];
  const results=[],images={};
  const makeSheet=()=>{const s=document.createElement('canvas');s.width=4*208;s.height=164;const g=s.getContext('2d');g.fillStyle='#171d21';g.fillRect(0,0,s.width,s.height);return [s,g];};
  for(const key of CAST_KEYS){
   const card=entries.find(e=>e.key===key);if(!card)throw Error('No catalog entry '+key);
   const [sheet,g]=makeSheet();
   for(const [preset,fps,reduced] of [['balanced',30,false],['high',60,false],['saver',30,true]]){
    const settings={preset,frameRate:fps,reducedMotion:reduced},profile=renderProfile(settings);
    c.width=Math.round(720*profile.scale);c.height=Math.round((520+ARENA_HEADROOM)*profile.scale);
    const b=createGlossaryBattle(card),motion=createAnimationMotion(),particles=createParticles(),initial=motion.decorate(b);
    let visual=initial,effects=[],release=null,wind=null,echo=null,latch=null,pullFrames=0,flightFrames=0,frames=0,poses=0,renderedCastFrames=0,drawMs=0,after=0,windShot=false;
    const capture=(i,label)=>{const x=i*208;g.fillStyle='#eee4d1';g.font='12px sans-serif';g.fillText(label,x+4,13);
     g.drawImage(c,175*profile.scale,(135+ARENA_HEADROOM)*profile.scale,370*profile.scale,260*profile.scale,x,18,200,141);};
    const draw=(rb)=>{const start=performance.now();const args={battle:rb,ctx,effects,standeeActive:true,standees,COLORS:colors,settings,profile,localSeat:0,appearance:u=>standees.projectileAppearance(u)??5,reducedMotion:reduced,animate:!reduced};
     drawArena({...args,animatePieces:true,onPieceRendered:(piece,animated)=>{if(animated&&piece.visualCast)renderedCastFrames++;},drawMovementEffects:()=>drawMovementEffects(args),drawEffects:()=>{if(!reduced)drawParticles2D(ctx,particles.active);drawCombatEffects(args);}});
     drawMs+=performance.now()-start;frames++;if(rb.units.some(u=>u.visualCast))poses++;
    };
    draw(initial);
    for(let i=0;i<210;i++){
     const before=motionSnapshot(visual);advanceDemo(b);visual=motion.decorate(b);
     const ev=b.visualEvents.filter(e=>e.cue==='castUtility'&&e.ability===key);
     if(wind===null&&ev.some(e=>e.phase==='windup'))wind=b.time;
     if(release===null&&ev.some(e=>e.phase==='release'&&!e.echoAttack))release=b.time;
     if(echo===null&&ev.some(e=>e.echoAttack))echo=b.time;
     if(latch===null&&ev.some(e=>e.phase==='latch'))latch=b.time;
     if(key==='hook'){if(b.projectiles.some(s=>s.utility==='hook'))flightFrames++;if(b.units.some(u=>u.hookPull))pullFrames++;}
     effects=effects.filter(e=>b.time-e.born<e.duration);
     for(const e of b.visualEvents){const d=e.cue==='castUtility'?castCueDuration(e):({damage:.85,heal:.85,impact:.18,attackCommit:.14,chain:.18,moduleCue:.35,mobility:.3,wallImpact:.16})[e.kind];if(d&&!(e.kind==='mobility'&&!profile.afterimages))effects.push({...e,born:b.time,duration:d});}
     effects=effects.slice(-profile.effectLimit);
     particles.sync(visual,profile,{battleIdentity:b,standeeActive:true,reducedMotion:reduced,animate:!reduced,resolveWeapon:standees.weaponPoint,resolveProjectile:standees.projectileSocket});
     if(fps===60)draw(liveRenderBattle(before,visual,.5));draw(visual);
     if(preset==='balanced'){
      if(wind!==null&&release===null&&!windShot&&(b.time-wind>=.035||['hook','stasis'].includes(key))){capture(0,key+' / cast');windShot=true;}
      if(release!==null&&after===0&&(key!=='hook'||b.time>=release+.12)){capture(1,key==='hook'?'in flight':'release');after=1;}
      if(release!==null&&after===1&&(key==='hook'?latch!==null:b.time>=release+.20)){capture(2,key==='hook'?'latch':'+200 ms');after=2;}
      if(release!==null&&after===2&&(key==='echo'?echo!==null:key==='hook'?latch!==null&&b.time>=latch+.10:b.time>=release+.65)){capture(3,key==='echo'?'actual repeat':key==='hook'?'pulling':'+650 ms');after=3;}
     }
     if(release!==null&&b.time>=release+(key==='echo'?2:1))break;
    }
    results.push({key,preset,fps,reduced,wind,release,echo,latch,pullFrames,flightFrames,frames,poses,renderedCastFrames,meanMs:Math.round(drawMs/frames*100)/100});
   }
   images[key]=sheet.toDataURL('image/jpeg',.65).split(',')[1];
  }
  return {results,images};
 });
 await mkdir('qa-artifacts/cast-visuals',{recursive:true});
 for(const [key,base64] of Object.entries(result.images)){
  await writeFile('qa-artifacts/cast-visuals/'+key+'.jpg',Buffer.from(base64,'base64'));
  // Chunked log transport permits inline inspection of actual canvas captures.
  const chunks=base64.match(/.{1,2500}/g)||[];
  for(let i=0;i<chunks.length;i++)console.log('CASTIMG '+key+' '+i+' '+chunks[i]);
 }
 await writeFile('qa-artifacts/cast-visuals/results.json',JSON.stringify(result.results,null,2));
 console.log('CASTRESULT '+JSON.stringify(result.results));
 assert.deepEqual(errors,[]);
 assert.ok(result.results.every(r=>r.renderedCastFrames>0),'real shared cast poses stay animated with reduced motion');
 assert.ok(result.results.filter(r=>r.key==='hook').every(r=>r.latch>r.release&&r.flightFrames>0&&r.pullFrames>0),'Hook must show flight, delayed contact and pull in every preset');
 assert.ok(result.results.every(r=>r.wind!==null&&r.release!==null),'every real lesson casts and resolves');
 assert.ok(result.results.filter(r=>r.key==='echo').every(r=>r.echo!==null),'Echo actual second attack observed');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
