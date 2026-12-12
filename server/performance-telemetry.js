// Daily aggregate counts only. No individual reports, guest ids, IPs, UA,
 // request timestamps, hardware details or arbitrary strings are retained.
import {readFileSync} from 'node:fs';
const BUILD=JSON.parse(readFileSync(new URL('../build.json',import.meta.url),'utf8')).version;
const DAY=86400000;
const scenes=['menu','solo','quick','tutorial','codex','armory','dungeon'],presets=['saver','balanced','high','legacy'];
const fields=['schema','build','scene','preset','fps','frames','work','gaps','backingChanges','peakRasterMiB'];
const integer=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const histogram=(a,len,max)=>Array.isArray(a)&&a.length===len&&a.every(n=>integer(n,max));
const sum=a=>a.reduce((n,v)=>n+v,0);
export function validPerformanceReport(v,build=BUILD){
 return !!v&&Object.keys(v).length===fields.length&&fields.every(k=>Object.hasOwn(v,k))&&v.schema===1&&v.build===build&&scenes.includes(v.scene)&&presets.includes(v.preset)&&[20,30,60].includes(v.fps)&&integer(v.frames,3600)&&v.frames>=60&&histogram(v.work,7,v.frames)&&sum(v.work)===v.frames&&histogram(v.gaps,6,v.frames)&&sum(v.gaps)<v.frames&&integer(v.backingChanges,v.frames)&&integer(v.peakRasterMiB,512);
}
export function openPerformanceTelemetry(db,{now=Date.now,build=BUILD,limit=600}={}){
 const bins=[...Array.from({length:7},(_,i)=>'work'+i),...Array.from({length:6},(_,i)=>'gap'+i)];
 const counters=['reports','frames','backing_changes',...bins];
 db.exec('CREATE TABLE IF NOT EXISTS performance_daily(day INTEGER NOT NULL,build TEXT NOT NULL,scene TEXT NOT NULL,preset TEXT NOT NULL,fps INTEGER NOT NULL,'+counters.map(k=>k+' INTEGER NOT NULL').join(',')+',peak_raster_mib INTEGER NOT NULL,PRIMARY KEY(day,build,scene,preset,fps))');
 const add=db.prepare('INSERT INTO performance_daily(day,build,scene,preset,fps,'+counters.join(',')+',peak_raster_mib) VALUES('+Array(6+counters.length).fill('?').join(',')+') ON CONFLICT(day,build,scene,preset,fps) DO UPDATE SET '+counters.map(k=>k+'='+k+'+excluded.'+k).join(',')+',peak_raster_mib=MAX(peak_raster_mib,excluded.peak_raster_mib)');
 const prune=db.prepare('DELETE FROM performance_daily WHERE day<?');
 const read=db.prepare('SELECT * FROM performance_daily WHERE day>=? ORDER BY day DESC,build,scene,preset,fps');
 let start=now(),count=0,lastPrune=-1;
 function cleanup(){const day=Math.floor(now()/DAY);if(day===lastPrune)return;prune.run(day-29);lastPrune=day;}
 function record(v){if(!validPerformanceReport(v,build))return 400;const t=now();if(t-start>=60000){start=t;count=0;}if(count>=limit)return 429;count++;cleanup();add.run(Math.floor(t/DAY),build,v.scene,v.preset,v.fps,1,v.frames,v.backingChanges,...v.work,...v.gaps,v.peakRasterMiB);return 200;}
 function report(days=30){cleanup();return read.all(Math.floor(now()/DAY)-Math.max(1,Math.min(30,days))+1);}
 cleanup();return {record,cleanup,report};
}
