// Send only real input, at most once per 5 seconds, with a trailing update
// so a recent interaction cannot make the idle clock expire early.
export function activityReporter(send,{now=()=>performance.now(),later=setTimeout,cancel=clearTimeout,interval=5000}={}){
 let run=null,last=-Infinity,timer=null;
 const flush=()=>{timer=null;if(run&&send(run))last=now();};
 return {
  setRun(id){
   if(id===run)return;
   if(timer!=null)cancel(timer);
   timer=null;last=-Infinity;run=id;
  },
  report(){
   if(!run)return;
   const remaining=interval-(now()-last);
   if(remaining<=0){if(timer!=null)cancel(timer);flush();}
   else if(timer==null)timer=later(flush,remaining);
  }
 };
}
export function bindPlayerActivity(reporter,doc=document){
 const report=e=>{if(e.isTrusted)reporter.report();};
 for(const type of ['pointerdown','keydown','wheel','input','click'])doc.addEventListener(type,report,{passive:true,capture:true});
 doc.addEventListener('pointermove',e=>{if(e.buttons||e.pointerType==='touch')report(e);},{passive:true,capture:true});
 doc.addEventListener('visibilitychange',e=>{if(!doc.hidden)report(e);});
}
