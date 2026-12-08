import {entries,GROUPS,DUAL,createGlossaryBattle,advanceDemo,demoStats,demoNote} from './glossary-scenarios.js?v=2026-12-08-codex-584';
import {initialRule,observeBenefit} from './glossary-evidence.js?v=2026-12-08-codex-584';
import {STEP} from '../simulation.js?v=engine-360-r16';
import {loadSettings,renderProfile,ARENA_HEADROOM} from '../performance-settings.js?v=2026-12-08-codex-584';
import {createStandeeRenderer} from '../standee-renderer.js?v=2026-12-08-codex-584';
import {createAnimationMotion} from './animation-motion.js?v=2026-12-08-codex-584';
import {motionSnapshot,liveRenderBattle} from './render-interpolation.js?v=2026-12-08-codex-584';
import {drawArena} from './arena-renderer.js?v=2026-12-08-codex-584';
import {drawCombatEffects,drawMovementEffects} from './effects-renderer.js?v=2026-12-08-codex-584';
import {createParticles,drawParticles2D} from './vfx-particles.js?v=2026-12-08-codex-584';
import {moduleMask} from './module-glyphs.js?v=2026-12-08-codex-584';
export function createGlossaryPlayer({root,canvas,sharedStandees=null,graphics=loadSettings(),external=false,particleGPU=null,onPlaybackChange=()=>{}}){
const $=id=>root.querySelector('#'+id),ctx=canvas.getContext('2d'),settings={...graphics};
settings.reducedMotion=settings.reducedMotion||!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const profile=renderProfile(settings),illustrated=settings.theme!=='classic',COLORS=['#64b3ff','#f58086','#f4d16f','#d3a2ff'];
const standees=sharedStandees||createStandeeRenderer({onReady:()=>draw()}),motion=createAnimationMotion(),particles=createParticles();
const durations={damage:.85,heal:.85,impact:.18,wallImpact:.16,attackCommit:.14,chain:.18,moduleCue:.35,mobility:.3,repulsion:.35};
let selected=entries.find(x=>x.key==='chain')||entries[0],enabled=true,active=false,paused=false,battle=null,visual=null,previous=null,effects=[],last=0,acc=0,nextDraw=0,frame=0,ended=false,lastStats=-1,observed=null,firstObserved=null,attackFrames=0,mobilityFrames=0;
function updateStats(){if(!battle)return;const s=demoStats(battle),n=v=>Number(v.toFixed(1));const rows=['HP '+n(s.hp)+' / '+n(s.maxHp),'Damage '+n(s.damage),'Defense '+n(s.defense),'Speed '+n(s.speed),'Reach '+n(s.range),'Target '+s.target];if(selected.key==='inspiration'&&s.cooldown!==null)rows.push('Ally cooldown '+n(s.cooldown)+'s');$('stats').replaceChildren(...rows.map(value=>{const el=document.createElement('span');el.textContent=value;return el;}));}
function draw(alpha=1,sceneSummon=null){if(!active||!battle||document.hidden||!ctx)return;standees.setAppearanceSeed(716);const headroom=illustrated?ARENA_HEADROOM:0;
 const w=Math.round(720*profile.scale),h=Math.round((520+headroom)*profile.scale);if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;if(!external)canvas.style.aspectRatio='720 / '+(520+headroom);
 const sampled=liveRenderBattle(previous,visual,alpha),b=sceneSummon?{...sampled,projectiles:[],zones:[]}:sampled,appearance=u=>illustrated?(standees.projectileAppearance(u)??5):0;
 const args={battle:b,ctx,effects,standeeActive:illustrated,standees,COLORS,appearance,reducedMotion:settings.reducedMotion,animate:!settings.reducedMotion};
 canvas.dataset.tick=String(battle.tick);canvas.dataset.codexTick=String(battle.tick);drawArena({...args,profile,localSeat:0,inspected:null,settings,sceneSummon,animatePieces:true,onPieceRendered:(piece,animated)=>{if(animated&&standees.armoryReady()){if(piece.attackPhase)attackFrames++;if(piece.visualMobility)mobilityFrames++;}},drawMovementEffects:()=>{if(!sceneSummon)drawMovementEffects(args);},drawEffects:()=>{if(sceneSummon)return;if(!settings.reducedMotion&&particles.active.length&&!particleGPU?.draw(ctx,particles.active,profile.scale,headroom))drawParticles2D(ctx,particles.active);effects=drawCombatEffects(args);}});
 canvas.dataset.codexAttackFrames=String(attackFrames);canvas.dataset.codexMobilityFrames=String(mobilityFrames);
 if(lastStats<0||battle.time-lastStats>=.25||ended){updateStats();lastStats=battle.time;}
}
function reset(){cancelAnimationFrame(frame);frame=0;motion.reset();particles.clear();effects=[];attackFrames=0;mobilityFrames=0;battle=createGlossaryBattle(selected,{enabled,type:DUAL.has(selected.key)?$('chassis').value:null});const comparison=createGlossaryBattle(selected,{enabled:false,type:DUAL.has(selected.key)?$('chassis').value:null});const equipped=enabled?battle:createGlossaryBattle(selected,{enabled:true,type:DUAL.has(selected.key)?$('chassis').value:null});$('rule').textContent=initialRule(selected,equipped,comparison).join(' · ');observed=null;firstObserved=null;$('outcome').textContent=enabled?'Waiting for the module’s effect…':'Control: module not equipped.';visual=motion.decorate(battle);previous=null;ended=false;last=performance.now();acc=0;nextDraw=0;lastStats=-1;draw();schedule();}
function step(){previous=motionSnapshot(visual);const result=advanceDemo(battle);visual=motion.decorate(battle);effects=effects.filter(e=>battle.time-e.born<e.duration);
 for(const e of battle.visualEvents){if(durations[e.kind]&&(e.kind!=='mobility'||profile.afterimages))effects.push({...e,born:battle.time,duration:durations[e.kind]});}
 effects=effects.slice(-profile.effectLimit);
 particles.sync(visual,profile,{battleIdentity:battle,standeeActive:illustrated,reducedMotion:settings.reducedMotion,animate:!settings.reducedMotion&&profile.qualityFps>20,appearance:u=>illustrated?(standees.projectileAppearance(u)??5):0,resolveWeapon:standees.weaponPoint,resolveProjectile:standees.projectileSocket});
 if(enabled){const next=observeBenefit(selected,battle,observed);if(next){if(firstObserved===null)firstObserved=battle.time;observed=next;$('outcome').textContent=next.label;}}
 // End the lesson just after its teaching moment, not after an unrelated fight.
 if(result||battle.time>=7||firstObserved!==null&&battle.time>=firstObserved+1.8){ended=true;if(enabled&&!observed)$('outcome').textContent='No activation observed in this example.';}
}
function schedule(){if(!external&&active&&!frame&&!paused&&!document.hidden)frame=requestAnimationFrame(loop);}
function loop(now){frame=0;if(!active||paused||document.hidden)return;if(ended){if(now-last>=2200){reset();return;}schedule();return;}
 if(now>=nextDraw){acc+=Math.min(.15,Math.max(0,(now-last)/1000));last=now;nextDraw=now+1000/profile.fps;let n=0;while(acc>=STEP&&n++<6&&!ended){step();acc-=STEP;}draw(Math.min(1,acc/STEP));}schedule();}
let category='all',matching=[],swipeStart=null,ignoreClickUntil=0;
function rotate(delta){if(matching.length<2)return;const i=matching.indexOf(selected);select(matching[(i+delta+matching.length)%matching.length]);}
function renderList(){
 const q=$('search').value.trim().toLowerCase();
 matching=entries.filter(x=>(category==='all'||x.kind===category)&&(!q||(x.title+' '+x.summary+' '+x.detail).toLowerCase().includes(q)));
 const index=matching.indexOf(selected),ring=$('entries');
 if(matching.length&&index<0){select(matching[0]);return;}
 $('count').textContent=matching.length?(index+1)+' / '+matching.length+' modules':'No matching modules';
 $('prevEntry').disabled=$('nextEntry').disabled=matching.length<2;
 for(const button of $('category').children)button.setAttribute('aria-pressed',String(button.dataset.category===category));
 ring.dataset.reducedMotion=String(settings.reducedMotion);
 const focusInside=ring.contains(document.activeElement);
 const offsets=matching.length>=5?[-2,-1,0,1,2]:matching.length===4?[-1,0,1,2]:matching.length===3?[-1,0,1]:matching.length===2?[0,1]:matching.length?[0]:[];
 const buttons=offsets.map(offset=>{
  const card=matching[(index+offset+matching.length)%matching.length],button=document.createElement('button');
  button.type='button';button.className='codex-medallion';button.dataset.offset=String(offset);button.dataset.kind=card.kind;
  button.setAttribute('aria-current',String(offset===0));button.setAttribute('aria-label',card.title);button.title=card.title;
  const glyph=document.createElement('span');glyph.className='codex-glyph';glyph.setAttribute('aria-hidden','true');
  const mask=moduleMask(card.key);if(mask){glyph.style.maskImage=mask;glyph.style.webkitMaskImage=mask;}else glyph.textContent=card.title.slice(0,1);
  const icon=document.createElement('span');icon.className='codex-icon';icon.append(glyph);
  const name=document.createElement('span');name.className='codex-module-name';name.textContent=card.title;button.append(icon,name);
  button.onclick=()=>{if(performance.now()>=ignoreClickUntil&&card!==selected)select(card);};
  return button;
 });
 ring.replaceChildren(...buttons);
 if(!buttons.length){const empty=document.createElement('span');empty.className='codex-empty';empty.textContent='No modules found';ring.append(empty);}
 if(focusInside)ring.querySelector('[aria-current=true]')?.focus({preventScroll:true});
}
function select(card){selected=card;enabled=true;$('kind').textContent=GROUPS[card.kind];$('name').textContent=card.title;$('detail').textContent=card.detail;$('note').textContent=demoNote(card);$('chassisLabel').hidden=!DUAL.has(card.key);$('chassis').value='ranged';$('compare').textContent='Without module';$('compare').setAttribute('aria-pressed','false');renderList();reset();}
$('category').replaceChildren(...[['all','All'],...Object.entries(GROUPS)].map(([key,name])=>{
 const button=document.createElement('button');button.type='button';button.className='secondary';button.dataset.category=key;button.textContent=({unit:'Recruits',utility:'Active',passive:'Passive',morphology:'Morph'})[key]||name;button.setAttribute('aria-label',name);button.onclick=()=>{category=key;renderList();};return button;
}));
$('prevEntry').onclick=()=>rotate(-1);$('nextEntry').onclick=()=>rotate(1);
$('entries').addEventListener('keydown',event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();rotate(event.key==='ArrowLeft'?-1:1);}});
$('entries').addEventListener('touchstart',event=>{const t=event.changedTouches[0];swipeStart={x:t.clientX,y:t.clientY};},{passive:true});
$('entries').addEventListener('touchcancel',()=>{swipeStart=null;},{passive:true});
$('entries').addEventListener('touchend',event=>{if(!swipeStart)return;const t=event.changedTouches[0],dx=t.clientX-swipeStart.x,dy=t.clientY-swipeStart.y;swipeStart=null;if(Math.abs(dx)>28&&Math.abs(dx)>Math.abs(dy)*1.3){ignoreClickUntil=performance.now()+350;rotate(dx<0?1:-1);}},{passive:true});
$('search').oninput=()=>{const exact=entries.find(x=>x.title.toLowerCase()===$('search').value.trim().toLowerCase()&&(category==='all'||x.kind===category));if(exact&&exact!==selected)select(exact);else renderList();};$('replay').onclick=()=>{if(paused){paused=false;syncPause();}reset();onPlaybackChange();};$('compare').onclick=()=>{enabled=!enabled;$('compare').textContent=enabled?'Without module':'With module';$('compare').setAttribute('aria-pressed',String(!enabled));reset();};$('chassis').onchange=reset;
function syncPause(){$('codexPause').textContent=paused?'Play':'Pause';$('codexPause').setAttribute('aria-pressed',String(paused));}
$('codexPause').onclick=()=>{paused=!paused;syncPause();if(paused){cancelAnimationFrame(frame);frame=0;}else{last=performance.now();schedule();}onPlaybackChange();};
function refresh(){if(!active)return;last=performance.now();nextDraw=0;draw();schedule();}
let resizeObserver=null;
function fitPanel(){if(!external||!active||!root.getBoundingClientRect)return;const bounds=root.parentElement.getBoundingClientRect(),court=canvas.getBoundingClientRect();const gap=Math.max(0,Math.floor(bounds.top-court.bottom-8));root.style.setProperty('--codex-extra',Math.min(gap,180)+'px');}
function start(){active=true;paused=false;syncPause();select(selected);if(external){fitPanel();if(typeof ResizeObserver==='function'){resizeObserver=new ResizeObserver(fitPanel);resizeObserver.observe(canvas);resizeObserver.observe(root.parentElement);resizeObserver.observe(canvas.parentElement);}globalThis.addEventListener?.('resize',fitPanel);}}
function stop(){resizeObserver?.disconnect();resizeObserver=null;if(external)globalThis.removeEventListener?.('resize',fitPanel);active=false;cancelAnimationFrame(frame);frame=0;particles.clear();effects=[];}
if(!sharedStandees)standees.setArmoryEnabled(illustrated);
return {start,stop,refresh,draw,frame:loop,get active(){return active;},get playing(){return active&&!paused;}};
}
// Legacy direct links use the identical player.
const standaloneCanvas=globalThis.document?.querySelector?.('#demo');
if(standaloneCanvas){const player=createGlossaryPlayer({root:document,canvas:standaloneCanvas});player.start();document.addEventListener('visibilitychange',()=>{if(!document.hidden)player.refresh();});window.addEventListener('pageshow',()=>player.refresh());}
