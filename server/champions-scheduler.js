// Explicitly configured one-off Arena Day. No default schedule or hidden registration.
// Batch runs in a separate process, not in the Quick Play simulation loop.
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const worker=fileURLToPath(new URL('../scripts/champions-day.js',import.meta.url));
export function championSchedule(env=process.env){
 const values=[env.CHAMPIONS_BATCH_AT,env.CHAMPIONS_START_AT,env.CHAMPIONS_ADVANCE_COUNT];
 if(values.every(v=>!v))return null;
 const [batch,start,advance]=values;
 const batchAt=Date.parse(batch),startAt=Date.parse(start),advanceCount=Number(advance);
 if(!batch?.endsWith('Z')||!start?.endsWith('Z')||!Number.isSafeInteger(batchAt)||!Number.isSafeInteger(startAt)||batchAt>=startAt||!Number.isInteger(advanceCount)||advanceCount<1||advanceCount>99)throw Error('Invalid Champions Day UTC batch/start/advance configuration');
 return {id:new Date(startAt).toISOString().slice(0,10),batchAt,startAt,advanceCount,start};
}
export function startChampionScheduler(store,{config=championSchedule(),now=Date.now,launch=(args)=>spawn(process.execPath,[worker,...args],{stdio:'inherit'})}={}){
 if(!config)return ()=>{};
 let attempted=false,child=null;
 function pump(){
  if(attempted||now()<config.batchAt||now()>=config.startAt)return;
  const status=store.status(config.id);if(status&&status!=='building'){attempted=true;return;}
  attempted=true;
  child=launch([config.id,config.start,String(config.advanceCount)]);
  child.once('error',()=>console.error('Champions batch worker launch failed'));
  child.once('exit',code=>{child=null;if(code!==0)console.error('Champions batch failed or missed its publication window; use operator recovery');});
 }
 const timer=setInterval(pump,60000);timer.unref();pump();
 return ()=>{clearInterval(timer);child?.kill();};
}
