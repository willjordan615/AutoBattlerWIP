import {Worker} from 'node:worker_threads';

export function lockedRound(match){
 return structuredClone({seed:match.seed,round:match.round,phase:match.phase,players:match.players,lastSpawnSlots:match.lastSpawnSlots});
}

// One bounded FIFO for the whole HTTP service. No worker per match.
export function createQuickRoundPool({workers=1,maxJobs=16,timeoutMs=30000,makeWorker=()=>new Worker(new URL('./quick-round-worker.js',import.meta.url))}={}){
 if(!Number.isInteger(workers)||workers<1||workers>4||!Number.isInteger(maxJobs)||maxJobs<workers||!Number.isFinite(timeoutMs)||timeoutMs<=0)throw Error('Invalid round pool limits');
 const pending=[],slots=new Set();let nextId=0,closed=false;
 function finish(job,error,prepared){clearTimeout(job.timer);queueMicrotask(()=>{if(!job.cancelled&&!closed)job.done(error,prepared);});}
 function retire(slot){
  if(!slots.delete(slot))return;
  slot.worker.terminate().catch(()=>{});
 }
 function failed(slot,error){
  if(!slots.has(slot))return;
  const job=slot.job;retire(slot);
  if(job)finish(job,error);
  dispatch();
 }
 function spawn(){
  const worker=makeWorker(),slot={worker,job:null};slots.add(slot);
  worker.unref();
  worker.on('message',message=>{
   if(!slots.has(slot)||!slot.job||message.id!==slot.job.id)return;
   const job=slot.job;slot.job=null;worker.unref();
   finish(job,message.error?Error(message.error):null,message.prepared);
   dispatch();
  });
  worker.on('error',()=>failed(slot,Error('Round worker failed')));
  worker.on('exit',()=>failed(slot,Error('Round worker exited')));
  return slot;
 }
 function dispatch(){
  if(closed)return;
  while(pending.length){
   let slot=[...slots].find(s=>!s.job);
   if(!slot){
    if(slots.size>=workers)return;
    try{slot=spawn();}catch{finish(pending.shift(),Error('Round worker unavailable'));continue;}
   }
   const job=pending.shift();slot.job=job;
   slot.worker.ref();
   try{slot.worker.postMessage({id:job.id,snapshot:job.snapshot});}catch{failed(slot,Error('Round worker dispatch failed'));}
  }
 }
 function submit(snapshot,done){
  if(closed||pending.length+[...slots].filter(s=>s.job).length>=maxJobs)throw Error('Round queue full');
  const job={id:++nextId,snapshot,done,cancelled:false,timer:null};
  job.timer=setTimeout(()=>{
   const i=pending.indexOf(job);
   if(i>=0){pending.splice(i,1);finish(job,Error('Round queue timed out'));return;}
   const slot=[...slots].find(s=>s.job===job);if(slot)failed(slot,Error('Round preparation timed out'));
  },timeoutMs);job.timer.unref();pending.push(job);dispatch();
  return ()=>{job.cancelled=true;const i=pending.indexOf(job);if(i>=0){pending.splice(i,1);clearTimeout(job.timer);}};
 }
 function close(){
  closed=true;for(const job of pending){job.cancelled=true;clearTimeout(job.timer);}pending.length=0;
  for(const slot of slots){if(slot.job){slot.job.cancelled=true;clearTimeout(slot.job.timer);}retire(slot);}
 }
 return {submit,close,counts:()=>({queued:pending.length,active:[...slots].filter(s=>s.job).length,workers:slots.size})};
}
