import {parentPort,workerData} from 'node:worker_threads';
import {createWorld} from '../../server/extraction-world.js';
import {forecastPosition} from '../../src/engine/positioning.js?v=engine-360-r16';

const {policy,epoch,slot,count,signal,data,points,out}=workerData;
const state={arena:createWorld(epoch).arena},u={id:1},target={},st={};
const rows=Array.from({length:256},()=>({e:{},es:{},future:{}}));
const context={enemyForecast:[]};
let last=0;
parentPort.postMessage('ready');
for(;;){
 while(Atomics.load(signal,0)===last)Atomics.wait(signal,0,last);
 last=Atomics.load(signal,0);
 if(last<0)break;
 const n=data[0],m=data[1];
 st.range=data[2];
 context.enemyForecast.length=n;
 let victim=target;
 for(let i=0,k=3;i<n;i++){
  const row=rows[i],{e,es,future}=row;
  e.x=data[k++];e.y=data[k++];e.hp=data[k++];e.focus=data[k++];
  es.range=data[k++];es.radius=data[k++];es.damage=data[k++];
  future.x=data[k++];future.y=data[k++];row.envelope=data[k++];
  row.stationary=!!data[k++];row.aimed=data[k++];row.forecastVisible=undefined;
  if(data[k++])victim=e;
  context.enemyForecast[i]=row;
 }
 const first=policy==='first'?1:policy==='quarter'?Math.ceil(m/4):0;
 for(let j=first+slot;j<m;j+=count){
  const i=policy==='dynamic'?m-1-j:j;
  if(policy==='dynamic'&&Atomics.compareExchange(signal,3+i,0,-2)!==0)continue;
  const p={x:points[2*i],y:points[2*i+1]};
  const f=forecastPosition(state,u,victim,p,st,context);
  const k=5*i;
  out[k]=f.nearest;out[k+1]=f.threat;out[k+2]=f.approachingThreat;
  out[k+3]=f.pressure;out[k+4]=Number(f.isolated);
  Atomics.store(signal,3+i,last);
  Atomics.notify(signal,3+i);
 }
 Atomics.store(signal,1+slot,last);
 Atomics.notify(signal,1+slot);
}
