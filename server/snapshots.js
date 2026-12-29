import {DatabaseSync,backup} from 'node:sqlite';
import {Worker,workerData,isMainThread} from 'node:worker_threads';
import {mkdirSync,existsSync,readdirSync,renameSync,rmSync,statfsSync,statSync} from 'node:fs';
import {join} from 'node:path';

// Use SQLite's online backup API so committed WAL pages are included.
// Run both the copy and the integrity scan outside the game loop.
export async function snapshot(dir,date=new Date()){
 const folder=join(dir,'snapshots'),source=join(dir,'history.sqlite');
 mkdirSync(folder,{recursive:true,mode:0o700});
 const file=join(folder,date.toISOString().slice(0,10)+'.sqlite'),temp=file+'.tmp';
 if(existsSync(file))return;
 const fs=statfsSync(folder);
 if(fs.bavail*fs.bsize<statSync(source).size*1.25+67108864)throw Error('Insufficient space for snapshot');
 const db=new DatabaseSync(source,{readOnly:true});
 try{
  rmSync(temp,{force:true});
  await backup(db,temp,{rate:128});
  const check=new DatabaseSync(temp);
  try{
   check.exec('PRAGMA journal_mode=DELETE');
   if(check.prepare('PRAGMA quick_check').get().quick_check!=='ok'||!check.prepare("SELECT 1 FROM sqlite_master WHERE name='accounts'").get())throw Error('Snapshot check failed');
  }finally{check.close();}
  renameSync(temp,file);
  for(const name of readdirSync(folder).filter(n=>/^\d{4}-\d\d-\d\d\.sqlite$/.test(n)).sort().slice(0,-3))rmSync(join(folder,name));
  console.info('Verified daily account snapshot',date.toISOString().slice(0,10));
  return file;
 }finally{db.close();rmSync(temp,{force:true});}
}
export function startSnapshots(dir){
 let running=false;
 function run(){
  if(running)return;
  const worker=new Worker(new URL('./snapshots.js',import.meta.url),{workerData:{dir,accountSnapshot:true}});
  running=true;
  worker.once('error',error=>console.error('Account snapshot failed',error.message));
  worker.once('exit',()=>{running=false;});worker.unref();
 }
 run();setInterval(run,3600000).unref();
}
if(!isMainThread&&workerData?.accountSnapshot)await snapshot(workerData.dir);
