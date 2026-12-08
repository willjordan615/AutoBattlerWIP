// Menu-only encounter data. The game owns the shared canvas and frame scheduler.
import {STEP} from '../simulation.js?v=engine-360-r16';
import {ARENA_HEADROOM} from '../performance-settings.js?v=2026-12-08-menu-showcase-564';
import {createMenuEncounter,readMenuSquad} from './menu-encounter.js?v=2026-12-08-menu-showcase-564';
import {createAnimationMotion} from './animation-motion.js?v=2026-12-08-menu-showcase-564';
import {motionSnapshot,liveRenderBattle} from './render-interpolation.js?v=2026-12-08-menu-showcase-564';
import {drawArena} from './arena-renderer.js?v=2026-12-08-menu-showcase-564';
import {drawCombatEffects,drawMovementEffects} from './effects-renderer.js?v=2026-12-08-menu-showcase-564';
import {createParticles,drawParticles2D} from './vfx-particles.js?v=2026-12-08-menu-showcase-564';
import {defeatVariant,DEFEAT_DURATION} from './defeat-visual.js?v=2026-12-08-menu-showcase-564';

import {createMenuShowcase} from './menu-showcase.js?v=2026-12-08-menu-showcase-564';
import {highFiveHandPoint} from '../standee-renderer.js?v=2026-12-08-menu-showcase-564';

