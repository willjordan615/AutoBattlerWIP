// Opt-in weekly Sunday Arena Day or explicit one-off. No hidden registration.
// Batch runs in a separate process, not in the Quick Play simulation loop.
import {spawn} from 'node:child_process';
import {setPriority} from 'node:os';
import {AI_READY_TARGET} from './champions-bots.js';
import {fileURLToPath} from 'node:url';
const worker=fileURLToPath(new URL('../scripts/champions-day.js',import.meta.url));
function launchWorker(args){
 const child=spawn(process.execPath,[worker,...args],{stdio:'inherit'});
 try{if(child.pid)setPriority(child.pid,10);}catch{} // best effort; no elevated permissions required
 return child;
}
export function championSchedule(env=process.env){
 if(env.CHAMPIONS_WEEKLY==='true'){
  const advanceCount=Number(env.CHAMPIONS_ADVANCE_COUNT);
  if(env.CHAMPIONS_BATCH_AT||env.CHAMPIONS_START_AT||!Number.isInteger(advanceCount)||advanceCount<1||advanceCount>99)throw Error('Weekly Champions Day requires an explicit advancement cutoff and no one-off dates');
  return {weekly:true,advanceCount};
 }
 const values=[env.CHAMPIONS_BATCH_AT,env.CHAMPIONS_START_AT,env.CHAMPIONS_ADVANCE_COUNT];
 if(values.every(v=>!v))return null;
 const [batch,start,advance]=values;
 const batchAt=Date.parse(batch),startAt=Date.parse(start),advanceCount=Number(advance);
 if(!batch?.endsWith('Z')||!start?.endsWith('Z')||!Number.isSafeInteger(batchAt)||!Number.isSafeInteger(startAt)||batchAt>=startAt||!Number.isInteger(advanceCount)||advanceCount<1||advanceCount>99)throw Error('Invalid Champions Day UTC batch/start/advance configuration');
 return {id:new Date(startAt).toISOString().slice(0,10),batchAt,startAt,advanceCount,start};
}
export function weeklyChampionWindow(time,advanceCount){
 const d=new Date(time);if(d.getUTCDay()!==0)return null;
 d.setUTCHours(10,0,0,0);const batchAt=d.getTime(),startAt=batchAt+3600000;
 return {id:new Date(startAt).toISOString().slice(0,10),batchAt,startAt,start:new Date(startAt).toISOString(),advanceCount};
}
export function startChampionScheduler(store,{config=championSchedule(),now=Date.now,launch=launchWorker}={}){
 if(!config)return ()=>{};
 let attempted=null,child=null;
 function pump(){
  const t=now(),event=config.weekly?weeklyChampionWindow(t,config.advanceCount):config;
  if(!event||child||attempted===event.id||t<event.batchAt||t>=event.startAt)return;
  const status=store.status(event.id);
  if(status&&status!=='building'){attempted=event.id;return;}
  // Weekly capture must not silently select a different field after an outage.
  // A previously captured building event can resume until presentation time.
  if(config.weekly&&!status&&t>=event.batchAt+60000){attempted=event.id;console.error('Champions weekly capture missed; event not started');return;}
  attempted=event.id;
  child=launch([event.id,event.start,String(event.advanceCount)]);
  child.once('error',()=>console.error('Champions batch worker launch failed'));
  child.once('exit',code=>{child=null;if(code!==0)console.error('Champions batch failed or missed its publication window; use operator recovery');});
 }
 const timer=setInterval(pump,10000);timer.unref();pump();
 return ()=>{clearInterval(timer);child?.kill();};
}

 // Optional replenishment between events; separate worker, bounded batches, no HTTP work.
 export function startChampionTraining(store,{enabled=process.env.CHAMPIONS_TRAIN==='true',now=Date.now,launch=launchWorker,config=championSchedule()}={}){
  if(!enabled)return ()=>{};
  let child=null,last=-Infinity;
  function pump(){
   const t=now(),event=config?.weekly?weeklyChampionWindow(t,config.advanceCount):config;
   if(event&&t>=event.batchAt-3600000&&t<event.startAt){child?.kill();return;}
   if(child||t-last<300000||store.bots.stats().ready>=AI_READY_TARGET)return;
   last=t;child=launch(['train','4']);
   child.once('error',()=>{child=null;console.error('Champion qualification worker launch failed');});
   child.once('exit',()=>{child=null;});
  }
  const timer=setInterval(pump,10000);timer.unref();pump();
  return ()=>{clearInterval(timer);child?.kill();};
 }
