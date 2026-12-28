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
