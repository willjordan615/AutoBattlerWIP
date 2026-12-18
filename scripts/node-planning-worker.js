// Node harness adapter for the same module loaded by real browser workers.
import {Worker} from 'node:worker_threads';
const url=new URL('../src/browser/dungeon-planning-worker.js',import.meta.url);
const wrapper=`import {parentPort} from 'node:worker_threads';
globalThis.self=globalThis;
globalThis.postMessage=(m,transfer)=>parentPort.postMessage(m,transfer);
await import(${JSON.stringify(url.href)});
parentPort.on('message',data=>self.onmessage({data}));`;
export function createNodePlanningWorker(){
 const thread=new Worker(new URL('data:text/javascript,'+encodeURIComponent(wrapper)));
 const w={onmessage:null,onerror:null,postMessage:m=>thread.postMessage(m),terminate:()=>thread.terminate()};
 thread.on('message',data=>w.onmessage?.({data}));
 thread.on('error',error=>w.onerror?.(error));
 return w;
}
