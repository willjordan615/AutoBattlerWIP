import {createResourceGovernor,createSceneClock} from './resource-governor.js?v=2026-12-13-recruit-catchup-614';
import {loadSettings,renderProfile,ARENA_HEADROOM,createFrameGate} from '../performance-settings.js?v=2026-12-13-recruit-catchup-614';
import {readArmoryProfile,defaultArmoryProfile} from '../armory-outfit.js?v=2026-12-13-recruit-catchup-614';
import {createStandeeRenderer} from '../standee-renderer.js?v=2026-12-13-recruit-catchup-614';
import {arrangeDungeonPreview} from './dungeon-preview-layout.js';
import {advanceZoomProgress,interpolatedWorldCamera,resetOverviewTier,overviewTier} from './arena-lod.js';
import {drawArena} from './arena-renderer.js?v=2026-12-13-recruit-catchup-614';
import {fullFieldBacking,TEAM_COLORS} from './render-surface.js?v=2026-12-13-recruit-catchup-614';
import {createAnimationMotion} from './animation-motion.js?v=2026-12-13-recruit-catchup-614';
import {motionSnapshot,liveRenderBattle,tokenMotionSnapshot,tokenRenderBattle} from './render-interpolation.js?v=2026-12-13-recruit-catchup-614';
import {createHealthTrails} from './health-trail.js?v=2026-12-13-recruit-catchup-614';
import {createDefeatTracker} from './defeat-visual.js?v=2026-12-13-recruit-catchup-614';
import {createParticles,drawParticles2D} from './vfx-particles.js?v=2026-12-13-recruit-catchup-614';
import {createParticleGPU} from './vfx-webgl.js?v=2026-12-13-recruit-catchup-614';
import {drawCombatEffects,drawMovementEffects} from './effects-renderer.js?v=2026-12-13-recruit-catchup-614';
import {visualCue} from './visual-cues.js?v=2026-12-13-recruit-catchup-614';
import {createExpedition,startRoom,stepExpedition,advanceRoom,DUNGEON_ROOMS,LAB_REWARDS,expeditionRooms} from '../dungeon-lab.js';
import {createCourse,stepCourse,courseSummary} from '../dungeon-course.js?v=course-1';
import {nextRewardKills} from '../dungeon-progression.js';
import {createDescent,stepDescent} from '../dungeon-descent.js?v=descent-1';
import {arenaWidth,arenaHeight} from '../engine/world-bounds.js?v=engine-360-r16';
import {STEP} from '../simulation.js?v=engine-360-r16';
import {immutableDungeonArena} from '../dungeon-world.js';
import {runtimeTerrainLayers,terrainActive} from '../engine/terrain.js?v=engine-360-r16';
export function mountDungeonLab({root=document,sharedCanvas=null,sharedStandees=null,sharedGPU=null,external=false,onPlaybackChange=()=>{},preview=false}={}){
const $=id=>root.querySelector('#'+id),canvas=sharedCanvas||$('field'),ctx=canvas.getContext('2d');
// FFA has independent simulation owners, but a bounded presentation palette.
const ffaColors=Array.from({length:1500},(_,i)=>TEAM_COLORS[i===0?0:1+(i-1)%3]);
const colorForRun=()=>run?.benchmark?.startsWith('ffa-')?ffaColors:TEAM_COLORS;
let run,paused=false,previous=0,acc=0,lastStatus='',lastHud=-1,rateSample=null,rateText='';
let worker=null,workerEpoch=-1,workerReceived=0,workerStepP95=0,workerSnapshotP95=0;
const stopWorker=()=>{worker?.terminate();worker=null;workerEpoch=-1;};
const ticks=[],draws=[],captures=[];const sample=(rows,value)=>{rows.push(value);if(rows.length>120)rows.shift();};
const p95=rows=>rows.length?rows.slice().sort((a,b)=>a-b)[Math.ceil(rows.length*.95)-1]:0;
let zoomProgress=1,zoomStamp=null;
function worldCamera(b){
 const w=arenaWidth(b.arena),h=arenaHeight(b.arena);
 if(w===720&&h===520)return null;
 const target=Number(worldZoom.value)/100,now=performance.now(),elapsed=zoomStamp===null?0:Math.min(100,now-zoomStamp);zoomStamp=now;
 zoomProgress=settings.reducedMotion||paused||!running()?target:advanceZoomProgress(zoomProgress,target,elapsed);
 const living=b.units.filter(u=>u.owner===0&&u.hp>0&&u.summonedBy==null),party=run?.benchmark?(living.length?living.slice(0,1):[b.units.find(u=>u.hp>0)||b.units[0]].filter(Boolean)):(living.length?living:b.units.filter(u=>u.owner===0));
 const x=party.reduce((n,u)=>n+u.x,0)/Math.max(1,party.length),y=party.reduce((n,u)=>n+u.y,0)/Math.max(1,party.length);
 return interpolatedWorldCamera({width:w,height:h,headroom,partyX:x,partyY:y,progress:zoomProgress});
}
const settings=loadSettings(),governor=createResourceGovernor();let profile=governor.profile(renderProfile(settings),'dungeon',{safeScale:true});const illustrated=settings.theme!=='classic',headroom=illustrated?ARENA_HEADROOM:0;
const motion=createAnimationMotion(),health=createHealthTrails(),defeats=createDefeatTracker(),particles=createParticles(),gpu=sharedGPU||createParticleGPU(),gate=createFrameGate();
let visual=null,prior=null,effects=[],identity=null,stamp=-1,lightweight=false,tokenPrior=null,tokenCurrent=null;
let disposed=false,drawCount=0;const lifetime=new AbortController(),clock=createSceneClock();
const running=()=>!disposed&&!paused&&!!run&&['fighting','traveling','exploring'].includes(run.status);
function schedule(){if(!external)clock.schedule(frame,{active:running(),visible:!document.hidden,fps:profile.fps,sleep:true});}
function playback(){previous=0;acc=0;rateSample=null;rateText='';gate.reset();governor.suspend();clock.cancel();worker?.postMessage({kind:'active',active:!disposed&&!paused&&!document.hidden&&(!run||running())});if(external)onPlaybackChange();else schedule();}
const standees=sharedStandees||createStandeeRenderer({onReady:()=>{if(run&&!disposed)draw();}});
standees.setArmoryOutfits([readArmoryProfile(globalThis.localStorage)||defaultArmoryProfile(),null,null,null],0);standees.setArmoryEnabled(illustrated);
const appearance=u=>illustrated?(standees.projectileAppearance(u)??5):0;
function setTokenPresentation(value,b){
 if(value===lightweight)return;
 lightweight=value;prior=null;tokenPrior=null;tokenCurrent=null;
 motion.reset();particles.clear();
 if(value){visual=null;tokenCurrent=tokenMotionSnapshot(b);}
 else{health.reset(b);visual=motion.decorate(b);}
}
function resetPresentation(){
 zoomProgress=Number(worldZoom.value)/100;zoomStamp=null;resetOverviewTier(canvas);
 identity=run.battle;stamp=identity.tick;motion.reset();health.reset(identity);defeats.reset();defeats.sync(identity);particles.clear();effects=[];prior=null;tokenPrior=null;tokenCurrent=null;
 lightweight=overviewTier(worldCamera(identity),canvas,profile.scale,overviewLOD.value)==='tokens';
 if(lightweight){visual=null;tokenCurrent=tokenMotionSnapshot(identity);}else visual=motion.decorate(identity);
 standees.setAppearanceSeed(run.seed);canvas.dataset.benchmark=run.benchmark||'expedition';canvas.dataset.ownerCount=String(new Set(identity.units.filter(u=>u.summonedBy==null).map(u=>u.owner)).size);gate.reset();
}
function capturePresentation(){
 const b=run.battle;if(b!==identity||b.tick<stamp){resetPresentation();return;}
 if(b.tick===stamp)return;const started=performance.now();stamp=b.tick;
 if(lightweight){tokenPrior=tokenCurrent;tokenCurrent=tokenMotionSnapshot(b);}
 else{prior=motionSnapshot(visual);visual=motion.decorate(b);health.sync(b);}
 effects=effects.filter(e=>b.time-e.born<e.duration);effects.push(...defeats.sync(b));
 for(const e of b.visualEvents||[]){const cue=visualCue(e,b.time,{...profile,reducedMotion:settings.reducedMotion});if(cue)effects.push(cue);}
 effects=effects.slice(-profile.effectLimit);
 if(!lightweight)particles.sync(visual,profile,{battleIdentity:identity,standeeActive:illustrated,reducedMotion:settings.reducedMotion,animate:!settings.reducedMotion&&profile.qualityFps>20,appearance,resolveWeapon:standees.weaponPoint,resolveProjectile:standees.projectileSocket});
 sample(captures,performance.now()-started);
}
for(const [i,r] of DUNGEON_ROOMS.entries())$('room').add(new Option(r.name,i));
$('room').add(new Option('Connected chambers','-1'));
$('room').add(new Option('Expedition circuit','-2'));
$('room').add(new Option('Procedural descent','-3'));
$('room').value='-3';
// Build the control in the shared mount so the embedded and standalone labs match.
const execution=document.createElement('select');execution.id='execution';execution.setAttribute('aria-label','Simulation execution');execution.add(new Option('Main thread','main'));execution.add(new Option('Simulation worker','worker'));const executionLabel=document.createElement('label');executionLabel.append('Execution ',execution);$('workload').closest('label')?.after(executionLabel);if(!execution.isConnected)$('workload').after(executionLabel);
const worldZoom=document.createElement('input');worldZoom.type='range';worldZoom.id='worldZoom';worldZoom.min='0';worldZoom.max='100';worldZoom.step='1';worldZoom.value=$('worldCamera').value==='overview'?'0':'100';worldZoom.setAttribute('aria-label','Continuous world zoom');const zoomLabel=document.createElement('label');zoomLabel.append('Zoom ',worldZoom);$('worldCamera').closest('label')?.after(zoomLabel);if(!worldZoom.isConnected)$('worldCamera').after(worldZoom);
const overviewLOD=document.createElement('select');overviewLOD.id='overviewLOD';overviewLOD.setAttribute('aria-label','Overview detail');overviewLOD.add(new Option('Automatic detail','auto'));overviewLOD.add(new Option('Full sprites (benchmark)','full'));const lodLabel=document.createElement('label');lodLabel.append('Overview detail ',overviewLOD);$('worldCamera').closest('label')?.after(lodLabel);if(!overviewLOD.isConnected)$('worldCamera').after(overviewLOD);
const benchmark=document.createElement('select');benchmark.id='activeBenchmark';benchmark.setAttribute('aria-label','Benchmark workload');for(const [value,label] of [['full','Expedition (full AI)'],['ffa-distributed','FFA · distributed'],['ffa-concentrated','FFA · concentrated'],['resident','Resident (legacy)'],['roaming','All navigating'],['distributed','Two teams · distributed'],['concentrated','Two teams · concentrated']])benchmark.add(new Option(label,value));const benchmarkLabel=document.createElement('label');benchmarkLabel.append('Workload ',benchmark);$('worldPreset').closest('label').after(benchmarkLabel);
for(const [key,label] of [36,100,120,150,225,250,300,325,500,600,750,1000,1250,1500].map(n=>['benchmark'+n,n.toLocaleString('en-US')+' actors']))if(!Array.from($('worldPreset').options).some(o=>o.value===key))$('worldPreset').add(new Option(label,key));
if(preview){
 root.querySelector('h1').textContent='Dungeon Preview';
 root.querySelector('a[href="./"]').textContent=external?'Back to Solo':'Back to Rabble Rumble';
 root.querySelector('[data-standalone-only]')?.remove();
 $('room').value='-2';$('worldPreset').value=typeof Worker==='undefined'?'benchmark150':'benchmark1000';$('worldCamera').value='overview';worldZoom.value='0';$('routes').checked=false;
 execution.value=typeof Worker==='undefined'?'main':'worker';
 const demo=document.createElement('button');demo.id='stressDemo';demo.type='button';demo.textContent='1,500-fighter FFA stress test';demo.disabled=typeof Worker==='undefined';
 demo.onclick=()=>{benchmark.value='ffa-concentrated';$('utilities').checked=true;$('workload').value='balanced';$('room').value='-2';$('worldPreset').value='benchmark1500';$('worldCamera').value='overview';worldZoom.value='0';overviewLOD.value='auto';execution.value='worker';reset(-2);};
 $('jump').after(demo);
 arrangeDungeonPreview(root,{canvas,zoom:worldZoom,stress:demo,execution,benchmarkLabel});
}
function startWorker(room,seed,options){
 const current=new Worker(new URL('./dungeon-simulation-worker.js',import.meta.url),{type:'module'});worker=current;run=null;workerEpoch=-1;workerStepP95=0;workerSnapshotP95=0;workerReceived=0;canvas.dataset.execution='worker';canvas.dataset.tick='0';$('status').textContent='Starting simulation worker…';
 function fail(message){if(worker!==current||disposed)return;stopWorker();execution.value='main';if(preview)$('worldPreset').value='benchmark150';reset(room);$('status').textContent+=' · Worker unavailable: '+message;canvas.dataset.workerError=String(message);}
 current.onerror=e=>fail(e.message||'Worker error');
 current.onmessage=({data:m})=>{
  if(worker!==current||disposed)return;if(m.kind==='error'){fail(m.message);return;}if(m.kind!=='snapshot')return;
  const fresh=!run||m.epoch!==workerEpoch;
  if(fresh){m.battle.arena=immutableDungeonArena(m.battle.arena);workerEpoch=m.epoch;run={...m.meta,battle:m.battle,discovered:new Set(m.meta.discovered)};resetPresentation();}
  else{Object.assign(run,m.meta,{discovered:new Set(m.meta.discovered)});Object.assign(run.battle,m.battle);capturePresentation();}
  workerReceived=performance.now();workerStepP95=m.p95;workerSnapshotP95=m.snapshotP95||0;canvas.dataset.workerTick=String(run.battle.tick);canvas.dataset.actorCount=String(run.battle.units.length);canvas.dataset.livingCount=String(run.battle.units.reduce((n,u)=>n+Number(u.hp>0),0));canvas.dataset.workerDroppedEvents=String(m.droppedEvents);canvas.dataset.workerStepP95=String(m.p95);
  if(fresh||run.battle.tick-lastHud>=(preview?15:6)||run.status!==lastStatus){refresh();lastHud=run.battle.tick;}
  if(fresh||!running()){draw();playback();}
  current.postMessage({kind:'ack',serial:m.serial});
 };
 current.postMessage({kind:'start',room,seed,options,active:!document.hidden});
}
function reset(room=-3,connected=false){
 const rawSeed=Number($('seed').value);const seed=Number.isSafeInteger(rawSeed)?rawSeed:8127;
 if(preview&&execution.value==='main'&&/^benchmark(?:225|250|300|325|500|600|750|1000|1250|1500)$/.test($('worldPreset').value))$('worldPreset').value='benchmark150';
 const worldPreset=$('worldPreset').value,workload=$('workload').value;rateSample=null;rateText='';
 $('worldPreset').disabled=room!==-2&&room!==-3;benchmark.disabled=room!==-2;
 stopWorker();delete canvas.dataset.benchmark;delete canvas.dataset.ownerCount;delete canvas.dataset.actorCount;delete canvas.dataset.livingCount;delete canvas.dataset.workerError;delete canvas.dataset.workerTick;delete canvas.dataset.workerDroppedEvents;delete canvas.dataset.workerStepP95;ticks.length=draws.length=captures.length=0;
 const options={worldPreset,workload,benchmark:room===-2&&benchmark.value!=='full'?benchmark.value:'resident',residentProfile:room===-2&&benchmark.value==='full'?'full':'legacy',diagnostics:!(preview&&room===-2&&benchmark.value==='full'),utilities:$('utilities').checked,loadout:$('utilities').checked?(room===-2?'utility':$('loadout').value):'bare'};
 execution.disabled=room!==-2&&room!==-3||typeof Worker==='undefined';
 if(execution.value==='worker'&&!execution.disabled){paused=false;lastStatus='';lastHud=-1;profile=governor.profile(renderProfile(settings),'dungeon',{safeScale:true});$('pause').textContent='Pause';playback();try{startWorker(room,seed,options);return;}catch(error){stopWorker();execution.value='main';if(preview&&worldPreset!=='benchmark150'){$('worldPreset').value='benchmark150';reset(room);canvas.dataset.workerError=String(error);return;}canvas.dataset.workerError=String(error);}}
 canvas.dataset.execution='main';
 run=room===-3?createDescent(seed,{worldPreset,workload,utilities:$('utilities').checked,loadout:$('utilities').checked?$('loadout').value:'bare'}):room===-2?createCourse(seed,options):createExpedition(seed,Math.max(0,room),{connected:room===-1||connected});if(!run.course){startRoom(run);if(workload!=='balanced')run.battle.workloadPolicy={mode:workload};}paused=false;acc=0;lastStatus='';lastHud=-1;profile=governor.profile(renderProfile(settings),'dungeon',{safeScale:true});$('pause').textContent='Pause';resetPresentation();refresh();draw();playback()}
function refresh(){
 const b=run.battle,room=run.course?{name:run.descent?'Depth '+run.depth+' / '+run.maxDepth+' · Seed '+run.seed:'Expedition Circuit',description:run.descent?run.layout.lanes+' connected halls · Find the exit to descend. HP, builds and cooldowns carry forward.':'Explore connected halls, encounter resident enemies, reach the exit. No room resets.'}:expeditionRooms(run)[run.room];
 $('description').textContent=run.residentProfile==='full'?'Expedition · three adventurers and ordinary equipped resident fighters':run.benchmark?'Active baseline: '+run.benchmark+' · standard tactical AI'+(run.benchmark.startsWith('ffa-')?' · independent fighters; shared display colors':' · 300 fixed ticks'):room.name+' — '+room.description;
 $('status').textContent=({exploring:'Exploring / engaging',fighting:'Encounter in progress',traveling:'Traveling through the corridor',reward:'Room cleared — choose a reward',complete:'Expedition complete',failed:'Encounter failed or timed out'})[run.status]+' · '+(run.status==='traveling'?run.travelSeconds:b.time).toFixed(1)+'s';
 const allies=b.units.filter(u=>u.owner===0).slice(0,run.benchmark?3:undefined);
 $('party').replaceChildren(...allies.map(u=>{const card=document.createElement('span'),meter=document.createElement('meter');card.textContent=u.type+' '+Math.ceil(u.hp)+'/'+Math.ceil(u.maxHp);meter.max=u.maxHp;meter.value=u.hp;card.append(meter);const inventory=document.createElement('small');inventory.style.display='block';inventory.textContent=u.chassis.modules.map(m=>m.name.replace(/^(Utility|Attack|Tactics|Morphology): /,'')).join(' · ')||'No modules';card.append(inventory);return card}));
 const records=Object.values(b.diagnostics?.units||{});
 const now=performance.now();
 if(!rateSample||b.tick<rateSample.tick)rateSample={now,tick:b.tick,draws:drawCount};
 else if(now-rateSample.now>=1000){const seconds=(now-rateSample.now)/1000;rateText=((b.tick-rateSample.tick)/seconds).toFixed(1)+' TPS · '+((drawCount-rateSample.draws)/seconds).toFixed(1)+' FPS · ';rateSample={now,tick:b.tick,draws:drawCount};}
 const live=b.units.filter(u=>u.hp>0).length;canvas.dataset.actorCount=String(b.units.length);canvas.dataset.livingCount=String(live);const step=(worker?workerStepP95:p95(ticks)).toFixed(1),drawTime=p95(draws).toFixed(1),prep=p95(captures).toFixed(1);
 $('scaleMetrics').textContent=preview?(rateText||'Measuring FPS / TPS… · ')+live+'/'+b.units.length+' living · '+(worker?'Worker':'Main')+' · '+(canvas.dataset.overviewDetail||'auto')+' · Step '+step+' ms · Draw '+drawTime+' ms · Prep '+prep+' ms'+(worker?' · Snapshot '+workerSnapshotP95.toFixed(1)+' ms':'')+' · Target '+profile.fps+' FPS':arenaWidth(b.arena)+' × '+arenaHeight(b.arena)+' world · '+live+'/'+b.units.length+' living (all simulated) · '+(b.workloadPolicy?.mode||'balanced')+' · Step p95 '+step+' ms · Draw p95 '+drawTime+' ms';
 $('telemetry').textContent='Attacks: '+b.units.reduce((n,u)=>n+(u.combatStats?.attacks||0),0)+' · Replans: '+records.reduce((n,u)=>n+u.replans,0)+' · Stuck events: '+records.reduce((n,u)=>n+u.stuck,0);
 if(run.course){const s=worker?run.summary:courseSummary(run);$('telemetry').textContent='Discovered '+s.discovered+'/'+s.totalEnemies+' · Cleared '+s.defeated+'/'+s.totalEnemies+' · Checkpoints '+s.checkpoints+'/'+run.layout.checkpoints.length+' · Dash crossings '+s.dashCrossings+' · Wake '+s.wakePatches+(run.descent?' · Total '+(run.elapsed+s.seconds).toFixed(1)+'s':'');}
 if(run.residentProfile==='full'){const engaged=b.units.reduce((n,u)=>n+Number(u.hp>0&&u.focus!=null),0);$('scaleMetrics').textContent+=' · '+engaged+' engaged';}
 if(run.benchmark){const m=(worker?run.summary:courseSummary(run)).benchmarkMetrics;const activity=run.benchmark==='roaming'?m.traveling+' navigating':m.engaged+' engaged';$('scaleMetrics').textContent+=' · '+activity+' · '+m.moving+' moving · '+m.attacking+' attacking';$('telemetry').textContent='Total attacks: '+m.attacks;}
 if(run.descent){const last=run.rewards.at(-1);$('telemetry').textContent+=' · '+run.loadout+' loadout · Kills '+run.kills+' · Modules '+run.earned+' · Next at '+nextRewardKills(run.earned)+(last?' · Latest '+last.type+': '+last.name:'');}
 if(lastStatus!==run.status){
  lastStatus=run.status;$('rewards').replaceChildren();
  if(run.status==='reward')for(const u of allies.filter(u=>u.hp>0))for(const reward of LAB_REWARDS){
   const button=document.createElement('button');button.textContent=u.type+' · '+reward.name;button.title=reward.detail;
   button.addEventListener('click',()=>{if(advanceRoom(run,u.id%100,reward.key)){acc=0;lastStatus='';lastHud=-1;resetPresentation();refresh();draw();playback()}});$('rewards').append(button);
  }
 }
}
const zoneStyle={
 damage:['#a74b34','#ffd6a1','Damage'],
 slow:['#69563a','#f1d1a0','Slow'],
 lethal:['#14151e','#dfc2ed','Lethal'],
 solid:['#353c3b','#ddd0ae','Wall'],
 barrier:['#3b7892','#d2f1ff','Low barrier'],
 obscure:['#768a81','#e5eee5','Fog'],
 beneficial:['#38684b','#cbf5b4','Healing'],
 periodic:['#8e557d','#f8cef1','Pulse']
};
function drawTerrain(b){
 for(const o of runtimeTerrainLayers(b.arena)?.regions||[]){
  const key=o.periodic?'periodic':o.tags[0],style=zoneStyle[key]||zoneStyle.slow;
  const active=terrainActive(o,b.time);
  ctx.globalAlpha=active?.84:.35;
  ctx.fillStyle=style[0];ctx.fillRect(o.x,o.y,o.w,o.h);
  ctx.globalAlpha=1;ctx.strokeStyle=style[1];ctx.lineWidth=1.5;
  ctx.setLineDash(o.periodic&&!active?[5,4]:[]);ctx.strokeRect(o.x+1,o.y+1,o.w-2,o.h-2);ctx.setLineDash([]);
  ctx.fillStyle=style[1];ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 12px system-ui';
  const text=style[2]+(o.periodic?(active?' ON':' OFF'):'');
  if(o.w<65&&o.h>o.w){
   ctx.save();ctx.translate(o.x+o.w/2,o.y+o.h/2);ctx.rotate(-Math.PI/2);ctx.fillText(text,0,0,o.h-6);ctx.restore();
  }else ctx.fillText(text,o.x+o.w/2,o.y+o.h/2,Math.max(12,o.w-6));
 }
}
// Only diagnostic navigation and objective overlays are lab-specific.
function drawDiagnostics(b){
 ctx.save();drawTerrain(b);
 if(run.course)for(const bridge of run.layout.bridges){const {x,y,w,h}=bridge;ctx.fillStyle='#ad9263';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#e4c68c';ctx.lineWidth=2;ctx.strokeRect(x,y,w,h);ctx.lineWidth=1;for(let i=x+5;i<x+w;i+=5){ctx.beginPath();ctx.moveTo(i,y);ctx.lineTo(i,y+h);ctx.stroke();}}
 if(run.course&&!run.benchmark){ctx.fillStyle='#a9ce9c';ctx.strokeStyle='#d0edbb';ctx.lineWidth=2;const goals=run.layout.goals;const minX=Math.min(...goals.map(g=>g.x))-20,minY=Math.min(...goals.map(g=>g.y))-20;ctx.strokeRect(minX,minY,Math.max(...goals.map(g=>g.x))-minX+20,Math.max(...goals.map(g=>g.y))-minY+20);ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(run.descent?'DESCEND':'EXIT',goals[1].x,minY+8);for(const u of b.units.filter(u=>u.owner===0)){const g=goals[u.id];if(!g)continue;ctx.beginPath();ctx.arc(g.x,g.y,6,0,Math.PI*2);ctx.stroke();}}

 if($('routes').checked)for(const u of b.units){if(u.hp<=0)continue;
  const assisted=u.assistedRoute?.steps;
  const path=assisted?.length?assisted.map(s=>s.point):u.terrainGoal?.path||u.navigation?.path;
  if(path?.length){
   ctx.strokeStyle=colorForRun()[u.owner]||'#a9a7a0';ctx.globalAlpha=.65;ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(u.x,u.y);
   for(const p of path)ctx.lineTo(p.x,p.y);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
  }

 }
 ctx.restore();
}
function draw(){
 if(disposed||!run||document.hidden)return;
 const drawStart=performance.now();drawCount++;canvas.dataset.sceneDraws=String(drawCount);
 fullFieldBacking(canvas,profile.scale,headroom);
 const raw=run.battle,camera=worldCamera(raw),tier=overviewTier(camera,canvas,profile.scale,overviewLOD.value);
 setTokenPresentation(tier==='tokens',raw);
 const alpha=Math.min(1,worker?Math.max(0,(performance.now()-workerReceived)/(STEP*1000)):acc/STEP);
 const sampled=lightweight?tokenRenderBattle(tokenPrior,raw,alpha,run.course?run.discovered:null):liveRenderBattle(prior,visual||raw,alpha);
 const b=run.course&&!lightweight?{...sampled,units:sampled.units.map(u=>({...u,actorOpacity:u.owner===1&&!run.discovered.has(u.id)?.45:1}))}:sampled;
 canvas.dataset.tokenPreparation=String(lightweight);canvas.dataset.captureP95=String(p95(captures));canvas.dataset.targetFps=String(profile.fps);canvas.dataset.cameraZoom=String(camera?.zoom??1);canvas.dataset.cameraProgress=String(zoomProgress);const args={battle:b,ctx,effects,camera,standeeActive:illustrated,standees,COLORS:colorForRun(),appearance,reducedMotion:settings.reducedMotion,animate:!settings.reducedMotion&&profile.qualityFps>20};
 drawArena({...args,telemetryScene:'dungeon',telemetryActive:running(),profile,localSeat:0,settings,healthTrails:health.poses,defeats:effects,showLabels:true,animatePieces:true,overviewLOD:overviewLOD.value,overviewEffects:effects,onOverviewRendered:(n,tier)=>{canvas.dataset.overviewDetail=tier;canvas.dataset.overviewTokens=String(tier==='tokens'?(n??0):0);canvas.dataset.overviewReducedActors=String(n??0);},drawGroundTerrain:()=>drawDiagnostics(b),drawMovementEffects:()=>drawMovementEffects(args),drawEffects:()=>{if(particles.active.length&&!settings.reducedMotion&&(camera||!gpu.draw(ctx,particles.active,profile.scale,headroom)))drawParticles2D(ctx,particles.active);drawCombatEffects(args);}});
 sample(draws,performance.now()-drawStart);canvas.dataset.renderer='shared-arena';canvas.dataset.tick=String(run.battle.tick);canvas.dataset.illustrated=String(illustrated);canvas.dataset.armoryReady=String(standees.armoryReady());canvas.dataset.phase=run.status;
}
function frame(now){
 if(!running()||document.hidden)return;const workStart=performance.now();
 const elapsed=previous?Math.min(.1,Math.max(0,(now-previous)/1000)):0;previous=now;
 if(!worker&&!paused&&['fighting','traveling','exploring'].includes(run.status)){acc+=elapsed;while(acc>=STEP&&['fighting','traveling','exploring'].includes(run.status)){const start=performance.now();(run.descent?stepDescent:run.course?stepCourse:stepExpedition)(run);sample(ticks,performance.now()-start);capturePresentation();acc-=STEP}}
 if(run.battle.tick-lastHud>=(preview?15:6)||run.battle.tick<lastHud||lastStatus!==run.status||lastHud<0){refresh();lastHud=run.battle.tick}
 if(gate.due(now,profile.fps)||!running()){draw();if(running()&&governor.observe({now,work:performance.now()-workStart,fps:profile.fps,preset:settings.preset})){const scale=profile.scale;profile={...governor.profile(renderProfile(settings),'dungeon'),scale};}}
 if(!running()){playback();return;}schedule();
}
$('room').addEventListener('change',()=>{benchmark.disabled=Number($('room').value)!==-2;$('worldPreset').disabled=Number($('room').value)>-2;execution.disabled=Number($('room').value)>-2||typeof Worker==='undefined';});
execution.addEventListener('change',()=>reset(Number($('room').value)));
$('worldCamera').addEventListener('change',()=>{worldZoom.value=$('worldCamera').value==='overview'?'0':'100';draw();});
worldZoom.addEventListener('input',()=>{if(worldZoom.value==='0')$('worldCamera').value='overview';else if(worldZoom.value==='100')$('worldCamera').value='follow';if(!running()||settings.reducedMotion)draw();});
overviewLOD.addEventListener('change',draw);
$('pause').addEventListener('click',()=>{paused=!paused;$('pause').textContent=paused?'Resume':'Pause';draw();playback();});
$('restart').addEventListener('click',()=>reset(Number($('room').value)));
$('jump').addEventListener('click',()=>reset(Number($('room').value),false));
$('newseed').addEventListener('click',()=>{$('seed').value=String((Number($('seed').value)||8127)+1);reset(Number($('room').value));});
if(!external)document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw();playback();},{signal:lifetime.signal});
reset(Number($('room').value));
return {frame,draw,resume(){previous=0;acc=0;gate.reset();worker?.postMessage({kind:'active',active:running()&&!document.hidden});},get targetFps(){return profile.fps;},get playing(){return running();},dispose(){disposed=true;stopWorker();lifetime.abort();clock.cancel();particles.clear();effects=[];prior=visual=identity=run=null;motion.reset();health.reset(null);defeats.reset();if(!sharedGPU)gpu.release();if(!sharedStandees)standees.dispose();}};
}
if(typeof document!=='undefined'&&document.getElementById('field'))mountDungeonLab({preview:new URLSearchParams(location.search).has('preview')});
