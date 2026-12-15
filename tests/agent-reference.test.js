import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
const path=fileURLToPath(new URL('../agents/reference.mjs',import.meta.url));
async function fixture(t,{stalled=false}={}){
 let left=false,reads=0;const requests=[];
 const server=createServer((req,res)=>{
  const route=req.url.slice('/api/agent/v1/'.length);requests.push(route);
  const now=Date.now();
  let result;
  switch(route){
   case 'status':result={enabled:true};break;
   case 'state':reads++;result=left?{status:'idle'}:reads===1?{status:'idle'}:{status:'matched',phase:'combat',round:1,seat:0,revision:1,serverNow:now,deadline:stalled?now-20000:now+30000};break;
   case 'combat-logs':result={rounds:[]};break;
   case 'join':result={status:'matched',phase:'combat',round:1,seat:0,revision:1,serverNow:now,deadline:stalled?now-20000:now+30000};break;
   case 'rules':case 'modules':result={};break;
   case 'leave':left=true;result={status:'idle'};break;
   default:res.statusCode=404;result={};
  }
  req.resume();res.setHeader('Content-Type','application/json');res.end(JSON.stringify(result));
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(()=>{server.closeAllConnections();server.close();});
 const child=spawn(process.execPath,[path],{env:{...process.env,RR_HOST:'http://127.0.0.1:'+server.address().port,RR_AGENT_TOKEN:'test-only',RR_SUPPORT_TICKET:'',RR_SUPPORT_SESSION:'0',RR_CHASSIS:'bruiser'},stdio:['ignore','pipe','pipe']});
 t.after(()=>{if(child.exitCode===null)child.kill('SIGKILL');});
 let output='',err='';child.stderr.on('data',b=>err+=b);
 child.stdout.setEncoding('utf8');child.stdout.on('data',b=>output+=b);
 const exit=once(child,'close');
 return {child,requests,exit,output:()=>output,err:()=>err,left:()=>left};
}
test('reference client detects overdue combat and releases the seat', {timeout:10000},async t=>{
 const f=await fixture(t,{stalled:true});const [code]=await f.exit;
 assert.equal(code,1,f.err());assert.match(f.output(),/"event":"stall"/);assert.match(f.output(),/"event":"cleanup"/);assert.equal(f.left(),true);assert.ok(!f.requests.includes('support/end'));
});
test('reference client reports active combat and releases seat on SIGTERM',{timeout:10000},async t=>{
 const f=await fixture(t);
 for(let i=0;i<100&&!f.output().includes('"phase":"combat"');i++)await new Promise(r=>setTimeout(r,25));
 assert.match(f.output(),/"phase":"combat"/);
 f.child.kill('SIGTERM');const [code]=await f.exit;
 assert.equal(code,143,f.err());assert.match(f.output(),/"event":"interrupt"/);assert.equal(f.left(),true);assert.ok(!f.requests.includes('support/end'));
});
