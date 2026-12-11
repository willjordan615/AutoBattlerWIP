// Shared authoritative wall-clock sequence, independent of combat simulation.
export const INTRO_BANNER_MS=1500,INTRO_SWEEP_MS=850,INTRO_SUMMON_MS=480,INTRO_EMOTE_MS=1500,INTRO_SETTLE_MS=650;
export const INTRO_ACTOR_MS=INTRO_SWEEP_MS+INTRO_SUMMON_MS+INTRO_EMOTE_MS;
export const MATCH_INTRO_MS=INTRO_BANNER_MS+4*INTRO_ACTOR_MS+INTRO_SETTLE_MS;
const clamp=v=>Math.max(0,Math.min(1,v));
export function introOrder(localSeat=0){return [1,2,3,4].map(n=>(localSeat+n)%4);}
export function introFrame(elapsed,reduced=false,localSeat=0){
 const t=Math.max(0,Math.min(MATCH_INTRO_MS,elapsed)),offset=t-INTRO_BANNER_MS;
 const banner=offset<0?reduced?1:Math.min(clamp(t/300),clamp(-offset/350)):0;
 const settling=offset>=4*INTRO_ACTOR_MS,index=offset<0?-1:Math.min(3,Math.floor(offset/INTRO_ACTOR_MS));
 const age=index<0?0:offset-index*INTRO_ACTOR_MS;
 const order=introOrder(localSeat),actors=Array.from({length:4},(_,seat)=>{
  const a=offset-order.indexOf(seat)*INTRO_ACTOR_MS-INTRO_SWEEP_MS;
  return {visible:reduced||a>=0,summon:!reduced&&a>=0&&a<INTRO_SUMMON_MS?clamp(a/INTRO_SUMMON_MS):null,emote:!reduced&&a>=INTRO_SUMMON_MS&&a<INTRO_SUMMON_MS+INTRO_EMOTE_MS?clamp((a-INTRO_SUMMON_MS)/INTRO_EMOTE_MS):null};
 });
 return {banner,actors,index,order,seat:index<0?-1:order[index],age,settling,settle:settling?clamp((offset-4*INTRO_ACTOR_MS)/INTRO_SETTLE_MS):0,complete:t>=MATCH_INTRO_MS};
}
