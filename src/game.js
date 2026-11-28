import {CHASSIS,ARENAS,STEP,tick,rng,radiusOf} from './simulation.js?v=engine-360-r11';
import {createMatch,draftPool,assign,skipDraft,legal,canEquip,beginCombat,completeCombat} from './headless.js?v=engine-360-r11';
import {cardDetail,cardSummary} from './module-info.js?v=engine-360-r11';
import {chooseCpuDraft} from './draft-ai.js?v=engine-360-r11';
import {isUtilityAfterimage,AFTERIMAGE_DURATION} from './mobility-visual.js?v=engine-360-r11';
import {QuickClient,savedSession} from './quick-client.js?v=2026-11-28-architecture-510';
import {analyticsPreference,createPlayAnalytics} from './play-analytics.js?v=2026-11-28-architecture-510';
import {loadGuest} from './guest-client.js?v=2026-11-28-architecture-510';
import {attachRandom,saveSolo,loadSolo,clearSolo,recordSolo} from './solo-storage.js?v=2026-11-28-architecture-510';
import {setupHistory} from './history-client.js?v=2026-11-28-architecture-510';
import {setupAccounts} from './account-client.js?v=2026-11-28-architecture-510';
import {loadSettings,renderProfile,arenaPoint,createFrameGate,createPerformanceAdvisor} from './performance-settings.js?v=2026-11-28-architecture-510';
import {createSettingsUI} from './settings-ui.js?v=2026-11-28-architecture-510';
import {createScreenWakeLock,shouldKeepAwake} from './wake-lock.js?v=2026-11-28-architecture-510';
import {createStandeeRenderer} from './standee-renderer.js?v=2026-11-28-architecture-510';
import {createAudioManager} from './audio-manager.js?v=2026-11-28-architecture-510';
import {createMusicManager} from './music-manager.js?v=2026-11-28-architecture-510';
import {renderRoundResults} from './browser/results-view.js?v=2026-11-28-architecture-510';
import {renderInspectorView} from './browser/fighter-inspector.js?v=2026-11-28-architecture-510';
import {drawCombatEffects} from './browser/effects-renderer.js?v=2026-11-28-architecture-510';
import {drawArena} from './browser/arena-renderer.js?v=2026-11-28-architecture-510';
import {drawDraftHistory,drawStandings} from './browser/standings-view.js?v=2026-11-28-architecture-510';
const $=id=>document.getElementById(id),canvas=$('arena'),ctx=canvas.getContext('2d');
const COLORS=['#64b3ff','#f58086','#f4d16f','#d3a2ff'];
let mode='solo',localSeat=0,online=null,onlineState=null,onlineObserved=0,onlineClock=null,replayDone=false,connectionMessage='';
let initialTypes=[],draftArchive=[],advancedOpen=false,effects=[],dotReadouts=new Map(),match=null,battle=null,chosen=null,frame=0,last=0,acc=0,paused=false,view='mode',lastResult=null,completedDraft=null,inspected=null;
let historyUI=null,accountUI=null,settingsUI=null,settings=loadSettings(),profile=renderProfile(settings),frameTimer=null;
const frameGate=createFrameGate(),advisor=createPerformanceAdvisor();
const standees=createStandeeRenderer({onReady:()=>{if(standeeActive){standees.preview($('standeePreview'));draw();}}});let standeeActive=false;
const audio=createAudioManager({onStatus:message=>{const el=$('audioStatus');if(el)el.textContent=message;}});let audioPhase=null;
const music=createMusicManager({onStatus:message=>{const el=$('musicStatus');if(el)el.textContent=message;}});
audio.configure(settings);music.configure(settings);
document.addEventListener?.('pointerup',()=>{audio.unlock();music.unlock();});
document.addEventListener?.('keydown',()=>{audio.unlock();music.unlock();});
document.addEventListener?.('click',()=>{audio.unlock();music.unlock();},true);
document.addEventListener?.('visibilitychange',()=>{audio.visibility(document.hidden);music.visibility(document.hidden);});
globalThis.addEventListener?.('pagehide',()=>{audio.visibility(true);music.visibility(true);});
globalThis.addEventListener?.('pageshow',()=>{audio.visibility(document.hidden);music.visibility(document.hidden);});
document.addEventListener?.('click',e=>{const b=e.target?.closest?.('button');if(b&&!b.disabled&&b.id!=='previewSound')audio.unlock().then(ok=>{if(ok)audio.play(b.id==='advance'?'confirm':'click');});},true);
const wakeLock=createScreenWakeLock({onStatus:state=>{$('wakeStatus').textContent=({active:'Screen is being kept awake.',idle:'Active during matches and matchmaking.',unsupported:'Screen wake lock is not supported by this browser.',unavailable:'Screen wake lock unavailable; your device sleep settings apply.'})[state];}});
function syncWake(retry=false){wakeLock.update(shouldKeepAwake({enabled:settings.keepAwake,hidden:document.hidden,phase:view,paused}),{retry});}
document.addEventListener?.('pointerdown',()=>syncWake(true));
globalThis.addEventListener?.('pagehide',()=>wakeLock.update(false));
globalThis.addEventListener?.('pageshow',()=>syncWake());
function applyGraphics(value){const changed=settings.preset!==value.preset||settings.theme!==value.theme||settings.reducedMotion!==value.reducedMotion;settings=value;audio.configure(value);music.configure(value);if(!changed&&audioPhase!==null){syncWake();return;}profile=renderProfile(value);standeeActive=settings.theme==='standees'&&standees.available();if(standeeActive)standees.preview($('standeePreview'));$('standeePreview').hidden=!standeeActive;canvas.width=Math.round(720*profile.scale);canvas.height=Math.round(520*profile.scale);effects=[];dotReadouts.clear();frameGate.reset();advisor.reset();draw();syncWake();}
function stopFrame(){cancelAnimationFrame(frame);if(frameTimer!==null){clearTimeout(frameTimer);frameTimer=null;}frame=0;}
function scheduleFrame(){
 if(view!=='fight'||paused||replayDone||document.hidden)return;
 if(profile.fps===20&&typeof window!=='undefined'){
  frameTimer=setTimeout(()=>{frameTimer=null;loop(performance.now());},Math.max(0,50-(performance.now()-last)));
 }else frame=requestAnimationFrame(loop);
}
function restartFrame(){stopFrame();last=performance.now();frameGate.reset();advisor.reset();scheduleFrame();}
document.addEventListener?.('visibilitychange',()=>{syncWake();if(document.hidden)stopFrame();else if(view==='fight'){draw();restartFrame();}});
function checkpoint(){if(!online&&mode==='solo'&&match&&['draft','combat'].includes(match.phase))saveSolo(match,initialTypes,draftArchive);}
function resumeSolo(){const saved=loadSolo();if(!saved||view!=='mode')return;mode='solo';match=saved.match;initialTypes=saved.initialTypes;draftArchive=saved.draftArchive;view='draft';chosen=null;try{processBots();render();}catch{clearSolo();reset();$('historyStatus').textContent='Saved match could not be restored.';}}
const analytics=createPlayAnalytics();
analytics.enable(analyticsPreference());
const consent=$('playtestConsent');consent.checked=analyticsPreference();
consent.onchange=()=>analytics.enable(consent.checked);
document.addEventListener?.('visibilitychange',()=>analytics.visibility());
globalThis.addEventListener?.('pagehide',()=>analytics.flush());
if(typeof window!=='undefined'){setInterval(()=>analytics.flush(),60000);}
function syncAnalytics(){syncWake();analytics.update({phase:view,mode,playing:!!match&&match.players[localSeat]?.hp>0&&(view==='draft'||view==='results'||view==='fight'&&!paused)});}
function log(s){const d=document.createElement('div');d.textContent=s;$('log').prepend(d);while($('log').children.length>60)$('log').lastChild.remove()}
function button(text,detail,fn){const b=document.createElement('button');b.className='choice';const title=document.createElement('strong');title.textContent=text;const desc=document.createElement('span');desc.textContent=detail;b.append(title,desc);b.onclick=fn;return b}
function reset(){if(match&&mode==='solo')clearSolo();if(online)online.stop();online=null;onlineState=null;clearInterval(onlineClock);onlineClock=null;localSeat=0;mode='solo';connectionMessage='';replayDone=false;$('speed').disabled=false;$('fighterInfo').open=false;initialTypes=[];draftArchive=[];advancedOpen=false;$('resultHeadline').replaceChildren();$('roundSummary').replaceChildren();effects=[];dotReadouts.clear();stopFrame();match=null;battle=null;chosen=null;lastResult=null;completedDraft=null;inspected=null;view='mode';paused=false;acc=0;$('log').replaceChildren();$('results').textContent='Choose a starting chassis.';$('pause').disabled=true;$('step').disabled=true;$('pause').textContent='Pause';$('timer').textContent='0.0s';render();draw();historyUI?.refreshLocal();}
function playAgain(){if(view!=='over')return;const previousMode=mode,previousType=initialTypes[localSeat];reset();mode=previousMode;if(mode==='quick'&&Object.hasOwn(CHASSIS,previousType)){connectQuick(previousType);}else{view='start';render();}$('decision').scrollIntoView?.({block:'start',behavior:'instant'});}
function freshSeed(){if(globalThis.crypto?.getRandomValues){const values=new Uint32Array(1);globalThis.crypto.getRandomValues(values);return values[0]}return (Date.now()^Math.floor(Math.random()*0x100000000))>>>0}
function create(type){if(mode==='quick'){connectQuick(type);return;}$('roundSummary').replaceChildren();const seed=freshSeed(),random=rng(seed),bots=['bruiser','rogue','ranged'];for(let i=bots.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[bots[i],bots[j]]=[bots[j],bots[i]]}initialTypes=[type,...bots];match=attachRandom(createMatch(initialTypes,seed));match.localMatchId=String(Date.now())+'-'+seed;draftPool(match);view='draft';chosen=null;log('Match seed: '+seed+' · Bot chassis: '+bots.join(', '));log('Match created. First draft precedes combat.');processBots();render()}
function processBots(){while(match.phase==='draft'&&match.draft.order[match.draft.turn]!==0){const index=match.draft.order[match.draft.turn],choice=chooseCpuDraft(match,index);assign(match,index,choice.card.uid,choice.chassisIndex,choice.passiveSlot,choice);log(match.players[index].name+' drafts '+choice.card.name)}checkpoint();if(match.phase==='combat')startCombat()}
function choose(card){chosen=card.uid;render()}
function takePick(){if(!chosen||view!=='draft'||(online&&onlineState?.turn!==localSeat))return;if(chosen==='skip'){if(online){online.skip();return;}skipDraft(match,0);log('You skipped the draft');chosen=null;processBots();render();return;}const card=match.draft.pool.find(c=>c.uid===chosen);if(!card)return;const chassis=Number($('slot')?.value||0),passive=Number($('passiveSlot')?.value||0);if(online){if(onlineState?.turn!==localSeat)return;online.pick(card.uid,chassis,passive);return;}assign(match,0,card.uid,chassis,passive);match.draft.picks.at(-1).passiveSlot=passive;log('You draft '+card.name);chosen=null;processBots();render()}
function startCombat(){replayDone=false;$('fighterInfo').open=false;inspected=null;effects=[];dotReadouts.clear();battle=beginCombat(match);view='fight';last=performance.now();acc=0;paused=false;$('pause').disabled=!!online;$('step').disabled=!!online;$('speed').disabled=!!online;$('pause').textContent='Pause';log('Round '+match.round+' begins: '+battle.arena.name);renderInspector();restartFrame();render();requestAnimationFrame(()=>{if(view==='fight'){$('arena').scrollIntoView?.({block:'start',behavior:'instant'});}})}
function endCombat(){
 completedDraft=match.draft;const result=completeCombat(match,battle);showResult(result,completedDraft);
}
function showResult(result,draft){
 completedDraft=draft;if(!draftArchive.some(d=>d.originalPool[0]?.uid===draft.originalPool[0]?.uid))draftArchive.push(JSON.parse(JSON.stringify(draft)));lastResult=result;
 view=match.phase==='finished'?'over':'results';if(!online){if(view==='over'){recordSolo(match);clearSolo();}else checkpoint();}$('pause').disabled=true;$('step').disabled=true;
 renderRoundResults({$,result,match,localSeat,COLORS,view,log,reset,playAgain});
 render();renderInspector();
 if(view==='over')$('resultsPanel').scrollIntoView?.({block:'start',behavior:'instant'});
}
function next(){if(online||view!=='results')return;view='draft';chosen=null;processBots();render()}
function render(){if(audioPhase!==view){if(audioPhase==='fight')audio.stop('combat');if(view==='fight')audio.play('start');else if((view==='results'||view==='over')&&audioPhase==='fight')audio.play('finish');audioPhase=view;}syncAnalytics();$('layout').setAttribute('data-phase',view);$('seedInfo').textContent=match?'Seed: '+match.seed+' · Starting fighters: '+initialTypes.join(', '):'Start a match to see reproducibility data.';$('exportMatch').disabled=!match;const root=$('choices');root.replaceChildren();$('round').textContent='Round '+(view==='results'&&lastResult?lastResult.round:match?.round||1);const phase=$('phaseTitle'),info=$('phaseInfo'),status=$('status'),advance=$('advance');advance.style.display='none';advance.disabled=true;const skip=$('skipDraft');skip.style.display='none';skip.disabled=true;
 if(view==='mode'){status.textContent='Choose mode';phase.textContent='Play';info.textContent='Choose how to play.';const solo=button('Solo','Instant match · three bots · untimed',()=>{mode='solo';view='start';render()}),quick=button('Quick Play','Find other players · 20s per draft turn',()=>{mode='quick';view='start';render()}),ranked=button('Ranked','Coming soon',null),options=button('Options','Graphics, sound, accounts, history and privacy',()=>{view='options';render();historyUI?.refreshLocal();if($('historyPanel').open)historyUI?.refreshOnline();if($('accountPanel').open)accountUI?.refresh()});ranked.disabled=true;for(const [key,b] of [['solo',solo],['quick',quick],['ranked',ranked],['options',options]]){b.classList.add('mode-choice');b.setAttribute('data-art',key);root.append(b);}}
 if(view==='options'){status.textContent='Options';phase.textContent='Options';info.textContent='Manage device settings, saved matches and optional data sharing.';}
 if(view==='queue'){status.textContent='Quick Play';phase.textContent='Finding players';info.textContent=connectionMessage||'Joining the queue…';const ready=button('Start now','Start with bots when every queued player agrees.',async()=>{const c=online;if(!c||c.pendingPick||onlineState?.status!=='queued')return;const vote=!onlineState.ready;ready.disabled=true;await c.setReady(vote);if(online===c&&view==='queue')updateOnlineClock();});ready.id='queueReady';ready.disabled=true;ready.setAttribute('aria-pressed','false');root.append(ready);}
 if(view==='start'){status.textContent='Choose a chassis';phase.textContent='Choose your starting chassis';info.textContent=(mode==='quick'?'Choose your fighter before entering Quick Play. Up to two minutes to find players. ':'Choose a fighter, then draft one upgrade each round. ')+(connectionMessage||'Combat is automatic.');for(const [id,c] of Object.entries(CHASSIS)){const b=button(c.name,c.desc+' · HP '+c.hp+' · Damage '+c.damage,()=>create(id));b.setAttribute('data-art',id);b.classList.add('chassis-choice');root.append(b)}}
 if(view==='draft'||view==='fight'||view==='results'||view==='over'){const draft=view==='results'||view==='over'?completedDraft:match.draft;status.textContent='Shared draft';phase.textContent='Round '+match.round+' draft';info.textContent=view==='draft'?(online?(onlineState?.turn===localSeat?'Your turn · choose an upgrade or skip.':'Waiting for '+(match.players[onlineState?.turn]?.name||'other players')+'.'):'Choose an upgrade or skip.'):'Round picks';for(const card of draft.originalPool){
 const pick=draft.picks.find(p=>p.uid===card.uid);
 const available=draft.pool.some(p=>p.uid===card.uid);
 const allowed=view==='draft'&&available&&legal(match.players[localSeat],card)&&(!online||onlineState?.turn===localSeat);
 const b=button(card.name.replace(/^(Attack|Targeting|Utility|Morphology): /,''),cardSummary(card),()=>{if(allowed)choose(card)});b.setAttribute('data-kind',card.kind);b.setAttribute('data-art',card.key);const kind=document.createElement('small');kind.className='card-kind';kind.textContent=({attack:'Attack',target:'Targeting',utility:'Utility',passive:'Passive',morphology:'Morphology',unit:'Recruit'})[card.kind];b.append(kind);
 b.classList.add('draft-card');
 b.setAttribute('aria-pressed',String(chosen===card.uid));
 if(chosen===card.uid)b.classList.add('selected');
 if(!allowed){b.disabled=true;b.classList.add('unavailable')}
 if(pick){
  b.classList.add('claimed');
  const tag=document.createElement('sup');
  tag.className='draft-owner';
  tag.textContent=pick.player===localSeat?'You':match.players[pick.player].name;tag.style.color=COLORS[pick.player];b.setAttribute('data-owner',String(pick.player));
  b.append(tag);
  b.setAttribute('aria-label',card.name+', selected by '+(pick.player===localSeat?'you':match.players[pick.player].name));
 }else if(!legal(match.players[localSeat],card)&&view==='draft'){
  b.classList.add('squad-full');
  const tag=document.createElement('sup');
  tag.className='draft-owner';
  tag.textContent=card.kind==='unit'?'Full':'No slot';
  b.append(tag);
  b.setAttribute('aria-label',card.name+', squad full');
 }
 root.append(b)
}
const card=view==='draft'?draft.pool.find(c=>c.uid===chosen):null;if(card){const detail=document.createElement('div');detail.className='draft-detail';const heading=document.createElement('strong');heading.textContent=card.name;const body=document.createElement('p');body.textContent=cardDetail(card);detail.append(heading,body);root.append(detail)}if(card&&card.kind!=='unit'){
 const slot=document.createElement('select');slot.id='slot';
 match.players[localSeat].squad.forEach((u,i)=>{
  if(!canEquip(u,card))return;
  const opt=document.createElement('option');opt.value=i;
  opt.textContent='Attach to '+(i+1)+'. '+CHASSIS[u.type].name+
   (card.kind==='utility'&&u.passives.includes(card.key)?' · upgrade to 2 copies':'');
  slot.append(opt);
 });
 root.append(slot);
 if(card.kind==='passive'||card.kind==='utility'){
  const passive=document.createElement('select');passive.id='passiveSlot';
  const updateSlots=()=>{passive.replaceChildren();const u=match.players[localSeat].squad[Number(slot.value)||0];const upgrade=card.kind==='utility'&&u.passives.includes(card.key);for(let i=0;i<2;i++){const opt=document.createElement('option');opt.value=i;opt.textContent=upgrade?'Upgrade existing '+card.key:u.passives.length<2?'Use empty utility slot':'Replace '+u.passives[i];passive.append(opt)}passive.disabled=upgrade||u.passives.length<2;};slot.onchange=updateSlots;updateSlots();root.append(passive);
 }
}
if(view==='draft'){const yourTurn=online?onlineState?.turn===localSeat:match.draft.order[match.draft.turn]===localSeat;advance.style.display='';advance.disabled=!chosen||!yourTurn;advance.textContent=chosen==='skip'?'Confirm skip':'Confirm pick';skip.style.display='';skip.disabled=!yourTurn;skip.textContent=chosen==='skip'?'Skip selected · no upgrade':'Skip draft';skip.setAttribute('aria-pressed',String(chosen==='skip'));}}
 if(view==='fight'){status.textContent='Combat running';phase.textContent='Combat in progress';info.textContent='Round picks'}
 if(view==='results'){status.textContent='Round complete';phase.textContent='Round '+lastResult.round+' complete';info.textContent='';if(!online){advance.style.display='';advance.disabled=false;advance.textContent='Next draft'}else info.textContent='Next draft starts automatically.'}
 if(view==='over'){status.textContent='Match complete';phase.textContent='Match complete';info.textContent=match.players.find(p=>p.hp>0)?.name+' wins the match!'}
 $('restart').textContent=view==='queue'?'Cancel matchmaking':online?'Leave match':(view==='start'||view==='options')?'Back':'Restart match';const squad=$('squad');squad.replaceChildren();const heading=document.createElement('strong');heading.textContent='Your squad · '+(match?.players[localSeat].squad.length||0)+'/3';heading.style.color=COLORS[localSeat];squad.append(heading);for(const [i,u] of (match?.players[localSeat].squad||[]).entries()){const row=document.createElement('div');row.className='fighter';row.setAttribute('data-art',u.type);const name=document.createElement('strong');name.className='fighter-name';name.textContent=(i+1)+'. '+CHASSIS[u.type].name;row.append(name);const upgrades=u.modules.filter(m=>!m.passiveSlot&&m.kind!=='utility'&&m.kind!=='passive').map(m=>m.name.replace(/^(Attack|Targeting|Utility|Morphology): /,''));if(upgrades.length){const list=document.createElement('span');list.className='fighter-upgrades';list.textContent=' · '+upgrades.join(', ');row.append(list)}const slots=document.createElement('div');slots.className='fighter-slots';const label=document.createElement('span');label.className='slot-label';label.textContent='Utility';slots.append(label);for(let j=0;j<2;j++){const chip=document.createElement('span');const key=u.passives[j];chip.className='utility-slot'+(key?'':' empty');const module=u.modules.find(m=>m.passiveSlot===j+1);chip.textContent=key?(module?.name.replace(/^Utility: /,'')||key):'Empty';chip.setAttribute('aria-label','Utility slot '+(j+1)+': '+chip.textContent);slots.append(chip)}row.append(slots);squad.append(row)}renderStandings();renderDraftHistory();renderInspector()}
