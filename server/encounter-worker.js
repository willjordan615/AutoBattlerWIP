import {workerData,parentPort} from 'node:worker_threads';
import {decide} from './encounter-actions.js';
import {sealLandscape} from './extraction-terrain.js';
import {bakeObstacleIndex} from '../src/engine/baked-obstacle-index.js?v=navmesh1';
import {bakeGridNavigation} from '../src/engine/baked-grid-navigation.js?v=engine-360-r16';

const {arena,port,signal}=workerData;
sealLandscape(arena);
if(arena.routeGrid)bakeGridNavigation(arena.routeGrid);
bakeObstacleIndex(arena);
parentPort.on('message',({job,id})=>{
 try{port.postMessage({id,result:decide(job,arena,signal)});}
 catch{port.postMessage({id,error:true});}
 Atomics.store(signal,0,id);Atomics.notify(signal,0);
});
parentPort.postMessage('ready');
