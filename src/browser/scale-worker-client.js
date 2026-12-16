// Single in-flight request and generation guard. Caller controls scheduling;
// a slow worker never queues an unbounded backlog of simulation requests.
export function createScaleWorkerClient({makeWorker=()=>new Worker(new URL('./scale-worker.js?v=engine-360-r16',import.meta.url),{type:'module'}),onFrame=()=>{},onError=()=>{}}={}){
 let worker=null,pending=null,generation=0,requestId=0,disposed=false;
 function close(){if(worker)worker.terminate();worker=null;pending=null;}
 function fail(message){close();onError(message);}
 function start(options){
  if(disposed)return false;
  close();generation++;
  try{
   const active=makeWorker();worker=active;
   active.addEventListener('message',event=>{
    if(worker!==active||!pending)return;
    const data=event.data;
    if(data?.generation!==generation||data?.requestId!==pending.requestId)return;
    const elapsed=performance.now()-pending.sent;pending=null;
    if(data.kind==='error'){fail(data.message);return;}
    if(data.kind!=='frame'){fail('Invalid worker response');return;}
    onFrame(data,elapsed);
   });
   active.addEventListener('error',event=>{if(worker===active)fail(event.message||'Worker unavailable');});
   active.addEventListener('messageerror',()=>{if(worker===active)fail('Worker message could not be decoded');});
   return send('start',{options});
  }catch(error){fail(String(error?.message||error));return false;}
 }
 function send(kind,fields){
  if(!worker||pending||disposed)return false;
  const id=++requestId;pending={requestId:id,sent:performance.now()};
  try{worker.postMessage({kind,requestId:id,generation,...fields});return true;}
  catch(error){fail(String(error?.message||error));return false;}
 }
 return {start,advance:steps=>send('advance',{steps}),activate:region=>send('activate',{region}),get busy(){return !!pending;},dispose(){disposed=true;close();}};
}
