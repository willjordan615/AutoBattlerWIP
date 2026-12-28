// Run as a separate process sharing the durable SQLite volume, never in the HTTP event loop.
// node scripts/champions-day.js YYYY-MM-DD ISO_START_UTC ADVANCING_COUNT
import {resolve} from 'node:path';
import {openHistory} from '../server/history.js';
const [id,start,advance,mode]=process.argv.slice(2);
const dir=process.env.RAILWAY_VOLUME_MOUNT_PATH||process.env.HISTORY_DATA_DIR;
if(!dir)throw Error('Persistent history volume required');
const history=openHistory(resolve(dir,'history.sqlite'));
try{
 history.championsDay.setExternalAgentsEnabled(process.env.AGENT_PLAY_ENABLED==='1'&&!history.agents.suspended());
 if(id==='train'){
  const count=Number(start||1);if(!Number.isInteger(count)||count<1||count>500)throw Error('Build count must be 1–500');
  for(let i=0;i<count;i++){const result=history.championsDay.bots.trainOne();console.log(JSON.stringify(result));if(!result.trained||result.ready>=110)break;}
 }else if(id==='abort'){console.log({aborted:history.championsDay.abort(start)});}
 else{
  const day=history.championsDay;
  day.settleDue();
  let eventId=id;
  if(id==='resume-weekly'){
   if(!start||day.pendingWeekly()!==start)throw Error('No matching weekly snapshot');
   eventId=start;
  }else{
   if(!start?.endsWith('Z'))throw Error('Specify UTC start ending in Z');
   const event=day.prepare(id,Date.parse(start),Number(advance),{fieldSize:100,weekly:mode==='weekly'});
   if(event)console.log(JSON.stringify({event:id,captured:true,start}));
   else{
    eventId=null;
    console.log(JSON.stringify({event:id,skipped:'No nominations at cutoff'}));
   }
  }
  if(eventId){
   const t=performance.now(),result=day.batch(eventId);
   console.log(JSON.stringify({event:eventId,...result,elapsedMs:Math.round(performance.now()-t)}));
   if(!result.published)process.exitCode=1;
  }
 }
}finally{history.close();}
