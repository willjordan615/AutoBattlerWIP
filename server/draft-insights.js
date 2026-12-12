import {catalog} from '../src/headless.js';
import {HORIZON_MODELS} from '../src/draft-horizon-model.js';
import {summarizeMatch} from '../src/match-summary.js';
import {rotatingArenaTips} from './arena-tips.js';
const DAY=86400000;
const modules=new Map(catalog.filter(c=>c.kind!=='unit').map(c=>[c.kind+':'+c.key,c.name.replace(/^[^:]+: /,'')]));
export function benchmarkTips(){
 const tips=[];
 for(const [key,label] of [['horizon','multi-round'],['immediate','immediate-round']]){
  const model=HORIZON_MODELS[key];
  const ranked=[...modules].map(([id,name])=>({name,weight:model.weights['card:'+id.split(':')[1]]})).filter(x=>Number.isFinite(x.weight)&&x.weight>0).sort((a,b)=>b.weight-a.weight).slice(0,3);
  for(const x of ranked)tips.push('Earlier draft research: '+x.name+' was among the strongest positive '+label+' signals in a model trained on '+model.trainingBoards+' simulated draft boards.');
 }
 return tips;
}
export function liveDraftTips(rows,{minPicks=100,minGames=30}={}){
 const total=rows.reduce((n,r)=>n+r.picks,0);
 if(total<minPicks)return [];
 const qualified=rows.filter(r=>modules.has(r.module)&&r.games>=minGames&&r.picks>0);
 if(qualified.length<2)return [];
 const popular=[...qualified].sort((a,b)=>b.picks-a.picks||a.module.localeCompare(b.module));
 const success=[...qualified].sort((a,b)=>b.points/b.games-a.points/a.games||b.games-a.games||a.module.localeCompare(b.module));
 const name=r=>modules.get(r.module),share=r=>(100*r.picks/total).toFixed(1),ppg=r=>(r.points/r.games).toFixed(2);
 const tips=[name(popular[0])+' accounted for '+share(popular[0])+'% of recent opted-in Quick Play module picks.',name(success[0])+' led eligible modules at '+ppg(success[0])+' placement points per match (3/2/1/0; '+success[0].games+' player-matches).'];
 const sleeper=success.find((r,i)=>popular.indexOf(r)-i>=2&&r.points/r.games>popular[0].points/popular[0].games+.15);
 if(sleeper)tips.push('Under the radar: '+name(sleeper)+' averaged '+ppg(sleeper)+' placement points per match despite only '+share(sleeper)+'% of module picks.');
 const mismatch=popular.find((r,i)=>success.indexOf(r)-i>=2&&success[0].points/success[0].games>r.points/r.games+.15);
 if(mismatch)tips.push('Popular is not always best: '+name(mismatch)+' accounted for '+share(mismatch)+'% of picks but averaged '+ppg(mismatch)+' placement points per match.');
 return tips;
}
// Anonymous daily counters only. Each eligible player contributes one outcome per
// distinct manually drafted module, even if that module was selected repeatedly.
export function openDraftInsights(db,{now=Date.now}={}){
 db.exec('CREATE TABLE IF NOT EXISTS draft_insight_daily(day INTEGER NOT NULL,module TEXT NOT NULL,picks INTEGER NOT NULL,games INTEGER NOT NULL,points INTEGER NOT NULL,PRIMARY KEY(day,module))');
 const add=db.prepare('INSERT INTO draft_insight_daily VALUES(?,?,?,?,?) ON CONFLICT(day,module) DO UPDATE SET picks=picks+excluded.picks,games=games+excluded.games,points=points+excluded.points');
 const prune=db.prepare('DELETE FROM draft_insight_daily WHERE day<?');
 const read=db.prepare('SELECT module,SUM(picks) AS picks,SUM(games) AS games,SUM(points) AS points FROM draft_insight_daily WHERE day>=? GROUP BY module');
 const research=benchmarkTips();
 function record({match,participants,draftChoices}){
  if(match?.phase!=='finished'||!Array.isArray(draftChoices))return;
  const day=Math.floor(now()/DAY);
  db.exec('BEGIN IMMEDIATE');
  try{
   prune.run(day-29);
   for(const p of participants){
    if(!p.shareDraftStats)continue;
    const place=summarizeMatch(match,p.seat).placement;
    if(place<1||place>4)continue;
    const counts=new Map();
    for(const pick of draftChoices)if(pick.seat===p.seat&&modules.has(pick.module))counts.set(pick.module,(counts.get(pick.module)||0)+1);
    for(const [id,n] of counts)add.run(day,id,n,1,4-place);
   }
   db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e;}
 }
 function tips(){const time=now();return rotatingArenaTips(time,research,liveDraftTips(read.all(Math.floor(time/DAY)-29)));}
 return {record,tips,cleanup:()=>prune.run(Math.floor(now()/DAY)-29)};
}
