import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {openHistory} from './history.js';
import {startSnapshots} from './snapshots.js';
import {createQuickRoundPool} from './quick-round-pool.js';
import {RULES} from './quick-play.js';
import {startChampionScheduler,startChampionTraining} from './champions-scheduler.js';

export function startServer(createApp){
 if(process.env.RAILWAY_ENVIRONMENT_ID&&!process.env.GUEST_SIGNING_KEY)throw Error('Configure GUEST_SIGNING_KEY before starting Railway');
 const dir=process.env.RAILWAY_VOLUME_MOUNT_PATH||process.env.HISTORY_DATA_DIR;
 if(process.env.RAILWAY_ENVIRONMENT_ID&&!dir)throw Error('Persistent history volume required');
 if(dir)mkdirSync(dir,{recursive:true});
 const history=openHistory(dir?resolve(dir,'history.sqlite'):':memory:',{dailyDeviceAdmissions:process.env.DAILY_DEVICE_ADMISSIONS?Number(process.env.DAILY_DEVICE_ADMISSIONS):undefined});
 if(dir)startSnapshots(dir);
 const port=Number(process.env.PORT||3000),workers=Number(process.env.QUICK_ROUND_WORKERS??'1');
 const roundPool=workers===0?null:createQuickRoundPool({workers,maxJobs:RULES.maxMatches});
 const server=createApp({history,roundPool});
 const stopChampions=startChampionScheduler(history.championsDay),stopTraining=startChampionTraining(history.championsDay);
 server.once('close',()=>{stopChampions();stopTraining();});
 server.listen(port,'0.0.0.0',()=>console.log('Quick Play listening on '+server.address().port));
 let stopping=false;
 async function shutdown(){
  if(stopping)return;
  stopping=true;
  let code=0;
  try{await server.checkpointExtraction();}
  catch(error){console.error('Extraction final checkpoint failed',error);code=1;}
  server.close(()=>process.exit(code));server.closeAllConnections();
 }
 process.once('SIGTERM',shutdown);process.once('SIGINT',shutdown);
 return server;
}
