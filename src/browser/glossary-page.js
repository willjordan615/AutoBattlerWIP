import {createGlossaryCarousel} from './glossary-carousel.js?v=2026-12-18-movement-efficiency-6114';
import {createResourceGovernor,createSceneClock} from './resource-governor.js?v=2026-12-18-movement-efficiency-6114';
import {visualCue} from './visual-cues.js?v=2026-12-18-movement-efficiency-6114';
import {fullFieldBacking,TEAM_COLORS} from './render-surface.js?v=2026-12-18-movement-efficiency-6114';
import {entries,GROUPS,DUAL,createGlossaryBattle,advanceDemo,demoStats,demoNote} from './glossary-scenarios.js?v=2026-12-18-movement-efficiency-6114';
import {initialRule,observeBenefit} from './glossary-evidence.js?v=2026-12-18-movement-efficiency-6114';
import {STEP} from '../simulation.js?v=engine-360-r16';
import {loadSettings,renderProfile,ARENA_HEADROOM} from '../performance-settings.js?v=2026-12-18-movement-efficiency-6114';
import {createStandeeRenderer} from '../standee-renderer.js?v=2026-12-18-movement-efficiency-6114';
import {createAnimationMotion} from './animation-motion.js?v=2026-12-18-movement-efficiency-6114';
import {motionSnapshot,liveRenderBattle} from './render-interpolation.js?v=2026-12-18-movement-efficiency-6114';
import {drawArena} from './arena-renderer.js?v=2026-12-18-movement-efficiency-6114';
import {drawCombatEffects,drawMovementEffects} from './effects-renderer.js?v=2026-12-18-movement-efficiency-6114';
import {createParticles,drawParticles2D} from './vfx-particles.js?v=2026-12-18-movement-efficiency-6114';
import {sceneSummonPose} from './summoning.js?v=2026-12-18-movement-efficiency-6114';
export function createGlossaryPlayer({root,canvas,sharedStandees=null,graphics=loadSettings(),external=false,particleGPU=null,onPlaybackChange=()=>{}}){
const $=id=>root.querySelector('#'+id),ctx=canvas.getContext('2d'),settings={...graphics};
settings.reducedMotion=settings.reducedMotion||!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const governor=createResourceGovernor();let profile=governor.profile(renderProfile(settings),'codex');const illustrated=settings.theme!=='classic',COLORS=TEAM_COLORS;
const standees=sharedStandees||createStandeeRenderer({onReady:()=>draw()}),motion=createAnimationMotion(),particles=createParticles();
let selected=entries.find(x=>x.key==='chain')||entries[0],enabled=true,active=false,paused=false,battle=null,visual=null,previous=null,effects=[],last=0,acc=0,nextDraw=0,frame=0,ended=false,lastStats=-1,observed=null,firstObserved=null,attackFrames=0,mobilityFrames=0;
const DEMO_SETTLE_MS=100,DEMO_ARRIVAL_MS=420,DEMO_EXIT_MS=620,DEMO_EMPTY_MS=220,REDUCED_FADE_MS=320;
let demoPhase='play',phaseElapsed=0,demoCycle=0,initialHostArrival=false,pendingOutcome=null,presentationTime=0;
function phasePose(){
 if(demoPhase==='empty')return {opacity:0,glow:0,motes:0,progress:1};
 if(!['in','out'].includes(demoPhase))return null;
 const t=Math.min(1,phaseElapsed/(settings.reducedMotion?REDUCED_FADE_MS:demoPhase==='in'?DEMO_ARRIVAL_MS:DEMO_EXIT_MS));
 if(settings.reducedMotion)return {opacity:demoPhase==='in'?t:1-t,glow:0,motes:0,progress:t};
 const pose=sceneSummonPose(t,demoPhase,{saver:profile.qualityFps<=20});
 // A short descending materialization is visibly active even before tick zero advances.
 return demoPhase==='in'?{...pose,actorLift:24*Math.pow(1-t,2)}:{...pose,actorLift:24*t*t};
}
function updateStats(){if(!battle)return;const s=demoStats(battle),n=v=>Number(v.toFixed(1));const rows=['HP '+n(s.hp)+' / '+n(s.maxHp),'Damage '+n(s.damage),'Defense '+n(s.defense),'Speed '+n(s.speed),'Reach '+n(s.range),'Target '+s.target];if(selected.key==='inspiration'&&s.cooldown!==null)rows.push('Ally cooldown '+n(s.cooldown)+'s');$('stats').replaceChildren(...rows.map(value=>{const el=document.createElement('span');el.textContent=value;return el;}));}
function draw(alpha=1,sceneSummon=null){if(!active||!battle||document.hidden||!ctx)return;
 const ownPose=phasePose();sceneSummon=sceneSummon?(ownPose?{...sceneSummon,opacity:Math.min(sceneSummon.opacity,ownPose.opacity)}:sceneSummon):ownPose;
 canvas.dataset.codexDemoPhase=demoPhase;canvas.dataset.codexDemoCycle=String(demoCycle);canvas.dataset.codexDemoOpacity=String(sceneSummon?.opacity??1);canvas.dataset.codexDemoLift=String(sceneSummon?.actorLift??0);standees.setAppearanceSeed(716);const headroom=illustrated?ARENA_HEADROOM:0;
 fullFieldBacking(canvas,profile.scale,headroom);if(!external)canvas.style.aspectRatio='720 / '+(520+headroom);
 const sampled=liveRenderBattle(previous,visual,alpha),b=sceneSummon?{...sampled,units:sceneSummon.opacity<=0?[]:sampled.units,projectiles:[],zones:[]}:sampled,appearance=u=>illustrated?(standees.projectileAppearance(u)??5):0;
 const args={battle:b,ctx,effects,standeeActive:illustrated,standees,COLORS,appearance,reducedMotion:settings.reducedMotion,animate:!settings.reducedMotion};
 canvas.dataset.tick=String(battle.tick);canvas.dataset.codexTick=String(battle.tick);drawArena({...args,telemetryScene:'codex',telemetryActive:!paused,profile,presentationTime:settings.reducedMotion?null:presentationTime,localSeat:0,inspected:null,settings,sceneSummon,animatePieces:true,onPieceRendered:(piece,animated)=>{if(animated&&standees.armoryReady()){if(piece.attackPhase)attackFrames++;if(piece.visualMobility)mobilityFrames++;}},drawMovementEffects:()=>{if(!sceneSummon)drawMovementEffects(args);},drawEffects:()=>{if(sceneSummon)return;if(!settings.reducedMotion&&particles.active.length&&!particleGPU?.draw(ctx,particles.active,profile.scale,headroom))drawParticles2D(ctx,particles.active);effects=drawCombatEffects(args);}});
 canvas.dataset.codexAttackFrames=String(attackFrames);canvas.dataset.codexMobilityFrames=String(mobilityFrames);
 if(lastStats<0||battle.time-lastStats>=.25){updateStats();lastStats=battle.time;}
}
function reset({automatic=false,hostArrival=initialHostArrival}={}){
 sceneClock.cancel();frame=0;motion.reset();particles.clear();effects=[];attackFrames=0;mobilityFrames=0;
 battle=createGlossaryBattle(selected,{enabled,type:DUAL.has(selected.key)?$('chassis').value:null});
 if(!automatic){
  const comparison=createGlossaryBattle(selected,{enabled:false,type:DUAL.has(selected.key)?$('chassis').value:null});
  const equipped=enabled?battle:createGlossaryBattle(selected,{enabled:true,type:DUAL.has(selected.key)?$('chassis').value:null});
  $('rule').textContent=initialRule(selected,equipped,comparison).join(' · ');
 }observed=null;firstObserved=null;
 pendingOutcome=enabled?'Waiting for the module’s effect…':'Control: module not equipped.';
 demoPhase=paused||hostArrival?'play':'in';phaseElapsed=0;demoCycle++;
 // Keep the observed result visible across the automatic exit and the next arrival.
 if(!automatic||demoPhase==='play'){$('outcome').textContent=pendingOutcome;pendingOutcome=null;}
 visual=motion.decorate(battle);previous=null;ended=false;last=performance.now();acc=0;nextDraw=0;lastStats=-1;draw();schedule();
}
function step(){previous=motionSnapshot(visual);const result=advanceDemo(battle);visual=motion.decorate(battle);effects=effects.filter(e=>battle.time-e.born<e.duration);
 for(const e of battle.visualEvents){const cue=visualCue(e,battle.time,{...profile,damageNumbers:true,reducedMotion:settings.reducedMotion});if(cue)effects.push(cue);}
 effects=effects.slice(-profile.effectLimit);
 particles.sync(visual,profile,{battleIdentity:battle,standeeActive:illustrated,reducedMotion:settings.reducedMotion,animate:!settings.reducedMotion&&profile.qualityFps>20,appearance:u=>illustrated?(standees.projectileAppearance(u)??5):0,resolveWeapon:standees.weaponPoint,resolveProjectile:standees.projectileSocket});
 if(enabled){const next=observeBenefit(selected,battle,observed);if(next){if(firstObserved===null)firstObserved=battle.time;observed=next;$('outcome').textContent=next.label;}}
 // End the lesson just after its teaching moment, not after an unrelated fight.
 if(result||battle.time>=7||firstObserved!==null&&battle.time>=firstObserved+1.8){ended=true;lastStats=-1;if(enabled&&!observed)$('outcome').textContent='No activation observed in this example.';}
}
const sceneClock=createSceneClock();
function schedule(){if(!external)sceneClock.schedule(loop,{active:active&&!paused,visible:!document.hidden,fps:profile.fps,sleep:true});}
function loop(now){
 frame=0;if(!active||paused||document.hidden)return;
 if(now<nextDraw){schedule();return;}
 const workStart=performance.now(),elapsed=Math.min(150,Math.max(0,now-last));last=now;presentationTime+=elapsed/1000;nextDraw=now+1000/profile.fps;
 if(demoPhase!=='play'){
  phaseElapsed+=elapsed;
  if(demoPhase==='in'){
   const duration=settings.reducedMotion?REDUCED_FADE_MS:DEMO_ARRIVAL_MS;
   if(phaseElapsed>=duration){
    const overrun=phaseElapsed-duration;demoPhase='play';phaseElapsed=0;acc=overrun/1000;
    if(pendingOutcome!==null){$('outcome').textContent=pendingOutcome;pendingOutcome=null;}
    // Start the real opening on this render, rather than holding a fully opaque tick-zero pose.
    step();acc=Math.max(0,acc-STEP);if(ended){demoPhase='settle';previous=null;acc=0;}
   }
   draw(1);
  }else if(demoPhase==='settle'){
   if(phaseElapsed>=DEMO_SETTLE_MS){
    demoPhase='out';phaseElapsed=0;
   }
   draw(1);
  }else if(demoPhase==='out'){
   if(phaseElapsed>=(settings.reducedMotion?REDUCED_FADE_MS:DEMO_EXIT_MS)){demoPhase='empty';phaseElapsed=0;}
   draw(1);
  }else if(demoPhase==='empty'){
   if(phaseElapsed>=DEMO_EMPTY_MS){reset({automatic:true});return;}
   draw(1);
  }
 }else{
  acc+=elapsed/1000;let n=0;while(acc>=STEP&&n++<6&&!ended){step();acc-=STEP;}
  if(ended){demoPhase='settle';phaseElapsed=0;previous=null;acc=0;}
  draw(ended?1:Math.min(1,acc/STEP));
 }
 governor.observe({now,work:performance.now()-workStart,fps:profile.fps,preset:settings.preset});profile=governor.profile(renderProfile(settings),'codex');
 schedule();
}
const {renderList,cancelRing}=createGlossaryCarousel({$,entries,GROUPS,settings,getSelected:()=>selected,select});
function select(card,direction=0){selected=card;enabled=true;$('kind').textContent=GROUPS[card.kind];$('name').textContent=card.title;$('detail').textContent=card.detail;$('note').textContent=demoNote(card);$('chassisLabel').hidden=!DUAL.has(card.key);$('chassis').value='ranged';$('compare').textContent='Without module';$('compare').setAttribute('aria-pressed','false');renderList(direction);reset();}
$('replay').onclick=()=>{if(paused){paused=false;syncPause();}reset();onPlaybackChange();};$('compare').onclick=()=>{enabled=!enabled;$('compare').textContent=enabled?'Without module':'With module';$('compare').setAttribute('aria-pressed',String(!enabled));reset();};$('chassis').onchange=reset;
function syncPause(){$('codexPause').textContent=paused?'Play':'Pause';$('codexPause').setAttribute('aria-pressed',String(paused));}
$('codexPause').onclick=()=>{paused=!paused;syncPause();if(paused){sceneClock.cancel();frame=0;}else{last=performance.now();schedule();}onPlaybackChange();};
function refresh(){governor.suspend();if(!active)return;last=performance.now();nextDraw=0;draw();schedule();}
let resizeObserver=null;
function fitPanel(){if(!external||!active||!root.getBoundingClientRect)return;const bounds=root.parentElement.getBoundingClientRect(),court=canvas.getBoundingClientRect();const gap=Math.max(0,Math.floor(bounds.top-court.bottom-8));root.style.setProperty('--codex-extra',Math.min(gap,180)+'px');}
function start({hostArrival=false}={}){active=true;paused=false;syncPause();initialHostArrival=hostArrival;select(selected);initialHostArrival=false;if(external){fitPanel();if(typeof ResizeObserver==='function'){resizeObserver=new ResizeObserver(fitPanel);resizeObserver.observe(canvas);resizeObserver.observe(root.parentElement);resizeObserver.observe(canvas.parentElement);}globalThis.addEventListener?.('resize',fitPanel);}}
function stop(){governor.suspend();delete canvas.dataset.codexDemoPhase;delete canvas.dataset.codexDemoCycle;delete canvas.dataset.codexDemoOpacity;delete canvas.dataset.codexDemoLift;cancelRing();resizeObserver?.disconnect();resizeObserver=null;if(external)globalThis.removeEventListener?.('resize',fitPanel);active=false;sceneClock.cancel();frame=0;particles.clear();effects=[];}
if(!sharedStandees)standees.setArmoryEnabled(illustrated);
return {start,stop,refresh,draw,frame:loop,get targetFps(){return profile.fps;},get active(){return active;},get playing(){return active&&!paused;}};
}
// Legacy direct links use the identical player.
const standaloneCanvas=globalThis.document?.querySelector?.('#demo');
if(standaloneCanvas){const player=createGlossaryPlayer({root:document,canvas:standaloneCanvas});player.start();document.addEventListener('visibilitychange',()=>{if(!document.hidden)player.refresh();});window.addEventListener('pageshow',()=>player.refresh());}
