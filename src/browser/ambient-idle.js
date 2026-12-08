// Idle presentation only. No simulation state, polling, or hardware brightness access.
export const AMBIENT_IDLE_MS=60000;
export function ambientEligible({enabled,livingMenu,fullscreen,hidden,phase}){
 return !!enabled&&livingMenu!==false&&!!fullscreen&&!hidden&&phase==='mode';
}
export function createAmbientIdle({onDim=()=>{},now=()=>performance.now(),schedule=(cb,ms)=>globalThis.setTimeout(cb,ms),cancel=id=>globalThis.clearTimeout(id),delay=AMBIENT_IDLE_MS}={}){
 let active=false,dimmed=false,timer=null,deadline=0;
 function dim(value){if(value!==dimmed){dimmed=value;onDim(value);}}
 function stop(){if(timer!==null)cancel(timer);timer=null;}
 function arm(){if(timer!==null||!active)return;timer=schedule(check,Math.max(0,deadline-now()));}
 function check(){timer=null;if(!active)return;if(now()<deadline){arm();return;}dim(true);}
 function activity(){if(!active)return;deadline=now()+delay;dim(false);arm();}
 function update(eligible){eligible=!!eligible;if(active===eligible)return;active=eligible;if(active)activity();else{stop();dim(false);}}
 return {update,activity,get dimmed(){return dimmed;}};
}
