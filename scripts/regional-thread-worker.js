// Node adapter for the same diagnostic protocol used by browser workers.
import {parentPort} from 'node:worker_threads';
import {createScaleMessageHandler} from '../src/browser/scale-worker-protocol.js?v=engine-360-r16';
const handle=createScaleMessageHandler((data,transfer)=>parentPort.postMessage(data,transfer));
parentPort.on('message',handle);
