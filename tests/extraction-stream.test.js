import {archetypeAt} from '../src/expedition/archetypes.js';
import test from 'node:test';
import {createApp} from '../server/index.js';
import {generateWorld} from '../src/expedition/world.js';
import assert from 'node:assert/strict';

async function client(url,saved){
 const post=async(path,data,cookie='')=>fetch(url+path,{method:'POST',body:JSON.stringify(data),headers:{cookie,'Content-Type':'application/json'}});
 const guest=saved?null:await post('/api/guest',{});
 if(guest)assert.equal(guest.status,200);
 const cookie=saved||guest.headers.get('set-cookie').split(';')[0];
 const stream=await fetch(url+'/api/extraction',{headers:{cookie}});
 assert.equal(stream.status,200);
 const reader=stream.body.pipeThrough(new TextDecoderStream()).getReader();
 let buffer='';
 async function next(check=()=>true){
  for(;;){
   while(!buffer.includes('\n\n')){const {done,value}=await reader.read();if(done)throw Error('closed');buffer+=value;}
   const i=buffer.indexOf('\n\n'),frame=buffer.slice(0,i);buffer=buffer.slice(i+2);
   if(!frame.startsWith('data: '))continue;
   const data=JSON.parse(frame.slice(6));
   if(data.error)throw Error(data.error);
   if(check(data))return data;
  }
 }
 const info=await next();
 return {cookie,info,next,close:()=>reader.cancel(),cmd:(action,goal,data={})=>post('/api/extraction',{epoch:info.epoch,action,goal,squadId:'starter',...data},cookie)};
}
test('two guest streams share a map, reconnect and leave independently',{timeout:15000},async ctx=>{
 const app=createApp();
 await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
 ctx.after(()=>{app.closeAllConnections();app.close();});
 const url='http://127.0.0.1:'+app.address().port;
 const a=await client(url),b=await client(url);
 assert.equal(a.info.seed,b.info.seed);
 let sites=generateWorld(a.info.seed,archetypeAt(a.info.epoch)).sites.filter(s=>s.kind==='start');
 assert.equal(a.info.squads[0].used,false);
 assert.equal((await a.cmd('Join',-1)).status,409);
 assert.equal((await a.cmd('Join',sites[0].id,{epoch:a.info.epoch-1})).status,409);
 assert.equal((await a.cmd('Join',sites[0].id,{squadId:'invented'})).status,409);
 const deploy=()=>a.cmd('Join',sites[0].id,{types:['rogue'],deployment:{squad:[]}});
 assert.deepEqual((await Promise.all([deploy(),deploy()])).map(x=>x.status).sort(),[202,409]);
 await b.cmd('Join',sites[1].id);
 let s=await a.next(x=>x.count===2&&x.active),t=await b.next(x=>x.count===2&&x.active);
 assert.equal(s.seed,t.seed);
 assert.notEqual(s.units[0].id,t.units[0].id);
 assert.equal(s.units.filter(u=>u.owner===0).length,3);
 await a.cmd('Extract');
 const blocked=await a.next(x=>x.message?.includes('Collect loot'));
 assert.notEqual(blocked.directive,'Extract');
 await a.cmd('Rally',sites[1].id);const e=await a.next(x=>x.order?.goal===sites[1].id);
 const after=await a.next(x=>x.tick>e.tick+5);
 assert.ok(Math.hypot(after.units[0].x-e.units[0].x,after.units[0].y-e.units[0].y)>0);
 await a.close();
 const again=await client(url,a.cookie);
 assert.equal(again.info.runId,e.runId);
 assert.equal(again.info.count,2);
 assert.equal(again.info.order.goal,sites[1].id);
 await again.cmd('Reset');await b.next(x=>x.count===1);
 const result=await again.next(x=>!x.active&&x.result?.reason==='abandoned');
 assert.equal(result.result.stranded,3);assert.equal(result.bankTotal,0);
 await again.close();
 const restored=await client(url,a.cookie);
 assert.equal(restored.info.result.receipt,result.result.receipt);
 await restored.cmd('Reset');
 await restored.next(x=>!x.active&&!x.result);
 assert.equal(restored.info.squads[0].used,true);
 assert.equal((await restored.cmd('Join',sites[0].id)).status,409);
 await restored.close();await b.close();
});

