// Transport adapter shared by the browser worker and deterministic tests.
// One request produces one bounded response; no independent worker clock.
import {createScaleSession} from '../engine/scaling-session.js?v=engine-360-r16';

export function createScaleMessageHandler(send,now=()=>performance.now()){
 let session=null,generation=null;
 return message=>{
  const {kind,requestId}=message||{};
  try{
   if(!Number.isSafeInteger(requestId))throw Error('Invalid request ID');
   let snapshot,completed=0;const start=now();
   if(kind==='start'){
    const next=createScaleSession(message.options);session=next;generation=message.generation;snapshot=session.snapshot();
   }else if(kind==='advance'){
    if(!session||message.generation!==generation)throw Error('Stale session');
    const result=session.advance(message.steps);snapshot=result.snapshot;completed=result.completed;
   }else if(kind==='activate'){
    if(!session||message.generation!==generation||!session.activate)throw Error('Region activation unavailable');
    snapshot=session.activate(message.region);
   }else throw Error('Unknown request');
   send({kind:'frame',requestId,generation,completed,workMs:now()-start,snapshot},[snapshot.actors.buffer,snapshot.shots.buffer]);
  }catch(error){send({kind:'error',requestId,generation:message?.generation,message:String(error?.message||error)},[]);}
 };
}
