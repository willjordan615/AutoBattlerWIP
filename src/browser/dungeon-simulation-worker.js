// One authoritative fixed-step course/descent loop, isolated from presentation.
// The consumer ACKs one snapshot at a time. When rendering is behind, coalesce
// visual events and publish the latest state rather than building a queue.
import {createCourse,stepCourse} from '../dungeon-course.js?v=course-1';
import {createDescent,stepDescent} from '../dungeon-descent.js?v=descent-1';
import {STEP} from '../simulation.js?v=engine-360-r16';
import {dungeonSnapshot} from './dungeon-worker-snapshot.js';
let run=null,active=false,timer=null,deadline=0,inFlight=false,epoch=0,lastBattle=null,staticFields=true,dirty=false;
let events=[],samples=[],snapshotSamples=[],droppedEvents=0,serial=0;
const percentile=rows=>rows.length?rows.slice().sort((a,b)=>a-b)[Math.ceil(rows.length*.95)-1]:0;
const now=()=>performance.now(),interval=STEP*1000;
function stop(){if(timer!==null)clearTimeout(timer);timer=null;}
function publish(){
 if(!run||inFlight||!dirty)return;
 const started=now(),snapshot=dungeonSnapshot(run,{staticFields,events});
 const p95=percentile(samples);
 inFlight=true;dirty=false;events=[];staticFields=false;
 postMessage({kind:'snapshot',epoch,serial:++serial,p95,snapshotP95:percentile(snapshotSamples),droppedEvents,...snapshot});
 snapshotSamples.push(now()-started);if(snapshotSamples.length>120)snapshotSamples.shift();
}
function observeBattle(){
 if(run.battle!==lastBattle){lastBattle=run.battle;epoch++;staticFields=true;events=[];samples=[];snapshotSamples=[];}
}
function tick(){
 const start=now();(run.descent?stepDescent:stepCourse)(run);observeBattle();
 samples.push(now()-start);if(samples.length>120)samples.shift();
 events.push(...(run.battle.visualEvents||[]));
 if(events.length>256){droppedEvents+=events.length-256;events=events.slice(-256);}
 dirty=true;
}
function schedule(){if(active&&timer===null&&run?.status==='exploring')timer=setTimeout(frame,Math.max(0,deadline-now()));}
function frame(){
 timer=null;if(!active||run?.status!=='exploring')return;
 try{
  // A slow tick never changes simulation dt. Bound accumulated wall-clock debt.
  deadline=Math.max(deadline+interval,now()-100);
  tick();publish();schedule();
 }catch(error){active=false;stop();postMessage({kind:'error',message:String(error?.stack||error)});}
}
function setActive(value){active=!!value;stop();deadline=now()+interval;schedule();}
self.onmessage=({data:m})=>{
 try{
  if(m.kind==='start'){
   stop();run=m.room===-3?createDescent(m.seed,m.options):createCourse(m.seed,m.options);
   lastBattle=null;inFlight=false;serial=0;droppedEvents=0;observeBattle();dirty=true;publish();setActive(m.active);
  }else if(m.kind==='ack'&&m.serial===serial){inFlight=false;publish();}
  else if(m.kind==='active')setActive(m.active);
  else if(m.kind==='step'&&!active&&run?.status==='exploring'){
   // Deterministic fixed-tick diagnostic; never used by live presentation.
   for(let i=0;i<Math.min(300,Math.max(0,m.ticks|0))&&run.status==='exploring';i++)tick();
   publish();
  }
 }catch(error){active=false;stop();postMessage({kind:'error',message:String(error?.stack||error)});}
};
