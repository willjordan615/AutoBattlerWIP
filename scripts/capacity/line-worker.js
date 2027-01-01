import {parentPort,workerData} from 'node:worker_threads';
import {createWorld} from '../../server/extraction-world.js';
import {attackLine} from '../../src/engine/geometry.js?v=engine-360-r16';

const {arena}=createWorld(workerData.epoch);
parentPort.on('message',({actors,table})=>{
 const n=actors.length;
 let computed=0;
 // Workers claim one attacker at a time. Slot zero is the row cursor.
 for(let i;(i=Atomics.add(table,0,1))<n;){
  const a=actors[i];
  for(let j=0;j<n;j++){
   const b=actors[j],k=1+i*n+j;
   if(a.owner===b.owner||Math.abs(a.x-b.x)>400||Math.abs(a.y-b.y)>400||Atomics.load(table,k))continue;
   const clear=attackLine(a,b,arena,a);
   Atomics.compareExchange(table,k,0,clear?1:-1);
   computed++;
  }
 }
 parentPort.postMessage(computed);
});
parentPort.postMessage('ready');
