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
 // Fixed UTC: 03:00 EST snapshot, earliest playback at 06:00 EST.
 d.setUTCHours(8,0,0,0);const batchAt=d.getTime();
 d.setUTCHours(11,0,0,0);const startAt=d.getTime();
 return {id:new Date(startAt).toISOString().slice(0,10),batchAt,startAt,start:new Date(startAt).toISOString(),advanceCount};
}
export function startChampionScheduler(store,{config=championSchedule(),now=Date.now,launch=launchWorker}={}){
 if(!config)return ()=>{};
 if(config.weekly)console.info('Champions weekly scheduler enabled: Sunday 08:00 UTC capture, playback from 11:00 UTC');
 let attempted=null,child=null,retryAt=0;
 function run(args){
  child=launch(args);
  child.once('error',()=>console.error('Champions batch worker launch failed'));
  child.once('close',code=>{
   child=null;
   if(code!==0){
    // Retry a failed launch within the capture minute, then only a saved field.
    const capturing=args[3]==='weekly'&&!store.pendingWeekly();
    if(capturing)attempted=null;
    retryAt=now()+(capturing?10000:60000);
    console.error('Champions batch failed',args[0],code);
   }
  });
 }
 function pump(){
  const t=now();
  if(child||t<retryAt)return;
  // A captured field survives restarts, including after the intended start
  // and across midnight. Resume only unplayed series from the saved field.
  const pending=config.weekly&&store.pendingWeekly();
  if(pending){run(['resume-weekly',pending]);return;}
  const event=config.weekly?weeklyChampionWindow(t,config.advanceCount):config;
  if(!event||attempted===event.id||t<event.batchAt||(!config.weekly&&t>=event.startAt))return;
  const status=store.status(event.id);
  attempted=event.id;
  if(status&&(config.weekly||status!=='building'))return;
  // An outage must never substitute later nominations for a missed snapshot.
  if(config.weekly&&t>=event.batchAt+60000){
   console.error('Champions weekly capture missed; event not started',event.id);return;
  }
  const args=[event.id,event.start,String(event.advanceCount)];
  if(config.weekly)args.push('weekly');
  run(args);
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
   if((event&&t>=event.batchAt-3600000&&t<event.startAt)||(config?.weekly&&store.pendingWeekly())){child?.kill();return;}
   if(child||t-last<300000||store.bots.stats().ready>=AI_READY_TARGET)return;
   last=t;child=launch(['train','4']);
   child.once('error',()=>{child=null;console.error('Champion build worker launch failed');});
   child.once('exit',()=>{child=null;});
  }
  const timer=setInterval(pump,10000);timer.unref();pump();
  return ()=>{clearInterval(timer);child?.kill();};
 }
