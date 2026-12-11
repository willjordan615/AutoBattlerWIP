// Shared wall-clock opening contract; no simulation steps or draft actions.
export const INTRO_ESTABLISH_MS=650, INTRO_ACTOR_MS=2100, INTRO_SUMMON_MS=480, INTRO_SETTLE_MS=800;
export const MATCH_INTRO_MS=INTRO_ESTABLISH_MS+4*INTRO_ACTOR_MS+INTRO_SETTLE_MS;
export function introFrame(elapsed,reduced=false){
 const t=Math.max(0,Math.min(MATCH_INTRO_MS,elapsed)),offset=t-INTRO_ESTABLISH_MS;
 const settling=offset>=4*INTRO_ACTOR_MS,index=offset<0?-1:Math.min(3,Math.floor(offset/INTRO_ACTOR_MS));
 const age=index<0?0:offset-index*INTRO_ACTOR_MS;
 const actors=Array.from({length:4},(_,seat)=>{
  const age=offset-seat*INTRO_ACTOR_MS;
  return {visible:reduced||age>=0,summon:reduced||age<0||age>=INTRO_SUMMON_MS?null:age/INTRO_SUMMON_MS,
   emote:!reduced&&age>=INTRO_SUMMON_MS&&age<INTRO_SUMMON_MS+1500?(age-INTRO_SUMMON_MS)/1500:null};
 });
 return {actors,index:reduced?-1:index,age,settling,settle:reduced?1:settling?Math.min(1,(offset-4*INTRO_ACTOR_MS)/INTRO_SETTLE_MS):0,complete:t>=MATCH_INTRO_MS};
}
