// Operator-only, read-only report; run against the mounted Railway history database.
import {DatabaseSync} from 'node:sqlite';
import {summarizeDungeonBenchmark} from '../server/dungeon-benchmark-telemetry.js';
import {resolve} from 'node:path';
const dir=process.env.RAILWAY_VOLUME_MOUNT_PATH||process.env.HISTORY_DATA_DIR;
const path=process.argv[2]||(dir&&resolve(dir,'history.sqlite'));
if(!path)throw Error('Specify the history.sqlite path or mounted volume');
const db=new DatabaseSync(path,{readOnly:true});
try{
 const days=Math.floor(Date.now()/86400000)-29;
 const rows=db.prepare('SELECT * FROM performance_daily WHERE day>=? ORDER BY day DESC,build,scene,preset,fps').all(days);
 const activity=db.prepare('SELECT * FROM activity_daily WHERE day>=? ORDER BY day DESC,build').all(days);
 const draft=db.prepare('SELECT * FROM draft_insight_daily WHERE day>=? ORDER BY day DESC,module').all(days);
 const dungeonBenchmark=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='dungeon_benchmark_daily'").get()?db.prepare('SELECT * FROM dungeon_benchmark_daily WHERE day>=? AND reports>=3 ORDER BY day DESC,actors,layout,requested').all(days).map(summarizeDungeonBenchmark):[];
 console.log(JSON.stringify({activity,draft,dungeonBenchmark,days:30,workBinsMs:[4,8,16,25,50,100,'over 100'],gapBinsMs:[17,34,50,100,250,'over 250'],rows},null,2));
}finally{db.close();}
