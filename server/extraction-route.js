import {Worker} from 'node:worker_threads';
import {body,headers,json} from './http-response.js';

export function extractionRoute({extractionBank:bank,extractionEntries:entries,extractionStock:stock,wallet}){
 const streams=new Map(),pending=new Map(),joining=new Map();
 let worker,retry,latest,stockRetry;
 function saveStock(){
  if(!latest)return;
  try{stock.save(latest);latest=null;}
  catch(error){
   console.error('Extraction stock save failed',error);
   stockRetry??=setTimeout(()=>{stockRetry=null;saveStock();},2000);
   stockRetry.unref();
  }
 }
 function flush(key){
  const queue=pending.get(key);
  if(!queue)return;
  try{
   while(queue.length){
    const entry=queue[0];
    if(entry)bank.record(key,entry.receipt,entry.secured,entry.result);
    else bank.clear(key);
    queue.shift();
   }
   pending.delete(key);
  }catch(e){
   console.error('Extraction bank write failed',e);
   retry??=setTimeout(()=>{
    retry=null;
    for(const id of pending.keys())flush(id);
   },2000);
   retry.unref();
  }
 }
 function start(){
  const w=new Worker(new URL('./extraction-worker.js',import.meta.url),{workerData:{stock:latest??stock.read()}});
  w.on('message',({key,text,award,clear,posts,accepted,rejected,checkpoint})=>{
   if(checkpoint){latest=checkpoint;saveStock();return;}
   const entry=joining.get(key);
   if(entry&&(accepted||rejected)===entry.ticket){
    joining.delete(key);
    if(rejected)entries.reject(key,entry);
    else if(streams.has(key))streams.get(key).admission=null;
   }
   if(rejected)return;
   // Persist awards even when the client has disconnected. FIFO messages
   // guarantee the bank update precedes the corresponding result frame.
   if(award||clear){
    const queue=pending.get(key)??[];
    queue.push(award??null);pending.set(key,queue);
   }
   flush(key);
   if(award||clear)return;
   const res=streams.get(key);
   if(!res)return;
   if(res.writableLength>256000){res.destroy();return;}
   const frame=JSON.parse(text);
   if(!frame.error){
    res.admission=posts?{epoch:frame.epoch,posts}:null;
    if(posts)frame.squads=entries.list(key,frame.epoch);
    const saved=bank.read(key);frame.bankTotal=pending.has(key)?null:saved.total;
    if(!frame.active||frame.done)frame.result=pending.has(key)?frame.result:saved.result??frame.result;
   }
   res.write('data: '+JSON.stringify(frame)+'\n\n');
  });
  w.on('error',e=>console.error('Extraction worker',e));
  w.on('exit',()=>{
   if(worker!==w)return;
   worker=null;
   joining.clear();
   for(const res of streams.values())res.end();
   streams.clear();
  });
  w.unref();return w;
 }
 async function handle(req,res,identity,traffic,ip){
  const key=identity(req)?.id;
  if(!key)return json(res,401,{error:'Guest profile required'});
  if(req.method==='GET'){
   if(!streams.has(key)&&streams.size>=32)return json(res,503,{error:'Map busy'});
   const release=traffic.openStream(ip);
   if(!release)return json(res,429,{error:'Too many connections'});
   res.once('close',release);
   worker??=start();
   const prior=streams.get(key);
   streams.set(key,res);
   if(prior)prior.end('event: replaced\ndata: {}\n\n');
   res.writeHead(200,{...headers,'Content-Type':'text/event-stream','X-Accel-Buffering':'no'});
   res.write('retry: 2000\n\n');
   worker.postMessage({kind:'connect',key});
   res.on('close',()=>{
    if(streams.get(key)!==res)return;
    streams.delete(key);worker?.postMessage({kind:'disconnect',key});
   });
   return;
  }
  if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
  const cmd=await body(req);
  if(!streams.has(key)||!worker||identity(req)?.id!==key)return json(res,409,{error:'Reconnect to the map'});
  let deployment;
  if(cmd?.action==='Join'){
   const admission=streams.get(key).admission;
   if(!admission||joining.has(key)||admission.epoch!==cmd.epoch||!admission.posts.includes(cmd.goal))
    return json(res,409,{error:'Check the current map and choose a watch post.'});
   const equipped=wallet?.forMatch(key,null);
   deployment=entries.reserve(key,admission.epoch,cmd.squadId);
   if(!deployment)return json(res,409,{error:'Squad unavailable. Choose another or win Quick Play.'});
   if(!deployment.outfit)deployment.outfit=equipped;
   deployment.tint=equipped?.tint??null;
   joining.set(key,deployment);
  }
  worker.postMessage({kind:'command',key,cmd,deployment});
  return json(res,202,{ok:true});
 }
 handle.close=()=>{clearTimeout(retry);clearTimeout(stockRetry);for(const res of streams.values())res.end();worker?.terminate();};
 return handle;
}
