// Independent QA clients have independent production server fixtures, never relaxed rate limits.
import assert from 'node:assert/strict';
import {createApp} from '../server/index.js';
export function createBrowserQaTraffic(){
 const scenarios=[],combined=new Map();
 async function start(label,options={}){
  const server=createApp(options),windows=new Map(),failures=[];
  server.prependListener('request',(req,res)=>{
   const path=new URL(req.url,'http://localhost').pathname,minute=Math.floor(Date.now()/60000);
   const asset=!path.startsWith('/api/')&&!path.startsWith('/feedback-admin')&&req.method!=='POST';
   const row=windows.get(minute)||{assets:0,requests:0,rateLimited:0,assetErrors:0};
   windows.set(minute,row);row.requests++;
   if(asset){row.assets++;combined.set(minute,(combined.get(minute)||0)+1);}
   res.once('finish',()=>{
    if(res.statusCode===429)row.rateLimited++;
    if(res.statusCode>=400&&(path.startsWith('/src/')||path.startsWith('/assets/')))row.assetErrors++;
    if(res.statusCode>=400&&failures.length<40)failures.push({path,status:res.statusCode});
   });
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const record={label,server,url:'http://127.0.0.1:'+server.address().port,windows,failures,closed:false};
  scenarios.push(record);return record;
 }
 function report(){
  const rows=scenarios.map(s=>({label:s.label,requests:[...s.windows.values()].reduce((n,w)=>n+w.requests,0),peakStaticPerMinute:Math.max(0,...[...s.windows.values()].map(w=>w.assets)),rateLimited:[...s.windows.values()].reduce((n,w)=>n+w.rateLimited,0),assetErrors:[...s.windows.values()].reduce((n,w)=>n+w.assetErrors,0),httpErrors:s.failures}));
  return {scenarios:rows,combinedStaticPeakIfShared:Math.max(0,...combined.values())};
 }
 function verify(){
  const result=report();console.log('BROWSER_QA_TRAFFIC '+JSON.stringify(result));
  for(const s of result.scenarios){
   assert.equal(s.rateLimited,0,'unexpected HTTP 429: '+JSON.stringify(s));
   assert.equal(s.assetErrors,0,'failed production assets: '+JSON.stringify(s));
  }
  return result;
 }
 async function close(record){
  if(!record||record.closed)return;
  record.closed=true;await new Promise(r=>record.server.close(r));
 }
 async function closeAll(){
  console.log('BROWSER_QA_TRAFFIC_FINAL '+JSON.stringify(report()));
  await Promise.all(scenarios.map(close));
 }
 return {start,verify,close,closeAll,report};
}
