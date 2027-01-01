import {parentPort,workerData} from 'node:worker_threads';
import {createWorld} from '../../server/extraction-world.js';
import {navigationPath} from '../../src/engine/navigation.js?v=navmesh1';

const {epoch}=workerData;
const {arena}=createWorld(epoch);
parentPort.on('message',({tick,jobs})=>{
 const rows=jobs.map(({id,start,end,radius})=>({id,path:navigationPath(start,end,arena,radius)}));
 parentPort.postMessage({epoch,tick,rows});
});
parentPort.postMessage({epoch,ready:true});
