import {createScaleMessageHandler} from './scale-worker-protocol.js?v=engine-360-r16';
const handle=createScaleMessageHandler((data,transfer)=>self.postMessage(data,transfer));
self.addEventListener('message',event=>handle(event.data));
