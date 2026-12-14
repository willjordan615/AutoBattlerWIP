// RAM only. Completed rounds expire independently one hour after completion.
export const LOG_TTL=3600000;
export function createCombatLogArchive({now=Date.now,maxRounds=256,maxBytes=24*1024*1024}={}){
 const rows=new Map();let bytes=0;
 function remove(key){const r=rows.get(key);if(r){bytes-=r.bytes;rows.delete(key);}}
 function prune(){const t=now();for(const [key,r] of rows){if(r.expiresAt<=t)remove(key);}while(rows.size>maxRounds||bytes>maxBytes)remove(rows.keys().next().value);}
 function add(matchId,participants,log){if(!log||!participants.length)return;const key=matchId+':'+log.round;remove(key);
  const expiresAt=now()+LOG_TTL,data={matchId,expiresAt,...log},size=Buffer.byteLength(JSON.stringify(data));
  if(size>maxBytes)return;rows.set(key,{data,expiresAt,bytes:size,participants:new Set(participants)});bytes+=size;prune();}
 function list(id){prune();return {rounds:[...rows.values()].reverse().filter(r=>r.participants.has(id)).map(({data:d})=>({matchId:d.matchId,round:d.round,expiresAt:d.expiresAt,eventCount:d.events.length,dropped:d.dropped}))};}
 function read(id,matchId,round){prune();const r=rows.get(matchId+':'+round);return r?.participants.has(id)?r.data:null;}
 return {add,list,read,prune};
}
