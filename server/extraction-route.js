import {extractionStream} from './extraction-sse.js';
import {Worker} from 'node:worker_threads';
import {body,headers,json} from './http-response.js';

export function extractionRoute({extractionBank:bank,extractionEntries:entries,extractionStock:stock,extractionCheckpoint:checkpoint,wallet}){
 const streams=new Map(),joining=new Map();
 let worker,retry,closing=false,shutdownResolve,shutdownReject,backoff=2000;
 // A reservation not included in a committed checkpoint was never admitted.
 entries.releasePending();
 function start(){
  const w=new Worker(new URL('./extraction-worker.js',import.meta.url),{workerData:{stock:stock.read(),world:checkpoint.read()}});
  let failed=false;
  w.on('message',({key,text,posts,playing,rejected,worldCheckpoint,depletion,effects,shutdown})=>{
   if(worker!==w||failed)return;
   try{
    if(worldCheckpoint){
     checkpoint.save(worldCheckpoint,depletion,effects);backoff=2000;
     for(const effect of effects)if(effect.accepted){
      joining.delete(effect.key);
      if(streams.has(effect.key))streams.get(effect.key).admission=null;
     }
     if(shutdown)shutdownResolve?.();
     return;
    }
    const entry=joining.get(key);
    if(rejected){
     if(entry?.ticket===rejected){entries.reject(key,entry);joining.delete(key);}
     return;
    }
    const res=streams.get(key);
    if(!res)return;
    const payload=clientFrame(text,playing,posts,key,res,bank,entries);
    res.write('data: '+payload+'\n\n');
   }catch(error){
    // Do not expose frames or awards from a world whose durable write failed.
    failed=true;console.error('Extraction persistence failed',error);
    shutdownReject?.(error);void w.terminate();
   }
  });
  w.on('error',e=>console.error('Extraction worker',e));
  w.on('exit',()=>{
   if(worker!==w)return;
   worker=null;
   joining.clear();
   for(const res of streams.values())res.end();
   streams.clear();
   if(closing){shutdownReject?.(Error('Extraction worker stopped before checkpoint'));return;}
   try{entries.releasePending();}catch(error){console.error('Extraction reservation recovery failed',error);}
   // Resume offline parties even if nobody has reconnected yet.
   retry=setTimeout(()=>{retry=null;if(!closing&&!worker)worker=start();},backoff);
   retry.unref();backoff=Math.min(backoff*2,30000);
  });
  w.unref();return w;
 }
 if(checkpoint.read())worker=start();
 async function handle(req,res,identity,traffic,ip){
  if(closing)return json(res,503,{error:'Server restarting. Reconnect shortly.'});
  const key=identity(req)?.id;
  if(!key)return json(res,401,{error:'Guest profile required'});
  if(req.method==='GET'){
   if(!streams.has(key)&&streams.size>=32)return json(res,503,{error:'Map busy'});
   const release=traffic.openStream(ip);
   if(!release)return json(res,429,{error:'Too many connections'});
   res.once('close',release);
   worker??=start();
   const prior=streams.get(key);
   const stream=extractionStream(req,res,headers);
   streams.set(key,stream);
   if(prior)prior.end('event: replaced\ndata: {}\n\n');
   worker.postMessage({kind:'connect',key});
   res.on('close',()=>{
    if(streams.get(key)!==stream)return;
    streams.delete(key);worker?.postMessage({kind:'disconnect',key});
   });
   return;
  }
  if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
  const cmd=await body(req);
  if(closing||!streams.has(key)||!worker||identity(req)?.id!==key)return json(res,409,{error:'Reconnect to the map'});
  let deployment;
  if(cmd?.action==='Join'){
   const admission=streams.get(key).admission;
   if(!admission||joining.has(key)||admission.epoch!==cmd.epoch||!admission.posts.includes(cmd.goal))
    return json(res,409,{error:'Check the current map and choose a watch post.'});
   const equipped=wallet?.forMatch(key,null);
   deployment=entries.reserve(key,admission.epoch,cmd.squadId,{pending:true});
   if(!deployment)return json(res,409,{error:'Squad unavailable. Choose another or win Quick Play.'});
   if(!deployment.outfit)deployment.outfit=equipped;
   deployment.tint=equipped?.tint??null;
   joining.set(key,deployment);
  }
  worker.postMessage({kind:'command',key,cmd,deployment});
  return json(res,202,{ok:true});
 }
 handle.shutdown=async()=>{
  closing=true;clearTimeout(retry);
  const w=worker;
  if(!w)return;
  w.ref();
  let timeout;
  try{
   await new Promise((resolve,reject)=>{
    shutdownResolve=resolve;shutdownReject=reject;
    timeout=setTimeout(()=>reject(Error('Extraction shutdown checkpoint timed out')),4000);
    w.postMessage({kind:'shutdown'});
   });
  }finally{clearTimeout(timeout);shutdownResolve=shutdownReject=null;handle.close();}
 };
 handle.close=()=>{
  closing=true;clearTimeout(retry);
  const w=worker;worker=null;
  for(const res of streams.values())res.end();streams.clear();
  if(w)void w.terminate();
 };
 return handle;
}

// The worker has already encoded the full private view. During play only
// the latest account balance needs to be added on the server thread.
export function clientFrame(text,playing,posts,key,stream,bank,entries){
 if(playing){
  stream.admission=null;
  const total=bank.read(key).total;
  if(total===undefined)return text;
  return text.slice(0,-1)+',"bankTotal":'+JSON.stringify(total)+'}';
 }
 // Lobby, settlement and error frames have different merge rules.
 const frame=JSON.parse(text);
 if(frame.error)return text;
 stream.admission=posts?{epoch:frame.epoch,posts}:null;
 if(posts)frame.squads=entries.list(key,frame.epoch);
 const saved=bank.read(key);
 frame.bankTotal=saved.total;
 if(!frame.active||frame.done)frame.result=saved.result??frame.result;
 return JSON.stringify(frame);
}
