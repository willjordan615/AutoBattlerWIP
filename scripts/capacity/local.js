// Disposable loopback instance. The trusted ingress setting is confined to this
// fixture so separate test households do not all appear as one localhost IP.
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createApp} from '../../server/index.js';
import {openHistory} from '../../server/history.js';
import {createQuickRoundPool} from '../../server/quick-round-pool.js';
import assert from 'node:assert/strict';

export async function local(run){
 const dir=await mkdtemp(join(tmpdir(),'rr-capacity-'));
 const root=new AbortController(),cleanups=[],requests=new Map();
 let server;
 try{
  const history=openHistory(join(dir,'history.sqlite'));
  const roundPool=createQuickRoundPool({workers:1});
  server=createApp({history,roundPool,trustRailwayIngress:true,agentPlayEnabled:false,agentRegistrationOpen:false});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port+'/';
  async function guest(id,household=id){
   let cookie='';
   async function request(path,options={}){
    const url=new URL(path,base);
    assert.equal(url.origin,base.slice(0,-1));
    const start=performance.now();
    const headers={...options.headers,cookie,'x-real-ip':'192.0.2.'+household};
    const signal=AbortSignal.any([root.signal,options.signal??AbortSignal.timeout(15000)]);
    const response=await fetch(url,{...options,headers,redirect:'error',signal});
    const route=(options.method||'GET')+' '+url.pathname;
    if(!requests.has(route))requests.set(route,[]);
    requests.get(route).push({status:response.status,ms:performance.now()-start});
    return response;
   }
   const post=(path,data)=>request(path,{method:'POST',body:JSON.stringify(data),headers:{'Content-Type':'application/json'}});
   const res=await post('/api/guest',{});
   assert.equal(res.status,200,'Guest '+id+' HTTP '+res.status);
   cookie=res.headers.get('set-cookie').split(';')[0];await res.json();
   return {id,request,post};
  }
  const outcome=await run({guest,signal:root.signal,cleanup:fn=>cleanups.push(fn)});
  const routes={};
  for(const [key,list] of requests){
   const times=list.map(r=>r.ms).sort((a,b)=>a-b);
   const codes={};
   for(const {status} of list)codes[status]=(codes[status]||0)+1;
   routes[key]={codes,p95HeadersMs:Math.round(times[Math.ceil(times.length*.95)-1])};
  }
  return {...outcome,routes};
 }finally{
  for(const stop of cleanups.reverse())stop();
  root.abort();
  if(server){
   const closed=once(server,'close');
   server.close();server.closeAllConnections();await closed;
  }
  await rm(dir,{recursive:true,force:true});
 }
}

export async function stream(user,path='/api/extraction'){
 const abort=new AbortController();
 const res=await user.request(path,{headers:{Accept:'text/event-stream'},signal:AbortSignal.any([abort.signal,AbortSignal.timeout(120000)])});
 if(!res.ok)return {status:res.status,error:(await res.json()).error};
 const reader=res.body.pipeThrough(new TextDecoderStream()).getReader();
 let buf='';
 async function next(check=()=>true){
  for(;;){
   while(!buf.includes('\n\n')){
    const chunk=await reader.read();
    if(chunk.done)throw Error('Stream ended before expected frame');
    buf+=chunk.value;
   }
   const i=buf.indexOf('\n\n'),frame=buf.slice(0,i);buf=buf.slice(i+2);
   const line=frame.split('\n').find(s=>s.startsWith('data: '));
   if(!line)continue;
   const data=JSON.parse(line.slice(6));
   if(data.error||check(data))return data;
  }
 }
 return {status:res.status,next,close:()=>abort.abort()};
}
