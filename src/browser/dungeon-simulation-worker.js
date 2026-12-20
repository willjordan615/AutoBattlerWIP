// One authoritative fixed-step course/descent loop, isolated from presentation.
// The consumer ACKs one snapshot at a time. When rendering is behind, coalesce
// visual events and publish the latest state rather than building a queue.
import {createCourse,stepCourse} from '../dungeon-course.js?v=course-1';
import {createDescent,stepDescent} from '../dungeon-descent.js?v=descent-1';
import {createPhaseProfiler} from '../engine/phase-profiler.js?v=engine-360-r16';
import {dungeonStep} from '../dungeon-tick-rate.js';
import {createExactDungeonPlanner} from './dungeon-exact-planner.js';
import {dungeonSnapshot} from './dungeon-worker-snapshot.js';
let run=null,active=false,timer=null,deadline=0,inFlight=false,epoch=0,lastBattle=null,staticFields=true,dirty=false;
let planner=null,generation=0,busyGeneration=-1,phaseProfiler=null,lastProfileReportTick=-30;
let events=[],samples=[],snapshotSamples=[],droppedEvents=0,serial=0;
const percentile=rows=>rows.length?rows.slice().sort((a,b)=>a-b)[Math.ceil(rows.length*.95)-1]:0;
const now=()=>performance.now(),interval=()=>dungeonStep(run)*1000;
// Historical experiments load only when explicitly selected. A late import
// cannot attach to a replaced or disposed simulation generation.
function createPlanner(mode,course){
 if(mode==null||mode==='compiled-reference')return createExactDungeonPlanner();
 if(mode==='worker'||mode==='main')return null;
 let loaded=null,closed=false;
 const pending=import('./dungeon-target-planner.js').then(({createDungeonTargetPlanner})=>closed?null:(loaded=createDungeonTargetPlanner(mode,course)));
 // Attach a rejection handler immediately; prepare propagates the failure.
 pending.catch(()=>{});
 return {
  get metrics(){return loaded?.metrics??{requested:mode,backend:'pending',reason:'',prepMs:0,uses:0,fallbacks:0};},
  async prepare(state){const p=await pending;return closed?null:p?.prepare(state);},
  finish(state,plan){loaded?.finish(state,plan);},
  dispose(){closed=true;loaded?.dispose();loaded=null;}
 };
}
function stop(){if(timer!==null)clearTimeout(timer);timer=null;}
function publish(){
 if(!run||inFlight||!dirty)return;
 const started=now(),snapshot=dungeonSnapshot(run,{staticFields,events});
 const p95=percentile(samples);
 inFlight=true;dirty=false;events=[];staticFields=false;
 const message={kind:'snapshot',epoch,serial:++serial,p95,snapshotP95:percentile(snapshotSamples),droppedEvents,planner:planner?.metrics??null,...snapshot};
 if(phaseProfiler&&(phaseProfiler.ticks-lastProfileReportTick>=30||phaseProfiler.full&&lastProfileReportTick!==phaseProfiler.ticks||run.status!=='exploring')){message.phaseProfile=phaseProfiler.summary();lastProfileReportTick=phaseProfiler.ticks;}
 postMessage(message);
 snapshotSamples.push(now()-started);if(snapshotSamples.length>120)snapshotSamples.shift();
}
function observeBattle(){
 if(run.battle!==lastBattle){lastBattle=run.battle;epoch++;staticFields=true;events=[];samples=[];snapshotSamples=[];}
}
async function tick(session,manual=false){
 const start=now(),battle=run.battle,currentPlanner=planner;
 let plan;
 try{
  if(currentPlanner)plan=await currentPlanner.prepare(battle);
  if(session!==generation||(!active&&!manual))return false;
  if(phaseProfiler)stepCourse(run,phaseProfiler);else (run.descent?stepDescent:stepCourse)(run);observeBattle();
  samples.push(now()-start);if(samples.length>120)samples.shift();
  events.push(...(run.battle.visualEvents||[]));
  if(events.length>256){droppedEvents+=events.length-256;events=events.slice(-256);}
  dirty=true;return true;
 }finally{currentPlanner?.finish(battle,plan);}
}
function schedule(){if(active&&timer===null&&busyGeneration!==generation&&run?.status==='exploring')timer=setTimeout(frame,Math.max(0,deadline-now()));}
function reportError(error){active=false;stop();postMessage({kind:'error',message:String(error?.stack||error)});}
async function frame(){
 timer=null;if(!active||run?.status!=='exploring'||busyGeneration===generation)return;
 const session=generation;busyGeneration=session;
 try{
  // The authoritative step may select a new rate at its end. Schedule the
  // next step at that interval; wall-clock debt never selects the timestep.
  const floor=now()-100;
  if(await tick(session)){deadline=Math.max(deadline+interval(),floor);publish();}
 }catch(error){if(session===generation)reportError(error);}
 finally{if(session===generation){busyGeneration=-1;schedule();}}
}
function setActive(value){active=!!value;stop();deadline=now()+interval();schedule();}
self.onmessage=async ({data:m})=>{
 try{
  if(m.kind==='start'){
   stop();generation++;planner?.dispose();run=m.room===-3?createDescent(m.seed,m.options):createCourse(m.seed,m.options);
   phaseProfiler=run.benchmark?.startsWith('ffa-')&&['detail','baseline'].includes(m.options?.phaseProfile)?createPhaseProfiler({detailed:m.options.phaseProfile==='detail'}):null;lastProfileReportTick=-30;
   planner=createPlanner(m.options?.planner,run);lastBattle=null;inFlight=false;serial=0;droppedEvents=0;observeBattle();dirty=true;publish();setActive(m.active);
  }else if(m.kind==='ack'&&m.serial===serial){inFlight=false;publish();}
  else if(m.kind==='active')setActive(m.active);
  else if(m.kind==='step'&&!active&&run?.status==='exploring'&&busyGeneration!==generation){
   // Deterministic fixed-tick diagnostic; never used by live presentation.
   const session=generation;busyGeneration=session;
   try{
    for(let i=0;i<Math.min(300,Math.max(0,m.ticks|0))&&session===generation&&!active&&run.status==='exploring';i++)await tick(session,true);
    if(session===generation)publish();
   }catch(error){if(session===generation)reportError(error);}
   finally{if(session===generation){busyGeneration=-1;schedule();}}
  }
 }catch(error){reportError(error);}
};
