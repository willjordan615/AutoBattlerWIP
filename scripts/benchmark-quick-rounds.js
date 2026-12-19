// Opt-in burst benchmark: intentionally synchronize every draft lock.
import {monitorEventLoopDelay,performance} from 'node:perf_hooks';
import {createQuickRoundPool,lockedRound} from '../server/quick-round-pool.js';
import {createMatch,draftPool,autoDraft} from '../src/headless.js';
import {makeChassis} from '../src/simulation.js';

const matches=Number(process.argv[2]||16),workers=Number(process.argv[3]||1);
if(![16,32,64].includes(matches))throw Error('Choose 16, 32 or 64 matches');
const snapshots=Array.from({length:matches},(_,i)=>{
 const match=createMatch(undefined,9000+i);draftPool(match);autoDraft(match);
 for(const player of match.players)while(player.squad.length<3)player.squad.push(makeChassis(player.squad[0].type));
 return lockedRound(match);
});
const pool=createQuickRoundPool({workers,maxJobs:matches,timeoutMs:120000});
const delay=monitorEventLoopDelay({resolution:10});delay.enable();
const start=performance.now(),times=[];
try{
 await Promise.all(snapshots.map(snapshot=>new Promise((resolve,reject)=>pool.submit(snapshot,(error,prepared)=>{
  if(error)return reject(error);times.push(performance.now()-start);resolve(prepared.result);
 }))));
 times.sort((a,b)=>a-b);
 const p=q=>Math.round(times[Math.ceil(times.length*q)-1]);
 console.log(JSON.stringify({matches,seats:matches*4,initialFighters:matches*12,workers,wallMs:p(1),preparationP50Ms:p(.5),preparationP95Ms:p(.95),readyWithin3s:times.filter(t=>t<=3000).length,eventLoopP95Ms:Math.round(delay.percentile(95)/1e6*10)/10,eventLoopMaxMs:Math.round(delay.max/1e6*10)/10}));
}finally{delay.disable();pool.close();}
