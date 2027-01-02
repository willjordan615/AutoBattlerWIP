import {bakeObstacleIndex} from '../src/engine/baked-obstacle-index.js?v=navmesh1';
import {sealLandscape} from './extraction-terrain.js';
import {parentPort,workerData} from 'node:worker_threads';
import {forecastPosition} from '../src/engine/positioning.js?v=engine-360-r16';

const {arena,signal,data,points,out}=workerData;
const state={arena:sealLandscape(arena)},u={id:1},target={},st={};
// Worker copies do not inherit the coordinator's weak-keyed wall index.
if(arena.routeGrid)bakeObstacleIndex(arena);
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
 for(let i=0;i<m;i++){
  const p={x:points[2*i],y:points[2*i+1]};
  const f=forecastPosition(state,u,victim,p,st,context);
  const k=5*i;
  out[k]=f.nearest;out[k+1]=f.threat;out[k+2]=f.approachingThreat;
  out[k+3]=f.pressure;out[k+4]=Number(f.isolated);
  Atomics.store(signal,2+i,last);
  Atomics.notify(signal,2+i);
 }
 Atomics.store(signal,1,last);
 Atomics.notify(signal,1);
}
