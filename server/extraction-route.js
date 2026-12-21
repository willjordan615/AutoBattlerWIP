import {Worker} from 'node:worker_threads';
import {body,headers,json} from './http-response.js';

export function extractionRoute(){
 const streams=new Map();
 let worker;
 function start(){
  const w=new Worker(new URL('./extraction-worker.js',import.meta.url));
  w.on('message',({key,text})=>{
   const res=streams.get(key);
   if(!res)return;
   if(res.writableLength>256000){res.destroy();return;}
   res.write('data: '+text+'\n\n');
  });
  w.on('error',e=>console.error('Extraction worker',e));
  w.on('exit',()=>{
   if(worker!==w)return;
   worker=null;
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
  worker.postMessage({kind:'command',key,cmd});
  return json(res,202,{ok:true});
 }
 handle.close=()=>{for(const res of streams.values())res.end();worker?.terminate();};
 return handle;
}
