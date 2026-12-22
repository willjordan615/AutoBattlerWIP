import {createResourceGovernor,createSceneClock} from './resource-governor.js?v=2026-12-20-population-rate-6122';
import {loadSettings,renderProfile,ARENA_HEADROOM,createFrameGate} from '../performance-settings.js?v=2026-12-20-population-rate-6122';
import {readArmoryProfile,defaultArmoryProfile} from '../armory-outfit.js?v=2026-12-20-population-rate-6122';
import {createStandeeRenderer} from '../standee-renderer.js?v=2026-12-20-population-rate-6122';
import {advanceZoomProgress,interpolatedWorldCamera,resetOverviewTier,overviewTier} from './arena-lod.js';
import {portraitBacking} from './portrait-camera.js?v=2026-12-20-population-rate-6122';
import {drawArena} from './arena-renderer.js?v=2026-12-20-population-rate-6122';
import {resizeBacking,TEAM_COLORS} from './render-surface.js?v=2026-12-20-population-rate-6122';
import {createAnimationMotion} from './animation-motion.js?v=2026-12-20-population-rate-6122';
import {motionSnapshot,liveRenderBattle,tokenMotionSnapshot,tokenRenderBattle} from './render-interpolation.js?v=2026-12-20-population-rate-6122';
import {createHealthTrails} from './health-trail.js?v=2026-12-20-population-rate-6122';
import {createDefeatTracker} from './defeat-visual.js?v=2026-12-20-population-rate-6122';
import {createParticles,drawParticles2D} from './vfx-particles.js?v=2026-12-20-population-rate-6122';
import {createParticleGPU} from './vfx-webgl.js?v=2026-12-20-population-rate-6122';
import {drawCombatEffects,drawMovementEffects} from './effects-renderer.js?v=2026-12-20-population-rate-6122';
import {visualCue} from './visual-cues.js?v=2026-12-20-population-rate-6122';
import {createExpedition,startRoom,stepExpedition,advanceRoom,LAB_REWARDS} from '../dungeon-lab.js';
import {createCourse,stepCourse} from '../dungeon-course.js?v=course-1';
import {createDescent,stepDescent} from '../dungeon-descent.js?v=descent-1';
import {arenaWidth,arenaHeight} from '../engine/world-bounds.js?v=engine-360-r16';
import {dungeonStep,dungeonRateSelection} from '../dungeon-tick-rate.js';
import {immutableDungeonArena} from '../dungeon-world.js';
import {runtimeTerrainLayers,terrainActive} from '../engine/terrain.js?v=engine-360-r16';
import {createDungeonLabControls,updatePlannerDataset} from './dungeon-lab-controls.js';
import {renderDungeonHud} from './dungeon-lab-hud.js';
import {createPhaseProfiler} from '../engine/phase-profiler.js?v=engine-360-r16';
import {createDungeonPhasePanel} from './dungeon-phase-panel.js?v=phase-profiler-1';
import {createDungeonBenchmarkTelemetry} from './dungeon-benchmark-telemetry.js';
export function mountDungeonLab({root=document,sharedCanvas=null,sharedStandees=null,sharedGPU=null,external=false,onPlaybackChange=()=>{},preview=false}={}){
const $=id=>root.querySelector('#'+id),canvas=sharedCanvas||$('field'),ctx=canvas.getContext('2d');
// FFA has independent simulation owners, but a bounded presentation palette.
const ffaColors=Array.from({length:1500},(_,i)=>TEAM_COLORS[i===0?0:1+(i-1)%3]);
const colorForRun=()=>run?.benchmark?.startsWith('ffa-')?ffaColors:TEAM_COLORS;
let run,paused=false,previous=0,acc=0,lastStatus='',lastHud=-1,rate={sample:null,text:''};
const benchmarkTelemetry=createDungeonBenchmarkTelemetry();let benchmarkCohort=null;
let worker=null,workerEpoch=-1,workerReceived=0,workerStepP95=0,workerSnapshotP95=0,workerPlanner=null;
const stopWorker=()=>{worker?.terminate();worker=null;workerEpoch=-1;workerPlanner=null;updatePlannerDataset(canvas,null);};
const ticks=[],draws=[],captures=[];const sample=(rows,value)=>{rows.push(value);if(rows.length>120)rows.shift();};
const p95=rows=>rows.length?rows.slice().sort((a,b)=>a-b)[Math.ceil(rows.length*.95)-1]:0;
let zoomProgress=1,zoomStamp=null;
function worldCamera(b,advance=true){
 const w=arenaWidth(b.arena),h=arenaHeight(b.arena);

 const target=Number(worldZoom.value)/100,now=performance.now(),elapsed=zoomStamp===null?0:Math.min(100,now-zoomStamp);if(advance)zoomStamp=now;
 if(advance)zoomProgress=settings.reducedMotion||paused||!running()?target:advanceZoomProgress(zoomProgress,target,elapsed);
 const living=b.units.filter(u=>u.owner===0&&u.hp>0&&u.summonedBy==null),party=run?.benchmark?(living.length?living.slice(0,1):[b.units.find(u=>u.hp>0)||b.units[0]].filter(Boolean)):(living.length?living:b.units.filter(u=>u.owner===0));
 const x=party.reduce((n,u)=>n+u.x,0)/Math.max(1,party.length),y=party.reduce((n,u)=>n+u.y,0)/Math.max(1,party.length);
 return {...interpolatedWorldCamera({width:w,height:h,headroom,partyX:x,partyY:y,progress:zoomProgress,viewportWidth:canvas.width/profile.scale,viewportHeight:canvas.height/profile.scale}),viewportWidth:canvas.width/profile.scale};
}
const settings=loadSettings(),governor=createResourceGovernor();let profile=governor.profile(renderProfile(settings),'dungeon',{safeScale:true});const illustrated=settings.theme!=='classic',headroom=illustrated?ARENA_HEADROOM:0;
const motion=createAnimationMotion(),health=createHealthTrails(),defeats=createDefeatTracker(),particles=createParticles(),gpu=sharedGPU||createParticleGPU(),gate=createFrameGate();
let visual=null,prior=null,effects=[],identity=null,stamp=-1,lightweight=false,tokenPrior=null,tokenCurrent=null;
let disposed=false,drawCount=0;const lifetime=new AbortController(),clock=createSceneClock();
const running=()=>!disposed&&!paused&&!!run&&['fighting','traveling','exploring'].includes(run.status);
function schedule(){if(!external)clock.schedule(frame,{active:running(),visible:!document.hidden,fps:profile.fps,sleep:true});}
function playback(){previous=0;acc=0;rate.sample=null;rate.text='';benchmarkTelemetry.reset();gate.reset();governor.suspend();clock.cancel();worker?.postMessage({kind:'active',active:!disposed&&!paused&&!document.hidden&&(!run||running())});if(external)onPlaybackChange();else schedule();}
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
const query=new URLSearchParams(location.search),diagnostics=query.has('diagnostics')||query.has('assetQA');
const phaseMode=query.get('phaseProfile')==='1'?'detail':query.get('phaseProfile')==='baseline'?'baseline':null;
const phasePanel=phaseMode?createDungeonPhasePanel($('labDetails'),phaseMode):null;
let phaseProfiler=null,lastProfileTick=-30;
const {execution,tickHz,worldZoom,overviewLOD,benchmark,sync,mainFallback,syncCamera}=createDungeonLabControls($,{preview,diagnostics});
if(preview){root.querySelector('h1').textContent='Dungeon Preview';root.querySelector('a[href="./"]').textContent=external?'Back to Solo':'Back to arena';}
function showSetup(open){
 $('labPanel').hidden=!open;
 $('labOptions').setAttribute('aria-expanded',String(open));
 (open?$('closeSetup'):$('labOptions')).focus({preventScroll:true});
}
$('labOptions').onclick=()=>showSetup($('labPanel').hidden);
$('closeSetup').onclick=()=>showSetup(false);
$('labPanel').onkeydown=e=>{if(e.key==='Escape')showSetup(false);};
$('jump').addEventListener('click',()=>showSetup(false));
$('stressDemo').onclick=()=>{showSetup(false);$('room').value='-2';benchmark.value='ffa-concentrated';sync();$('utilities').checked=true;$('workload').value='balanced';$('worldPreset').value='benchmark1500';$('worldCamera').value='overview';worldZoom.value='0';syncCamera();overviewLOD.value='auto';if(execution.value==='main')execution.value='compiled-reference';reset(-2);};
function startWorker(room,seed,options){
 const current=new Worker(new URL('./dungeon-simulation-worker.js?v=phase-profiler-1',import.meta.url),{type:'module'});worker=current;run=null;workerEpoch=-1;workerStepP95=0;workerSnapshotP95=0;workerReceived=0;canvas.dataset.execution=execution.value;canvas.dataset.tick='0';$('status').textContent='Starting simulation worker…';
 function fail(message){if(worker!==current||disposed)return;stopWorker();mainFallback();limitFallbackPopulation();reset(room,false,options.planner);$('status').textContent+=' · Worker unavailable: '+message;canvas.dataset.workerError=String(message);}
 current.onerror=e=>fail(e.message||'Worker error');
 current.onmessage=({data:m})=>{
  if(worker!==current||disposed)return;if(m.kind==='error'){fail(m.message);return;}if(m.kind!=='snapshot')return;
  const fresh=!run||m.epoch!==workerEpoch;
  if(fresh){m.battle.arena=immutableDungeonArena(m.battle.arena);workerEpoch=m.epoch;run={...m.meta,battle:m.battle,discovered:new Set(m.meta.discovered)};resetPresentation();}
  else{Object.assign(run,m.meta,{discovered:new Set(m.meta.discovered)});Object.assign(run.battle,m.battle);capturePresentation();}
  workerPlanner=m.planner;updatePlannerDataset(canvas,workerPlanner);workerReceived=performance.now();workerStepP95=m.p95;workerSnapshotP95=m.snapshotP95||0;canvas.dataset.workerTick=String(run.battle.tick);canvas.dataset.actorCount=String(run.battle.units.length);canvas.dataset.livingCount=String(run.battle.units.reduce((n,u)=>n+Number(u.hp>0),0));canvas.dataset.workerDroppedEvents=String(m.droppedEvents);canvas.dataset.workerStepP95=String(m.p95);
  if(m.phaseProfile)phasePanel?.update(m.phaseProfile,workerPlanner?.backend||'reference-worker');
  if(fresh||run.battle.tick-lastHud>=(preview?15:6)||run.status!==lastStatus||rate.targetHz!==(run.tickHz??30)){refresh();lastHud=run.battle.tick;}
  if(fresh||!running()){draw();if(!fresh)observeBenchmark(performance.now());playback();}
  current.postMessage({kind:'ack',serial:m.serial});
 };
 current.postMessage({kind:'start',room,seed,options,active:!document.hidden});
}
function limitFallbackPopulation(){if(execution.value==='main'&&(!diagnostics||typeof Worker==='undefined')&&Number($('worldPreset').value.replace('benchmark',''))>100)$('worldPreset').value='benchmark100';}
function reset(room=-2,connected=false,requested=null){
 const rawSeed=Number($('seed').value);const seed=Number.isSafeInteger(rawSeed)?rawSeed:8127;
 sync();limitFallbackPopulation();
 const worldPreset=$('worldPreset').value,workload=$('workload').value;rate.sample=null;rate.text='';benchmarkTelemetry.reset();$('rateTps').textContent=$('rateFps').textContent=$('livePopulation').textContent='—';$('engineIndicator').textContent='Starting…';
 stopWorker();delete canvas.dataset.benchmark;delete canvas.dataset.ownerCount;delete canvas.dataset.actorCount;delete canvas.dataset.livingCount;delete canvas.dataset.workerError;delete canvas.dataset.workerTick;delete canvas.dataset.workerDroppedEvents;delete canvas.dataset.workerStepP95;ticks.length=draws.length=captures.length=0;
 const options={worldPreset,workload,planner:execution.value,benchmark:room===-2&&benchmark.value!=='full'?benchmark.value:'resident',residentProfile:room===-2&&benchmark.value==='full'?'full':'legacy',diagnostics:diagnostics||room!==-2,utilities:$('utilities').checked,loadout:$('utilities').checked?(room===-2?'utility':$('loadout').value):'bare'};
 // Historical batch/GPU planners predict a 30 Hz step; do not mix them
 // with this experiment. The two normal CPU engines and main fallback share dt.
 options.tickHz=room===-2&&['compiled-reference','worker','main'].includes(execution.value)?dungeonRateSelection(benchmark.value,tickHz.value==='auto'?'auto':Number(tickHz.value)):30;
 if(phaseMode&&options.benchmark.startsWith('ffa-'))options.phaseProfile=phaseMode;
 phaseProfiler=options.phaseProfile&&execution.value==='main'?createPhaseProfiler({detailed:phaseMode==='detail'}):null;lastProfileTick=-30;
 phasePanel?.reset(options.phaseProfile?{seed,scenario:options.benchmark,population:worldPreset,workload,utilities:options.utilities,requested:options.planner}:null);
 benchmarkCohort=!options.phaseProfile&&options.benchmark.startsWith('ffa-')&&workload==='balanced'?{layout:options.benchmark,actors:Number(worldPreset.replace('benchmark','')),requested:(requested||options.planner)+(options.tickHz==='auto'?'-auto':options.tickHz!==30?'-'+options.tickHz+'hz':''),utilities:options.utilities}:null;
 if(execution.value!=='main'&&!execution.disabled){paused=false;lastStatus='';lastHud=-1;profile=governor.profile(renderProfile(settings),'dungeon',{safeScale:true});$('pause').textContent='Pause';playback();try{startWorker(room,seed,options);return;}catch(error){stopWorker();mainFallback();limitFallbackPopulation();reset(room,false,options.planner);canvas.dataset.workerError=String(error);return;}}
 canvas.dataset.execution='main';
 run=room===-3?createDescent(seed,{worldPreset,workload,utilities:$('utilities').checked,loadout:$('utilities').checked?$('loadout').value:'bare'}):room===-2?createCourse(seed,options):createExpedition(seed,Math.max(0,room),{connected:room===-1||connected});if(!run.course){startRoom(run);if(workload!=='balanced')run.battle.workloadPolicy={mode:workload};}paused=false;acc=0;lastStatus='';lastHud=-1;profile=governor.profile(renderProfile(settings),'dungeon',{safeScale:true});$('pause').textContent='Pause';resetPresentation();refresh();draw();playback()}
function refresh(){
 if(phaseProfiler&&(phaseProfiler.ticks-lastProfileTick>=30||phaseProfiler.full&&lastProfileTick!==phaseProfiler.ticks||!running())){phasePanel.update(phaseProfiler.summary(),'reference-main');lastProfileTick=phaseProfiler.ticks;}
 const allies=renderDungeonHud({$,run,canvas,preview,worker,workerStepP95,workerSnapshotP95,workerPlanner,profile,ticks,draws,captures,p95,drawCount,rate});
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
 const size=portraitBacking((canvas.clientWidth||720)/(canvas.clientHeight||520),profile.scale,headroom);
 resizeBacking(canvas,size.width,size.height);
 const raw=run.battle;let camera=worldCamera(raw);const tier=overviewTier(camera,canvas,profile.scale,overviewLOD.value);
 setTokenPresentation(tier==='tokens',raw);
 const dt=dungeonStep(run);
 const alpha=!running()?1:Math.min(1,worker?Math.max(0,(performance.now()-workerReceived)/(dt*1000)):acc/dt);
 const sampled=lightweight?tokenRenderBattle(tokenPrior,raw,alpha,run.course?run.discovered:null):liveRenderBattle(prior,visual||raw,alpha);
 // Follow the interpolated fighter, not its discrete authoritative location.
 if((dt!==1/30||run.rateMode==='auto')&&camera)camera=worldCamera(sampled,false);
 const b=run.course&&!lightweight?{...sampled,units:sampled.units.map(u=>({...u,actorOpacity:u.owner===1&&!run.discovered.has(u.id)?.45:1}))}:sampled;
 canvas.dataset.tokenPreparation=String(lightweight);canvas.dataset.captureP95=String(p95(captures));canvas.dataset.targetFps=String(profile.fps);canvas.dataset.cameraZoom=String(camera?.zoom??1);canvas.dataset.cameraProgress=String(zoomProgress);const args={battle:b,ctx,effects,camera,standeeActive:illustrated,standees,COLORS:colorForRun(),appearance,reducedMotion:settings.reducedMotion,animate:!settings.reducedMotion&&profile.qualityFps>20};
 drawArena({...args,telemetryScene:'dungeon',telemetryActive:running(),profile,localSeat:0,settings,healthTrails:health.poses,defeats:effects,showLabels:true,animatePieces:true,overviewLOD:overviewLOD.value,overviewEffects:effects,onOverviewRendered:(n,tier)=>{canvas.dataset.overviewDetail=tier;canvas.dataset.overviewTokens=String(tier==='tokens'?(n??0):0);canvas.dataset.overviewReducedActors=String(n??0);},drawGroundTerrain:()=>drawDiagnostics(b),drawMovementEffects:()=>drawMovementEffects(args),drawEffects:()=>{if(particles.active.length&&!settings.reducedMotion&&(camera||!gpu.draw(ctx,particles.active,profile.scale,headroom)))drawParticles2D(ctx,particles.active);drawCombatEffects(args);}});
 sample(draws,performance.now()-drawStart);canvas.dataset.renderer='shared-arena';canvas.dataset.tick=String(run.battle.tick);canvas.dataset.illustrated=String(illustrated);canvas.dataset.armoryReady=String(standees.armoryReady());canvas.dataset.phase=run.status;
}
function observeBenchmark(now){
 if(!benchmarkCohort)return;
 benchmarkTelemetry.observe(now,()=>{
  if(!run?.battle)return null;
  const backend=worker?(workerPlanner?.backend==='reference'?'reference-worker':workerPlanner?.backend||'reference-worker'):'reference-main';
  const cohort={...benchmarkCohort,backend,adapter:backend.startsWith('webgpu')?workerPlanner?.adapterKind||'unknown':'none',targetFps:profile.fps,detail:canvas.dataset.overviewDetail||'full'};
  return {cohort,frames:drawCount,ticks:run.battle.tick,living:run.battle.units.reduce((n,u)=>n+Number(u.hp>0),0),timing:{step:worker?(workerStepP95||null):(ticks.length?p95(ticks):null),draw:draws.length?p95(draws):null,snapshot:worker?(workerSnapshotP95||null):null,plan:workerPlanner?.prepMs??null,dispatch:workerPlanner?.dispatchMs??null}};
 });
}
function frame(now){
 if(!running()||document.hidden)return;const workStart=performance.now();
 const elapsed=previous?Math.min(.1,Math.max(0,(now-previous)/1000)):0;previous=now;
 if(!worker&&!paused&&['fighting','traveling','exploring'].includes(run.status)){acc+=elapsed;while(acc>=dungeonStep(run)&&['fighting','traveling','exploring'].includes(run.status)){const dt=dungeonStep(run),start=performance.now();if(phaseProfiler)stepCourse(run,phaseProfiler);else (run.descent?stepDescent:run.course?stepCourse:stepExpedition)(run);sample(ticks,performance.now()-start);capturePresentation();acc-=dt}}
 if(run.battle.tick-lastHud>=(preview?15:6)||run.battle.tick<lastHud||lastStatus!==run.status||lastHud<0||rate.targetHz!==(run.tickHz??30)){refresh();lastHud=run.battle.tick}
 if(gate.due(now,profile.fps)||!running()){draw();if(running()&&governor.observe({now,work:performance.now()-workStart,fps:profile.fps,preset:settings.preset})){const scale=profile.scale;profile={...governor.profile(renderProfile(settings),'dungeon'),scale};}}
 observeBenchmark(performance.now());if(!running()){playback();return;}schedule();
}
$('worldCamera').addEventListener('change',()=>{worldZoom.value=$('worldCamera').value==='overview'?'0':'100';syncCamera();draw();});
worldZoom.addEventListener('input',()=>{if(worldZoom.value==='0')$('worldCamera').value='overview';else if(worldZoom.value==='100')$('worldCamera').value='follow';if(!running()||settings.reducedMotion)draw();});
overviewLOD.addEventListener('change',draw);
$('routes').addEventListener('change',draw);$('labDetails').addEventListener('toggle',()=>{if(run&&$('labDetails').open)refresh();});
$('pause').addEventListener('click',()=>{paused=!paused;$('pause').textContent=paused?'Resume':'Pause';draw();playback();});
$('restart').addEventListener('click',()=>reset(Number($('room').value)));
$('jump').addEventListener('click',()=>reset(Number($('room').value),false));
$('newseed').addEventListener('click',()=>{$('seed').value=String((Number($('seed').value)||8127)+1);reset(Number($('room').value));});
document.addEventListener('visibilitychange',()=>benchmarkTelemetry.reset(),{signal:lifetime.signal});
window.addEventListener('resize',()=>{if(run&&!disposed)draw();},{signal:lifetime.signal});
if(!external)document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw();playback();},{signal:lifetime.signal});
reset(Number($('room').value));
return {frame,draw,resume(){benchmarkTelemetry.reset();previous=0;acc=0;gate.reset();worker?.postMessage({kind:'active',active:running()&&!document.hidden});},get targetFps(){return profile.fps;},get playing(){return running();},dispose(){benchmarkTelemetry.reset();disposed=true;stopWorker();lifetime.abort();clock.cancel();particles.clear();effects=[];prior=visual=identity=run=null;motion.reset();health.reset(null);defeats.reset();if(!sharedGPU)gpu.release();if(!sharedStandees)standees.dispose();}};
}
if(typeof document!=='undefined'&&document.getElementById('field'))mountDungeonLab({preview:new URLSearchParams(location.search).has('preview')});