// Independent app instances use the same real SQLite volume and signed profile.
// Closing without the shutdown hook deliberately discards in-memory worker state.
test('persistent server recovers admitted squads after abrupt loss and saves exact orders on shutdown',{timeout:15000},async ctx=>{
 const {mkdtemp,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const {openHistory}=await import('../server/history.js');
 const {createGuests}=await import('../server/guest.js');
 const folder=await mkdtemp(join(tmpdir(),'extraction-recovery-'));
 const db=join(folder,'history.sqlite'),guests=createGuests({key:'recovery-test-key-not-for-production'});
 let app;
 async function start(){
  app=createApp({history:openHistory(db),guests});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  return 'http://127.0.0.1:'+app.address().port;
 }
 async function stop(graceful){
  if(graceful)await app.checkpointExtraction();
  app.closeAllConnections();await new Promise(resolve=>app.close(resolve));app=null;
 }
 ctx.after(async()=>{if(app)await stop(false);await rm(folder,{recursive:true,force:true});});
 let url=await start();
 const a=await client(url);
 const sites=generateWorld(a.info.seed,archetypeAt(a.info.epoch)).sites.filter(s=>s.kind==='start');
 await a.cmd('Join',sites[0].id);const admitted=await a.next(d=>d.active);
 const ids=admitted.units.filter(u=>u.owner===0).map(u=>u.id);
 await a.close();await stop(false);
 url=await start();
 // Allow a cold worker to restore the world and tick before any client connects.
 await new Promise(resolve=>setTimeout(resolve,1500));
 const b=await client(url,a.cookie);
 assert.equal(b.info.runId,admitted.runId);
 assert.deepEqual(b.info.units.filter(u=>u.owner===0).map(u=>u.id),ids);
 assert.ok(b.info.tick>admitted.tick);
 await b.cmd('Rally',sites[1].id);const ordered=await b.next(d=>d.order?.goal===sites[1].id);
 await b.close();await stop(true);
 url=await start();
 const c=await client(url,a.cookie);
 assert.equal(c.info.runId,admitted.runId);assert.equal(c.info.order.goal,sites[1].id);assert.ok(c.info.tick>=ordered.tick);
 await c.cmd('Reset');const result=await c.next(d=>!d.active&&d.result?.reason==='abandoned');
 await c.close();await stop(false);
 url=await start();const d=await client(url,a.cookie);
 assert.ok(!d.info.active);assert.equal(d.info.result.receipt,result.result.receipt);
 assert.equal(d.info.squads[0].used,true);assert.equal(d.info.bankTotal,result.bankTotal);
 await d.close();
});

test('real server process survives SIGKILL and SIGTERM using the same persistent volume',{timeout:20000},async ctx=>{
 const {spawn}=await import('node:child_process');
 const {once}=await import('node:events');
 const {mkdtemp,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const folder=await mkdtemp(join(tmpdir(),'extraction-process-'));
 let child;
 async function start(){
  const env={...process.env,PORT:'0',HISTORY_DATA_DIR:folder,GUEST_SIGNING_KEY:'test-extraction-restart-key-123456789',QUICK_ROUND_WORKERS:'0'};
  delete env.RAILWAY_ENVIRONMENT_ID;delete env.RAILWAY_VOLUME_MOUNT_PATH;
  child=spawn(process.execPath,['server/index.js'],{env,stdio:['ignore','pipe','pipe']});
  const current=child;
  return new Promise((resolve,reject)=>{
   let output='';
   current.stderr.on('data',data=>{output+=data;});
   current.stdout.on('data',data=>{
    output+=data;const match=output.match(/Quick Play listening on (\d+)/);
    if(match)resolve('http://127.0.0.1:'+match[1]);
   });
   current.once('error',reject);current.once('exit',(code,signal)=>reject(Error('Server exited '+code+'/'+signal+' '+output)));
  });
 }
 async function stop(signal){
  const current=child;if(!current||current.exitCode!==null||current.signalCode!==null)return;
  const exited=once(current,'exit');current.kill(signal);const [code,actual]=await exited;child=null;
  if(signal==='SIGTERM')assert.equal(code,0);else assert.equal(actual,signal);
 }
 ctx.after(async()=>{await stop('SIGKILL');await rm(folder,{recursive:true,force:true});});
 const first=await client(await start());
 const sites=generateWorld(first.info.seed,archetypeAt(first.info.epoch)).sites.filter(s=>s.kind==='start');
 await first.cmd('Join',sites[0].id);const joined=await first.next(d=>d.active);
 await stop('SIGKILL');await first.close().catch(()=>{});
 const second=await client(await start(),first.cookie);
 assert.equal(second.info.runId,joined.runId);
 await second.cmd('Rally',sites[1].id);await second.next(d=>d.order?.goal===sites[1].id);
 await stop('SIGTERM');await second.close().catch(()=>{});
 const third=await client(await start(),first.cookie);
 assert.equal(third.info.runId,joined.runId);assert.equal(third.info.order.goal,sites[1].id);
 await third.close();await stop('SIGTERM');
});
