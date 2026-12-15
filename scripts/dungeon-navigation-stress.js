// Matched-seed diagnostic matrix. No special movement or combat rules.
import {createMatch,assign} from '../src/headless.js';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {STEP,stats,distance,radiusOf} from '../src/simulation.js';
import {terrainAt} from '../src/engine/terrain.js?v=engine-360-r16';
import {wakeSafe,groundProtected} from '../src/engine/terrain-mobility.js?v=engine-360-r16';
import {navigationPath} from '../src/engine/navigation.js?v=engine-360-r16';
import {createCourse,stepCourse,courseSummary} from '../src/dungeon-course.js?v=course-1';
import {generateDungeon} from '../src/dungeon-generator.js';
import {createDescent,stepDescent} from '../src/dungeon-descent.js';
const round=n=>Math.round(n*100)/100;
const distanceAlong=(p,path)=>path?.reduce((n,q,i)=>n+distance(i?path[i-1]:p,q),0)??null;
const modes=['solo-bruiser','solo-rogue','solo-ranged','party-walk','party-utilities','combat-walk','combat-utilities','party-drafted','combat-drafted'];
export function runScenario({seed=8127,depth=1,mode='combat-utilities',budget=90,objectivePolicy='unified-v2',terrainTeamwork=true,utilityRouteAppraisal=true,extraDraftCard=null,opportunityRecognition=undefined,opportunityGroups=null,opportunityCalibration=null,opportunityBackgroundMobility=false,coverReentry=undefined,coordinatedRecovery=undefined,recoveryOpportunity=undefined}={}){
 if(!modes.includes(mode))throw Error('Unknown diagnostic mode '+mode);
 const layout=generateDungeon(seed,depth),utilities=!mode.endsWith('walk')&&!mode.startsWith('solo');
 const loadout=mode.endsWith('drafted')?'drafted':utilities?'utility':'bare';
 const run=createCourse(seed,{utilities,loadout,layout}),b=run.battle;b.objectivePolicy=objectivePolicy;b.terrainTeamwork=terrainTeamwork;b.utilityRouteAppraisal=utilityRouteAppraisal;b.coverReentry=coverReentry;b.coordinatedRecovery=coordinatedRecovery;b.recoveryOpportunity=recoveryOpportunity;b.opportunityRecognition=opportunityRecognition;b.opportunityGroups=opportunityGroups;b.opportunityCalibration=opportunityCalibration;if(opportunityBackgroundMobility){b.opportunityOwners=[0];b.opportunityBackgroundMobility=true;}
 if(extraDraftCard){
  const party=b.units.filter(u=>u.owner===0),m=createMatch(['bruiser'],seed);
  m.players[0].squad=party.map(u=>u.chassis);m.draft={pool:[{...extraDraftCard,uid:'candidate'}],order:[0],turn:0,picks:[]};
  assign(m,0,'candidate',1);for(const u of party)u.hp=u.maxHp=stats(u).hp;
 }
 if(!mode.startsWith('combat')){
  for(const u of b.units.filter(u=>u.owner!==0)){u.hp=0;u.reported=true;}
 }
 if(mode.startsWith('solo')){
  const type=mode.slice(5);
  for(const u of b.units.filter(u=>u.owner===0&&u.type!==type)){u.hp=0;u.reported=true;}
 }
 const party=b.units.filter(u=>u.owner===0&&u.hp>0);
 const rows=Object.fromEntries(party.map(u=>[u.id,{type:u.type,build:structuredClone(u.chassis),startHP:u.hp,referenceDistance:distanceAlong(u,navigationPath(u,layout.goals[u.id],b.arena,radiusOf(u)+3,{damageWeight:0})),terrainDamage:0,terrainHealing:0,harmfulEngagementFrames:0,protectedGroundFrames:0,separatedFrames:0,cooperativeWaitFrames:0,lethalEvents:0,frames:0,stationaryFrames:0,waitFrames:0,unexplainedIdleFrames:0,nearAllyIdleFrames:0,missingPathFrames:0,maxStallFrames:0,stallFrames:0,reversals:0,routeChanges:0,focusChanges:0,lastRoute:null,lastFocus:null,lastDirection:null,samples:[]}]));
 const begin=performance.now();
 const maxTeamHp=party.reduce((n,u)=>n+u.maxHp,0);
 const health=()=>party.reduce((n,u)=>n+Math.max(0,Math.min(u.hp,u.maxHp)),0)/Math.max(1,maxTeamHp);
 let healthArea=0,previousHealth=health();const healthAt={};
 const deadlines=[15,30,45,60,90].filter(t=>t<=budget);if(!deadlines.includes(budget))deadlines.push(budget);
 for(let i=0;i<Math.ceil(budget/STEP)&&run.status==='exploring';i++){
  const before=party.map(u=>({x:u.x,y:u.y,hp:u.hp}));
  stepCourse(run);
  const nowHealth=health();healthArea+=(previousHealth+nowHealth)*.5*STEP;previousHealth=nowHealth;
  for(const t of deadlines)if(healthAt[t]===undefined&&b.time+1e-7>=t)healthAt[t]=nowHealth;
  for(const [j,u] of party.entries()){
   const row=rows[u.id],old=before[j],goal=layout.goals[u.id];
   for(const e of b.visualEvents)if(e.targetId===u.id){
    if(e.ability==='terrain-damage')row.terrainDamage+=e.value;
    if(e.ability==='terrain-lethal')row.lethalEvents++;
    if(e.kind==='heal'&&e.ability==='terrain')row.terrainHealing+=e.value;
   }
   if(old.hp<=0||u.hp<=0||distance(u,goal)<=3)continue;
   row.frames++;
   const harmful=terrainAt(b.arena,u,b.time).some(o=>o.damagePerSecond>0)||b.zones.some(z=>!z.slow&&z.owner!==u.owner&&z.until>b.time&&distance(u,z)<z.radius+radiusOf(u));
   if(harmful){if(wakeSafe(b,u))row.protectedGroundFrames++;else if(!groundProtected(b,u)&&u.focus!=null)row.harmfulEngagementFrames++;}
   if(party.some(a=>a!==u&&a.hp>0)&&party.filter(a=>a!==u&&a.hp>0).every(a=>distance(a,u)>150))row.separatedFrames++;
   const cooperativeWait=['wake-wait','rally-wait','hazard-hold'].includes(u.objectivePlan?.kind);
   if(cooperativeWait)row.cooperativeWaitFrames++;
   const moved=distance(old,u),exploring=u.focus==null&&!u.attack;
   const next=u.assistedRoute?.steps?.[0];
   const waiting=cooperativeWait||exploring&&(next?.kind==='wait'||next?.kind==='dash'&&distance(u,next.from)<=4&&(u.mobilityCd?.dash||0)>b.time);
   const path=u.navigation?.path||u.terrainGoal?.path||u.assistedRoute?.steps;
   if(exploring&&moved<.05){
    row.stationaryFrames++;
    if(waiting){row.waitFrames++;row.stallFrames=0;}
    else{
     row.unexplainedIdleFrames++;row.stallFrames++;
     if(!path?.length)row.missingPathFrames++;
     if(party.some(a=>a!==u&&a.hp>0&&distance(a,u)<radiusOf(a)+radiusOf(u)+12))row.nearAllyIdleFrames++;
    }
   }else row.stallFrames=0;
   row.maxStallFrames=Math.max(row.maxStallFrames,row.stallFrames);
   if(moved>.1){
    const direction={x:(u.x-old.x)/moved,y:(u.y-old.y)/moved};
    if(row.lastDirection&&direction.x*row.lastDirection.x+direction.y*row.lastDirection.y<-.5)row.reversals++;
    row.lastDirection=direction;
   }
   const route=u.assistedRoute?.steps?.[0]?.point||u.navigation?.path?.[0]||u.terrainGoal?.path?.[0];
   const key=route?Math.round(route.x/4)+','+Math.round(route.y/4):null;
   if(key!==row.lastRoute)row.routeChanges++;
   if(u.focus!==row.lastFocus)row.focusChanges++;
   row.lastRoute=key;row.lastFocus=u.focus;
   if(i%30===0)row.samples.push({t:round(b.time),x:round(u.x),y:round(u.y),hp:round(u.hp),focus:u.focus,goalDistance:round(distance(u,goal)),route:key,waiting});
  }
 }
 const elapsedMs=performance.now()-begin;
 const completedWithinBudget=run.status==='complete'&&b.time<=budget+STEP/2;
 // A finished run retains its terminal health at later deadlines. A failed
 // or incomplete run cannot earn completion credit just by avoiding combat.
 for(const t of deadlines)if(healthAt[t]===undefined)healthAt[t]=health();
 const healthAtDeadline=healthAt[budget];
 const completionHealth=completedWithinBudget?healthAtDeadline:0;
 const meanHealthOverBudget=(healthArea+Math.max(0,budget-b.time)*health())/Math.max(STEP,budget);
 const fighters=party.map(u=>{
  const row=rows[u.id],combat=b.diagnostics.units[u.id]||{},progress=run.progress[u.id];
  const {lastDirection,lastRoute,lastFocus,stallFrames,...rest}=row;
  return {id:u.id,...rest,endHP:round(u.hp),arrived:u.hp>0&&distance(u,layout.goals[u.id])<=3,checkpoints:progress.checkpoints.length,travelDistance:round(progress.distance),maxStallSeconds:round(row.maxStallFrames*STEP),combatStallSeconds:round((combat.maxPursuitStallFrames||0)*STEP),attackReleases:u.combatStats.attacks,replans:combat.replans||0,collisionLoss:combat.collisionLoss||0,terrainDamage:round(row.terrainDamage),terrainHealing:round(row.terrainHealing),modules:b.moduleTelemetry[u.id]||{}};
 });
 const completed=run.status==='complete',allArrived=fighters.every(f=>f.arrived);
 const flags=[];
 if(fighters.some(f=>f.lethalEvents))flags.push('lethal-terrain-loss');
 if(fighters.some(f=>f.maxStallSeconds>=3&&f.nearAllyIdleFrames>=90))flags.push('possible-congestion');
 if(fighters.some(f=>f.maxStallSeconds>=3&&f.missingPathFrames>=90))flags.push('possible-route-failure');
 if(fighters.some(f=>f.maxStallSeconds>=3))flags.push('prolonged-travel-idle');
 if(fighters.some(f=>f.combatStallSeconds>=3))flags.push('prolonged-combat-stall');
 if(fighters.some(f=>f.endHP<=0))flags.push('casualty');
 if(!completed)flags.push('not-completed');
 if(completed&&!allArrived)flags.push('partial-party-completion');
 return {seed,depth,mode,completed,allArrived,flags,healthAt,healthAtDeadline,completionHealth,meanHealthOverBudget,seconds:round(b.time),cpuMs:round(elapsedMs),summary:courseSummary(run),fighters};
}
export function runStress({seed=8127,seeds=4,depths=[1,2,4,8],cases=modes,budget=90,objectivePolicy='unified-v2',terrainTeamwork=true,utilityRouteAppraisal=true}={}){
 const results=[];
 for(let s=seed;s<seed+seeds;s++)for(const depth of depths)for(const mode of cases)results.push(runScenario({seed:s,depth,mode,budget,objectivePolicy,terrainTeamwork,utilityRouteAppraisal}));
 const aggregate=Object.fromEntries(cases.map(mode=>{
  const rows=results.filter(r=>r.mode===mode);
  return [mode,{runs:rows.length,completed:rows.filter(r=>r.completed).length,allArrived:rows.filter(r=>r.allArrived).length,flagged:rows.filter(r=>r.flags.length).length,avgSeconds:round(rows.reduce((n,r)=>n+r.seconds,0)/rows.length),meanCompletionHealth:round(100*rows.reduce((n,r)=>n+r.completionHealth,0)/rows.length),meanHealthAtDeadline:round(100*rows.reduce((n,r)=>n+r.healthAtDeadline,0)/rows.length),meanHealthOverBudget:round(100*rows.reduce((n,r)=>n+r.meanHealthOverBudget,0)/rows.length),meanHealthByTime:Object.fromEntries(Object.keys(rows[0]?.healthAt||{}).map(t=>[t,round(100*rows.reduce((n,r)=>n+r.healthAt[t],0)/rows.length)])),avgCpuMs:round(rows.reduce((n,r)=>n+r.cpuMs,0)/rows.length),terrainDamage:round(rows.flatMap(r=>r.fighters).reduce((n,f)=>n+f.terrainDamage,0)),lethalEvents:rows.flatMap(r=>r.fighters).reduce((n,f)=>n+f.lethalEvents,0),harmfulEngagementSeconds:round(rows.flatMap(r=>r.fighters).reduce((n,f)=>n+f.harmfulEngagementFrames,0)*STEP),protectedGroundSeconds:round(rows.flatMap(r=>r.fighters).reduce((n,f)=>n+f.protectedGroundFrames,0)*STEP),separatedSeconds:round(rows.flatMap(r=>r.fighters).reduce((n,f)=>n+f.separatedFrames,0)*STEP),cooperativeWaitSeconds:round(rows.flatMap(r=>r.fighters).reduce((n,f)=>n+f.cooperativeWaitFrames,0)*STEP)}];
 }));
 return {config:{seed,seeds,depths,cases,budget,objectivePolicy,terrainTeamwork,utilityRouteAppraisal},aggregate,results};
}
export function runCampaign(seed=8127,maxDepth=8,utilities=true,objectivePolicy='unified-v2'){
 const run=createDescent(seed,{maxDepth,utilities,objectivePolicy});
 for(let i=0;i<Math.ceil(maxDepth*180/STEP)&&run.status==='exploring';i++)stepDescent(run);
 return {seed,utilities,status:run.status,depth:run.depth,kills:run.kills,rewards:run.rewards,completedFloors:run.completedFloors,lastFloor:courseSummary(run),health:run.health};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=Object.fromEntries(process.argv.slice(2).filter(x=>x.includes('=')).map(x=>x.replace(/^--/,'').split('=')));
 const report=runStress({seed:Number(args.seed||8127),seeds:Number(args.seeds||4),depths:(args.depths||'1,2,4,8').split(',').map(Number),cases:args.modes?args.modes.split(','):modes,budget:Number(args.budget||90),objectivePolicy:args.policy||'unified-v2',terrainTeamwork:args.teamwork!=='false',utilityRouteAppraisal:args.utilityRoutes!=='false'});
 if(process.argv.includes('--campaign'))report.campaigns=[runCampaign(report.config.seed,8,false,report.config.objectivePolicy),runCampaign(report.config.seed,8,true,report.config.objectivePolicy)];
 console.log(JSON.stringify(report));
}
