// A weekly broadcast can slide, but an explicitly dated one-off keeps its deadline.
// Mark the event inside the same transaction that freezes the field and fixtures.
import {CHAMPION_RULESET,simulateChampionSeries} from '../src/champions-match.js';

export function createChampionBatch({db,q,now,hash,getEvent,entrantsQ,decode}){
 db.exec('CREATE TABLE IF NOT EXISTS champion_weekly(event_id TEXT PRIMARY KEY REFERENCES champion_events(id) ON DELETE CASCADE)');
 const weekly=q('SELECT event_id FROM champion_weekly WHERE event_id=?');
 const register=q('INSERT INTO champion_weekly(event_id) VALUES(?)');
 const pending=q("SELECT id FROM champion_events JOIN champion_weekly ON event_id=id WHERE status='building'");
 const next=q('SELECT * FROM champion_series WHERE event_id=? AND result IS NULL ORDER BY idx LIMIT 1');
 const record=q('UPDATE champion_series SET result=? WHERE event_id=? AND idx=? AND result IS NULL');
 const publish=q("UPDATE champion_events SET starts=starts+?,ends=ends+?,status='ready' WHERE id=? AND status='building'");

 function batch(id,{limit=Infinity}={}){
  const event=getEvent.get(id);
  if(!event||event.status!=='building'||event.ruleset!==CHAMPION_RULESET)throw Error('No compatible pending event');
  const field=entrantsQ.all(id).map(decode);
  let simulated=0,s;
  while(simulated<limit&&(s=next.get(id))){
   const result=simulateChampionSeries([field[s.a],field[s.b]],hash(id,s.idx));
   record.run(JSON.stringify(result),id,s.idx);simulated++;
  }
  const complete=!next.get(id);
  if(complete){
   const delay=now()-event.starts;
   if(delay<0||weekly.get(id)){
    // Never skip opening matches or shorten the replay when computation runs long.
    const shift=Math.max(0,delay);
    publish.run(shift,shift,id);
   }
  }
  return {simulated,complete,published:complete&&getEvent.get(id)?.status==='ready'};
 }
 return {batch,markWeekly:id=>register.run(id),pendingWeekly:()=>pending.get()?.id??null};
}