function selectFighter(owner,slot){$('fighterInfo').open=true;inspected={owner,slot};renderInspector();draw()}
function renderInspector(){renderInspectorView({$,match,inspected,view,battle,advancedOpen,onAdvancedOpen:value=>{advancedOpen=value;},selectFighter,COLORS});}
canvas.addEventListener('click',event=>{
 if(!battle||!match)return;
 const {x,y}=arenaPoint(canvas.getBoundingClientRect(),event.clientX,event.clientY);
 let closest=null,d=Infinity;
 for(const u of battle.units){const r=radiusOf(u)+13,dist=Math.hypot(u.x-x,u.y-y);if(dist<=r&&dist<d){closest=u;d=dist}}
 if(closest)selectFighter(closest.owner,closest.id%100);
});
function renderDraftHistory(){drawDraftHistory({$,view,completedDraft,match,COLORS});}
function renderStandings(){drawStandings({$,match,COLORS,online,updateOnlineClock});}
// Damage and impact animations are generated by authoritative combat events.
// Live projectiles are rendered directly from the engine, never faked as hitscan.
function collectEffects(){
 if(!battle)return;
 const now=battle.time;
 if(!document.hidden&&!paused&&Number($('speed').value||1)===1&&(!online||Math.floor((estimatedServerTime()-onlineState.startedAt)/(STEP*1000))-battle.tick<=3))audio.events(battle.visualEvents);
 for(const e of battle.visualEvents||[]){
  if(!profile.damageNumbers&&(e.kind==='dotDamage'||e.kind==='damage'))continue;
  if(!profile.afterimages&&e.kind==='mobility')continue;
  if(profile.fps===20&&e.kind==='wallImpact')continue;
  if(e.kind==='dotDamage'){
   // Gather fractional ticks per victim into readable, infrequent totals.
   const previous=dotReadouts.get(e.targetId);
   const entry=previous||{value:0,x:e.x,y:e.y,owner:e.owner,lastShown:now};
   entry.value+=e.value;entry.x=e.x;entry.y=e.y;
   dotReadouts.set(e.targetId,entry);
  }else if(e.kind==='damage')effects.push({...e,born:now,duration:1.1});
  else if(e.kind==='mobility')effects.push({...e,born:now,duration:isUtilityAfterimage(e)?AFTERIMAGE_DURATION:.3});
  else if(e.kind==='impact')effects.push({...e,born:now,duration:.18});
  else if(e.kind==='wallImpact')effects.push({...e,born:now,duration:.16});
  else if(e.kind==='attackCommit')effects.push({...e,born:now,duration:.14});
  else if(e.kind==='chain')effects.push({...e,born:now,duration:.18});
 }
 for(const [id,entry] of dotReadouts){
  if(now-entry.lastShown<.4)continue;
  if(entry.value>0){
   effects.push({kind:'damage',dot:true,x:entry.x,y:entry.y,
    value:entry.value,owner:entry.owner,born:now,duration:1.1});
  }
  dotReadouts.delete(id);
 }
 if(effects.length>profile.effectLimit)effects=effects.slice(-profile.effectLimit);
}
function drawEffects(){effects=drawCombatEffects({battle,ctx,effects,standeeActive,standees,COLORS});}
function draw(){drawArena({ctx,profile,standeeActive,standees,battle,COLORS,localSeat,inspected,settings,drawEffects});}
function step(){if(view!=='fight'||replayDone)return;const result=tick(battle,STEP);collectEffects();for(const event of battle.events.splice(0))log(event);if(result!==null){$('timer').textContent=battle.time.toFixed(1)+'s';}if(result!==null){if(online)replayDone=true;else endCombat();}else if($('fighterInfo').open&&inspected&&battle.tick%6===0)renderInspector()}
function loop(now){if(document.hidden||view!=='fight'||paused||replayDone)return;const elapsed=Math.max(0,now-last),dt=Math.min(.08,elapsed/1000),workStart=performance.now();last=now;if(view==='fight'&&!paused&&!replayDone){if(online){const target=Math.max(0,Math.floor((estimatedServerTime()-onlineState.startedAt)/(STEP*1000)));let count=0;while(battle.tick<target&&count++<30&&!replayDone&&view==='fight')step();}else{acc+=dt*Number($('speed').value||1);let count=0;while(acc>=STEP&&count++<12&&view==='fight'){step();acc-=STEP}}}if(view!=='fight'||replayDone||frameGate.due(now,profile.fps)){$('timer').textContent=battle.time.toFixed(1)+'s';draw();}if(view==='fight'&&!replayDone){if(settingsUI&&Number($('speed').value||1)===1)settingsUI.recommend(advisor.observe({elapsed,work:performance.now()-workStart,fps:profile.fps,preset:settings.preset}));scheduleFrame();}}
$('exportMatch').onclick=()=>{if(!match)return;const data={version:'5.1.0',seed:match.seed,initialTypes,drafts:draftArchive, currentDraft:view==='draft'||view==='fight'?match.draft:null,results:match.history,players:match.players};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='autobattler-'+match.seed+'.json';link.click();URL.revokeObjectURL(url);};$('advance').onclick=()=>view==='draft'?takePick():next();$('skipDraft').onclick=()=>{if(view==='draft'&&(!online||onlineState?.turn===localSeat)){chosen=chosen==='skip'?null:'skip';render();}};$('restart').onclick=reset;$('pause').onclick=()=>{if(online)return;paused=!paused;$('pause').textContent=paused?'Resume':'Pause';last=performance.now();syncAnalytics();if(paused){audio.stop('combat');stopFrame();}else restartFrame()};$('step').onclick=()=>{if(online)return;paused=true;audio.stop('combat');stopFrame();syncAnalytics();$('pause').textContent='Resume';step();if(battle)$('timer').textContent=battle.time.toFixed(1)+'s';draw()};applyGraphics(settings);reset();if(typeof window!=='undefined'){historyUI=setupHistory({resume:resumeSolo});accountUI=setupAccounts({canChange:()=>view==='options'&&!online,onBusy:busy=>{$('restart').disabled=busy;},onBeforeChange:()=>analytics.flush(),onNameChange:p=>{$('guestName').textContent=p.name+' · Account';},onIdentityChange:()=>{analytics.resetIdentity();loadGuest().then(p=>{$('guestName').textContent=p.name+' · '+(p.account?'Account':'Guest');}).catch(()=>{$('guestName').textContent='Local guest · Solo available';});if($('historyPanel').open)historyUI?.refreshOnline();}});settingsUI=createSettingsUI({onChange:applyGraphics,onPreview:cue=>audio.preview(cue)});}const resumeToken=savedSession();if(typeof window!=='undefined'){loadGuest().then(p=>{$('guestName').textContent=p.name+' · '+(p.account?'Account':'Guest');if(resumeToken&&view==='mode')connectQuick(null,resumeToken);}).catch(()=>{$('guestName').textContent='Local guest · Solo available';});}else if(resumeToken)connectQuick(null,resumeToken);

