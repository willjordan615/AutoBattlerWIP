// Only daily totals; anonymous bounded deltas, not raw player/session reports.
import {readFileSync} from 'node:fs';
const BUILD=JSON.parse(readFileSync(new URL('../build.json',import.meta.url),'utf8')).version,DAY=86400000;
const fields=['soloSeconds','quickSeconds','starts','finishes','exits'];
const keys=['schema','build',...fields];
export function validActivityReport(v,build=BUILD){return !!v&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k))&&v.schema===1&&v.build===build&&fields.every(k=>Number.isSafeInteger(v[k])&&v[k]>=0&&v[k]<=(k.endsWith('Seconds')?86400:1000))&&fields.some(k=>v[k]>0);}
export function openActivityTelemetry(db,{now=Date.now,build=BUILD,limit=600}={}){
 db.exec('CREATE TABLE IF NOT EXISTS activity_daily(day INTEGER NOT NULL,build TEXT NOT NULL,reports INTEGER NOT NULL,soloSeconds INTEGER NOT NULL,quickSeconds INTEGER NOT NULL,starts INTEGER NOT NULL,finishes INTEGER NOT NULL,exits INTEGER NOT NULL,PRIMARY KEY(day,build))');
 const add=db.prepare('INSERT INTO activity_daily VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(day,build) DO UPDATE SET reports=reports+1,'+fields.map(k=>k+'='+k+'+excluded.'+k).join(','));
 const prune=db.prepare('DELETE FROM activity_daily WHERE day<?'),read=db.prepare('SELECT * FROM activity_daily WHERE day>=? ORDER BY day DESC,build');
 let lastDay=-1,start=now(),count=0;
 function cleanup(){const day=Math.floor(now()/DAY);if(day!==lastDay){prune.run(day-29);lastDay=day;}}
 function record(v){if(!validActivityReport(v,build))return 400;const t=now();if(t-start>=60000){start=t;count=0;}if(count>=limit)return 429;count++;cleanup();add.run(Math.floor(t/DAY),build,1,...fields.map(k=>v[k]));return 200;}
 function report(days=30){cleanup();return read.all(Math.floor(now()/DAY)-Math.max(1,Math.min(30,days))+1);}
 cleanup();return {record,cleanup,report};
}
