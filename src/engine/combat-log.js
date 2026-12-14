// Opt-in observational log; no RNG, state decisions, persistent writes or player names.
export const ROUND_EVENT_LIMIT=1200;
export function startCombatLog(state){state.combatLog={rows:[],buckets:new Map(),dropped:0};}
export function recordCombatEvent(state,kind,sourceId=null,targetId=null,ability=null,value=null,extra=null,aggregate=false){
 const log=state.combatLog;if(!log)return;
 const t=Math.round(state.time*100)/100;
 const key=aggregate?[Math.floor(state.time+1e-7),kind,sourceId,targetId,ability].join(':'):null;
 if(key!==null&&log.buckets.has(key)){const r=log.buckets.get(key);r.value+=value;r.count++;r.until=t;return;}
 if(log.rows.length>=ROUND_EVENT_LIMIT){log.dropped++;return;}
 const row={t,kind,sourceId,targetId,ability,...(Number.isFinite(value)?{value}:{}),...(extra||{}),...(aggregate?{count:1,until:t}:{})};
 log.rows.push(row);if(key!==null)log.buckets.set(key,row);
}
export function collectCombatCues(state){
 if(!state.combatLog)return;
 for(const e of state.visualEvents||[]){
  const source=e.sourceId??e.id??null,target=e.targetId??e.allyId??null;
  if(e.kind==='attackRelease'){
   recordCombatEvent(state,'attack',source,target,null,null,{attackId:e.attackId});
   if(e.outcome==='miss')recordCombatEvent(state,'miss',source,target,null,null,{attackId:e.attackId});
  }else if(e.kind==='attackMiss')recordCombatEvent(state,'miss',source,target,e.ability??null,null,{attackId:e.attackId});
  else if(e.kind==='reaction'||e.kind==='mobility'&&e.ability!=='knockback'&&e.ability!=='exchange')recordCombatEvent(state,'ability',source,target,e.ability);
  else if(e.kind==='moduleCue'&&e.cue==='castUtility')recordCombatEvent(state,e.phase==='windup'?'castStart':e.phase==='release'?'cast':e.phase==='fizzle'?'fizzle':'effect',source,target,e.ability,null,{phase:e.phase});
  else if(e.kind==='moduleCue'&&['shieldBreak','shieldAbsorb'].includes(e.cue))recordCombatEvent(state,'shield',null,target,'aegis',e.value);
  else if(e.kind==='heal')recordCombatEvent(state,'heal',target,target,e.ability,e.value,null,e.ability!=='siphon');
  else if(e.kind==='dotDamage'&&e.ability?.startsWith('terrain'))recordCombatEvent(state,'dot',null,target,e.ability,e.value,null,true);
 }
}
export function completedCombatLog(state){
 if(!state?.combatLog)return null;
 const round=state.round,log=state.combatLog;
 const roundNumber=n=>Math.round(n*100)/100;
 return {round,duration:roundNumber(state.time),dropped:log.dropped,fighters:state.units.map(u=>({id:u.id,seat:u.owner,type:u.type,summonedBy:u.summonedBy??null})),events:log.rows.map(r=>({...r,...(Number.isFinite(r.value)?{value:roundNumber(r.value)}:{})})).sort((a,b)=>a.t-b.t)};
}