const durations={damage:.85,dotDamage:.85,impact:.18,wallImpact:.16,attackCommit:.14,chain:.18,moduleCue:.35,mobility:.3};
export function createMenuScene({canvas,control,standees,settingsFor,profileFor,illustratedFor,colors,storage,seedFor,onPlaybackChange=()=>{}}){
 const ctx=canvas.getContext('2d'),particles=createParticles();
 let active=false,encounter=null,seed=0,last=0,nextDraw=0,acc=0,visual=null,previous=null,effects=[],pausedOverride=null,attacks=0,defeats=0;
 const motion=createAnimationMotion({chooseEmote:(u,g,n)=>standees.emoteFor(u,g,1,n)});
 const showcase=createMenuShowcase({emotesFor:(u,g)=>standees.emotesFor(u,g),handPoint:highFiveHandPoint});
 const reduced=()=>settingsFor().reducedMotion||!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const showcaseEnabled=()=>illustratedFor()&&!reduced();
 const paused=()=>pausedOverride??reduced();
 const updateControl=()=>{if(!control)return;const stop=paused();control.textContent=stop?'Play arena':'Pause arena';control.setAttribute('aria-pressed',String(stop));canvas.dataset.paused=String(stop);};
 const menuProfile=()=>{const p=profileFor();return {...p,fps:Math.min(30,p.fps),scale:Math.min(1,p.scale),effectLimit:Math.min(64,p.effectLimit),damageNumbers:false};};
 function reset(){
  seed=seedFor();encounter=createMenuEncounter(readMenuSquad(storage),seed);
  attacks=0;defeats=0;showcase.reset();motion.reset();visual=motion.decorate(encounter.battle);previous=null;nextDraw=0;effects=[];particles.clear();acc=0;last=performance.now();
 }
 function step(p){
  previous=motionSnapshot(visual);
  const enabled=showcaseEnabled();
  const dead=encounter.step({holdSpawns:showcase.holdSpawns(encounter.battle.time,enabled)}),b=encounter.battle;
  showcase.update(b,enabled);
  attacks+=b.visualEvents.filter(e=>e.kind==='attackRelease').length;defeats+=dead.length;
  visual=motion.decorate(b);
  effects=effects.filter(e=>b.time-e.born<e.duration);
  for(const u of dead)effects.push({kind:'defeat',id:u.id,type:u.type,owner:u.owner,x:u.x,y:u.y,
   facing:u.facing,direction:Math.cos(u.facing||0)>=0?-1:1,variant:defeatVariant(u.id,b.tick,1),born:b.time,duration:DEFEAT_DURATION});
  for(const e of b.visualEvents){
   if(!durations[e.kind]||e.kind==='damage'||e.kind==='dotDamage'||e.kind==='mobility'&&!p.afterimages)continue;
   effects.push({...e,born:b.time,duration:durations[e.kind]});
  }
  if(effects.length>p.effectLimit)effects=effects.slice(-p.effectLimit);
  const standeeActive=illustratedFor();
  particles.sync(visual,p,{battleIdentity:b,standeeActive,reducedMotion:false,
   appearance:u=>standeeActive?(standees.projectileAppearance(u)??5):0,
   resolveWeapon:standees.weaponPoint,resolveProjectile:standees.projectileSocket});
 }
 function draw(alpha=1){
  if(!active||!encounter||document.hidden||!ctx||!canvas.ownerDocument)return;
  const settings={...settingsFor(),reducedMotion:reduced()},profile=menuProfile(),standeeActive=illustratedFor();
  const rect=canvas.getBoundingClientRect();
  if(rect.width<1||rect.height<1)return;
  const sampled=liveRenderBattle(previous,visual,alpha),battle=showcaseEnabled()?showcase.pose(sampled):sampled;
  // Exact same full-world projection as the normal overview. CSS fits it uniformly.
  const headroom=standeeActive?ARENA_HEADROOM:0;
  canvas.dataset.tick=String(battle.tick);canvas.dataset.attacks=String(attacks);canvas.dataset.defeats=String(defeats);
  canvas.dataset.celebrations=String(showcase.started);
  canvas.dataset.menuEmotes=battle.units.filter(u=>u.owner===0&&u.visualEmote?.id&&u.x>=0&&u.x<=720&&u.y>=-headroom&&u.y<=520).map(u=>u.visualEmote.id).join(',');
  canvas.dataset.visibleEnemies=String(battle.units.filter(u=>u.owner===1&&u.hp>0&&u.x>=0&&u.x<=720&&u.y>=-headroom&&u.y<=520).length);
  const w=Math.max(1,Math.round(720*profile.scale)),h=Math.max(1,Math.round((520+headroom)*profile.scale));
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
  standees.setAppearanceSeed(seed);
  const appearance=u=>standeeActive?(standees.projectileAppearance(u)??5):0;
  const args={battle,ctx,effects,standeeActive,standees,COLORS:colors,appearance,reducedMotion:settings.reducedMotion,animate:!settings.reducedMotion&&profile.qualityFps>20};
  drawArena({ctx,profile,standeeActive,standees,battle,COLORS:colors,localSeat:-1,inspected:null,settings,showLabels:false,animatePieces:!settings.reducedMotion,appearance,defeats:effects,
   drawMovementEffects:()=>drawMovementEffects(args),
   drawEffects:()=>{if(!settings.reducedMotion&&profile.qualityFps>20)drawParticles2D(ctx,particles.active);effects=drawCombatEffects(args);}});
  canvas.dataset.renderedTick=String(battle.tick);
  canvas.dataset.poseSignature=battle.units.map(u=>[u.id,Math.round(u.x),Math.round(u.y),u.attack?.phase||'',Math.round((u.attack?.elapsed||0)*100),Math.round((u.gaitPhase||0)*10),u.visualEmote?.id||''].join(':')).join('|');
 }
 function frame(now){
  if(!active||document.hidden||paused()||!canvas.ownerDocument)return;
  if(now<nextDraw-1)return;
  const p=menuProfile();nextDraw=now+1000/p.fps;
  acc+=Math.min(.25,Math.max(0,(now-last)/1000));last=now;
  let count=0;while(acc>=STEP&&count++<8){step(p);acc-=STEP;}
  draw(acc/STEP);
 }
 function refresh(){
  if(!active||document.hidden)return;
  if(!encounter)reset();
  last=performance.now();nextDraw=0;acc=0;
  updateControl();draw();onPlaybackChange();
 }
 function sync(enabled){
  if(!enabled){active=false;encounter=null;particles.clear();if(control)control.hidden=true;return;}
  if(active)return;
  active=true;if(control)control.hidden=false;reset();refresh();
 }
 if(control)control.onclick=()=>{pausedOverride=!paused();refresh();};
 globalThis.addEventListener?.('resize',()=>{if(active)draw();});
 globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.addEventListener?.('change',()=>{pausedOverride=null;refresh();});
 return {sync,refresh,draw,frame,get playing(){return active&&!paused();}};
}