function estimatedServerTime(){return (onlineState?.serverNow||0)+Math.max(0,performance.now()-onlineObserved);}
function updateOnlineClock(){
 if(!online||!onlineState)return;
 if(view==='queue'&&onlineState.status==='queued'){
  const seconds=Math.max(0,Math.ceil((onlineState.queueDeadline-estimatedServerTime())/1000));
  const count=onlineState.readyCount??0,ready=!!onlineState.ready;
  $('phaseInfo').textContent=connectionMessage||onlineState.queueCount+'/4 players · '+seconds+'s maximum remaining · '+count+'/'+onlineState.queueCount+' ready';
  const vote=$('queueReady');if(vote){vote.disabled=!!online.pendingPick;vote.setAttribute('aria-pressed',String(ready));vote.children[0].textContent=ready?'Cancel ready vote':'Start now';vote.children[1].textContent=ready?'Ready · waiting for everyone to agree.':'Start with bots when every queued player agrees.';}
  return;
 }
 if(connectionMessage&&view==='draft')$('phaseInfo').textContent=connectionMessage;
 for(let i=0;i<4;i++){
  const el=document.getElementById('clock-'+i);if(!el)continue;
  let ms=onlineState.clocks?.[i];
  if(ms===null||ms===undefined){el.textContent='Bot';continue;}
  if(onlineState.phase==='draft'&&onlineState.turn===i)ms=Math.max(0,ms-Math.max(0,performance.now()-onlineObserved));
  el.textContent=(ms/1000).toFixed(1)+'s';const missed=onlineState.missed?.[i]||0;el.title=missed?missed+' consecutive missed picks · next manual pick restores 20s':'20 seconds per turn';el.style.color=onlineState.turn===i?'#f4d16f':'#a4b5ce';
 }
}
function connectQuick(type,resume=null){
 if(online)online.stop();onlineState=null;mode='quick';view='queue';connectionMessage='';render();
 const client=new QuickClient({onState:s=>{
  if(online!==client)return;
  const previous=onlineState,hadError=!!connectionMessage;onlineState=s;onlineObserved=performance.now();connectionMessage='';
  if(s.status==='queued'){if(view!=='queue'){view='queue';render();}updateOnlineClock();return;}
  if(!s.match){if(hadError&&view==='draft')$('phaseInfo').textContent=s.turn===localSeat?'Your turn · choose one upgrade.':'Waiting for '+(match.players[s.turn]?.name||'other players')+'.';updateOnlineClock();return;}
  localSeat=s.seat;initialTypes=s.types;const oldView=view;match=s.match;
  match.players[localSeat].name='You';
  if(s.phase==='draft'){
   stopFrame();battle=null;view='draft';if(previous?.revision!==s.revision)chosen=null;render();draw();
  }else if(s.phase==='combat'){
   if(oldView!=='fight'||previous?.startedAt!==s.startedAt){chosen=null;startCombat();}
  }else if(s.phase==='results'||s.phase==='finished'){
   stopFrame();chosen=null;if(oldView!=='fight')battle=null;showResult(s.result,s.completedDraft);draw();
  }
  updateOnlineClock();
 },onError:(error,terminal)=>{
  if(online!==client)return;connectionMessage=error.message||'Connection interrupted; reconnecting…';
  if(terminal){online=null;onlineState=null;clearInterval(onlineClock);view='start';match=null;localSeat=0;render();draw();}
  else{$('phaseInfo').textContent=connectionMessage;}
 }});
 online=client;onlineClock=setInterval(updateOnlineClock,100);if(resume)client.resume(resume);else loadGuest().then(p=>{if(online!==client)return;$('guestName').textContent=p.name+' · '+(p.account?'Account':'Guest');client.start(type);}).catch(e=>{if(online===client)client.onError?.(e,true);});
}
