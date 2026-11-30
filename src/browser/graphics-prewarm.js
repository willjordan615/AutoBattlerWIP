// Time-sliced preparation, canceled as soon as live playback begins. Never
// await graphics work in simulation, matchmaking, or draft submission.
export function createGraphicsPrewarmer({schedule=fn=>setTimeout(fn,0),cancel=clearTimeout,clock=()=>performance.now(),budget=5,onProgress=()=>{}}={}){
 let pending=null,queue=[],index=0,generation=0;
 function stop(){generation++;if(pending!==null)cancel(pending);pending=null;queue=[];index=0;onProgress(0,0);}
 function start(tasks){
  stop();queue=Array.from(tasks);if(!queue.length)return;
  const token=generation;onProgress(0,queue.length);
  function step(){
   pending=null;if(token!==generation)return;
   const startTime=clock();let count=0;
   do{try{queue[index++]();}catch{}count++;}while(index<queue.length&&count<4&&clock()-startTime<budget);
   onProgress(index,queue.length);
   if(index<queue.length)pending=schedule(step);else{queue=[];index=0;}
  }
  pending=schedule(step);
 }
 return {start,stop};
}
export function draftWarmPieces(match,colors){
 const pieces=[];
 for(const [owner,p] of (match?.players||[]).entries()){
  if(p.hp<=0)continue;
  const squad=p.squad||[];
  squad.forEach((c,j)=>pieces.push({id:owner*100+j,type:c.type,color:colors[owner]}));
  // Prewarm possible last-pick recruits too, without consuming draft RNG.
  if(squad.length<3)for(const c of match.draft?.pool||[])if(c.kind==='unit')pieces.push({id:owner*100+squad.length,type:c.key,color:colors[owner]});
 }
 return pieces;
}
