// Read-only spatial observer for matched headless arena audits. Never consumes RNG
// or writes to the simulation. Sample all living fighters every 0.1 simulated s.
import {clearLine,stats,radiusOf,PROJECTILE_RADIUS,STEP} from '../src/simulation.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const line=(state,a,b,st)=>clearLine(a,b,state.arena,st.delivery==='projectile'?PROJECTILE_RADIUS+Math.max(0,st.area||0)*3:0);
const rectDistance=(u,o)=>Math.hypot(Math.max(o.x-u.x,0,u.x-o.x-o.w),Math.max(o.y-u.y,0,u.y-o.y-o.h));
const fresh=()=>({samples:0,nearWall:0,nearObstacle:0,nearCorner:0,access:0,chosenAccess:0,alternateOnly:0,exposed:0,multiTeamExposure:0,exposedNoAccess:0,wallNoAccess:0,holdWithAccess:0,holdWithoutAccess:0,stationaryNoAccess:0,stationaryExposedSamples:0,exposedIdleSamples:0,exposedIdleEpisodes:0,maxExposedIdleSeconds:0,approach:0,retreat:0,lostAccessWhileMoving:0,targetSwitches:0,preferredRangeError:0,travel:0,damage:0,damageTaken:0,attacks:0,wallHits:0,recoveries:0,recoveryWithAccess:0,orbitSamples:0,orbitEpisodes:0,orbitWithAlternateSamples:0,indecisionSamples:0,indecisionEpisodes:0,indecisionWithAlternateSamples:0,productiveCircleSamples:0,heat:Array(48).fill(0)});
export function createArenaObserver({interval=3}={}){
 const rows=new Map(),prior=new Map(),recoveries=new Map(),windows=new Map(),activeFlags=new Map(),exposedStalls=new Map(),exposedEvents=[],events=[];
 const key=(s,u)=>s.arena.name+' / '+u.type;
 const row=(s,u)=>{const k=key(s,u);if(!rows.has(k))rows.set(k,fresh());return rows.get(k)};
 function sample(s){
  if(s.tick%interval!==0)return;
  for(const u of s.units){
   if(u.hp<=0)continue;
   const r=row(s,u),st=stats(u),enemies=s.units.filter(e=>e.hp>0&&e.owner!==u.owner),target=enemies.find(e=>e.id===u.focus);
   if(!enemies.length)continue;
   const accessible=e=>dist(u,e)<=st.range&&line(s,u,e,st);
   const access=enemies.some(accessible),chosen=!!target&&accessible(target);
   const threat=enemies.filter(e=>{const es=stats(e);return dist(u,e)<=es.range&&line(s,e,u,es)});
   const edge=Math.min(u.x-20,700-u.x,u.y-20,500-u.y)-radiusOf(u);
   const obstacle=Math.min(Infinity,...s.arena.obstacles.map(o=>rectDistance(u,o)-radiusOf(u)));
   const wall=edge<=20||obstacle<=20;
   const corner=(Math.min(u.x-20,700-u.x)<=radiusOf(u)+25&&Math.min(u.y-20,500-u.y)<=radiusOf(u)+25)||
     s.arena.obstacles.some(o=>[o.x,o.x+o.w].some(x=>[o.y,o.y+o.h].some(y=>Math.hypot(u.x-x,u.y-y)<=radiusOf(u)+25)));
   r.samples++;r.nearWall+=Number(edge<=20);r.nearObstacle+=Number(obstacle<=20);r.nearCorner+=Number(corner);
   r.access+=Number(access);r.chosenAccess+=Number(chosen);r.alternateOnly+=Number(access&&!chosen);
   r.exposed+=Number(threat.length>0);r.multiTeamExposure+=Number(new Set(threat.map(e=>e.owner)).size>1);
   r.exposedNoAccess+=Number(threat.length>0&&!access);r.wallNoAccess+=Number(wall&&!access);
   r.holdWithAccess+=Number(!!u.holdingPosition&&access);r.holdWithoutAccess+=Number(!!u.holdingPosition&&!access);
   if(target)r.preferredRangeError+=Math.abs(dist(u,target)/st.range-.85);
   const col=Math.max(0,Math.min(7,Math.floor((u.x-20)/680*8))),gridRow=Math.max(0,Math.min(5,Math.floor((u.y-20)/480*6)));
   r.heat[gridRow*8+col]++;
   const prev=prior.get(u.id);
   const terrainLock=u.terrainRecovery?.until>s.time&&u.terrainRecovery.targetId===target?.id&&dist(u,u.terrainRecovery)<20;
   const able=!(u.attack||u.ricochetStunUntil>s.time||u.disengageUntil>s.time||u.followthroughCommit?.until>s.time);
   const bad=threat.length>0&&(!chosen||terrainLock)&&able;
   if(prev&&dist(u,prev)<1&&threat.length>0)r.stationaryExposedSamples++;
   let stall=exposedStalls.get(u.id);
   if(!bad){exposedStalls.delete(u.id);stall=null;}
   else if(!stall||dist(u,stall)>5){stall={x:u.x,y:u.y,time:s.time,reported:false};exposedStalls.set(u.id,stall);}
   if(stall){
    const elapsed=s.time-stall.time;r.maxExposedIdleSeconds=Math.max(r.maxExposedIdleSeconds,elapsed);
    if(elapsed>=.65-1e-8){r.exposedIdleSamples++;
     if(!stall.reported){stall.reported=true;r.exposedIdleEpisodes++;if(exposedEvents.length<120)exposedEvents.push({arena:s.arena.name,seed:s.auditSeed??null,round:s.round,t:+s.time.toFixed(2),id:u.id,type:u.type,x:Math.round(u.x),y:Math.round(u.y),targetId:u.focus,chosen,alternate:access&&!chosen,holding:!!u.holdingPosition,threatIds:threat.map(e=>e.id),move:u.moveDecision??null});}
    }
   }
   if(prev){
    const moved=dist(u,prev);r.travel+=moved;
    r.stationaryNoAccess+=Number(moved<1&&!access&&!u.holdingPosition&&!u.attack);
    r.lostAccessWhileMoving+=Number(prev.access&&!access&&moved>=1);
    if(prev.targetId===u.focus&&target){const delta=dist(u,target)-dist(prev,target);r.approach+=Number(delta<-1);r.retreat+=Number(delta>1)}
    if(prev.targetId!=null&&u.focus!=null&&prev.targetId!==u.focus)r.targetSwitches++;
   }
   const count=u.engagementRecoveries||0,old=recoveries.get(u.id)||0;
   if(count>old){r.recoveries+=count-old;r.recoveryWithAccess+=Number(access);if(events.length<200)events.push({t:+s.time.toFixed(2),id:u.id,type:u.type,arena:s.arena.name,x:Math.round(u.x),y:Math.round(u.y),access,chosen,threats:threat.length,edge:Math.round(edge),obstacle:Number.isFinite(obstacle)?Math.round(obstacle):null});}
   recoveries.set(u.id,count);
   // Four simulated seconds of post-tick position/decision history. Circling
   // is relative to the moving target, not merely the world origin.
   const w=windows.get(u.id)||[];
   w.push({t:s.time,x:u.x,y:u.y,targetId:target?.id??null,rx:target?u.x-target.x:0,ry:target?u.y-target.y:0,chosen,alternate:access&&!chosen,
    hold:!!u.holdingPosition,attack:!!u.attack,attacks:u.combatStats?.attacks||0,damage:u.combatStats?.damage||0,
    dx:u.moveDecision?.x||0,dy:u.moveDecision?.y||0});
   while(w.length>1&&w[1].t<=s.time-4+1e-8)w.shift();
   windows.set(u.id,w);
   const first=w[0],last=w.at(-1),elapsed=last.t-first.t;
   let orbit=false,indecision=false,productive=false,alternate=false,path=0,angle=0,absoluteAngle=0,reversals=0,switches=0,chosenFrames=0,alternateFrames=0,holds=0,activeAttacks=0;
   if(elapsed>=3.9){
    for(let i=1;i<w.length;i++){
     const a=w[i-1],b=w[i];path+=dist(a,b);
     if(a.targetId!==b.targetId)switches++;
     else if(b.targetId!=null){
      const turn=Math.atan2(a.rx*b.ry-a.ry*b.rx,a.rx*b.rx+a.ry*b.ry);
      angle+=turn;absoluteAngle+=Math.abs(turn);
     }
     if(a.dx*b.dx+a.dy*b.dy<-.35)reversals++;
     chosenFrames+=Number(b.chosen);alternateFrames+=Number(b.alternate);holds+=Number(b.hold);activeAttacks+=Number(b.attack);
    }
    const n=w.length-1,net=dist(first,last),progress=Math.hypot(first.rx,first.ry)-Math.hypot(last.rx,last.ry);
    const stableTarget=first.targetId!=null&&switches===0;
    const attacked=last.attacks>first.attacks||last.damage>first.damage||activeAttacks>n*.25;
    const circling=stableTarget&&Math.abs(angle)>=Math.PI*.36&&Math.abs(angle)>=absoluteAngle*.65&&path>=Math.max(45,st.speed*elapsed*.40)&&progress<Math.max(12,path*.22);
    orbit=circling&&!attacked&&chosenFrames<n*.30&&holds<n*.5;
    productive=circling&&attacked;
    // A stall may involve minimal displacement, repeated reversals or
    // oscillating decisions. Keep tactical waiting and ongoing attacks separate.
    indecision=!orbit&&!attacked&&holds<n*.5&&chosenFrames<n*.3&&(
      (net<Math.max(8,st.speed*elapsed*.10)&&path<Math.max(20,st.speed*elapsed*.25))||
      (net<path*.35&&path>=20&&reversals>=3)||
      (switches>=3&&net<Math.max(15,st.speed*elapsed*.3))
    );
    alternate=alternateFrames>=n*.25;
   }
   const previous=activeFlags.get(u.id)||{};
   for(const [name,on] of [['orbit',orbit],['indecision',indecision]]){
    if(!on)continue;
    r[name+'Samples']++;
    if(alternate)r[name+'WithAlternateSamples']++;
    if(!previous[name]){
     r[name+'Episodes']++;
     if(events.length<200)events.push({kind:name,arena:s.arena.name,id:u.id,type:u.type,t:+s.time.toFixed(2),targetId:u.focus,alternate,path:+path.toFixed(1),angle:+(angle*180/Math.PI).toFixed(1),reversals,switches,trail:w.filter((_,i)=>i%5===0).map(p=>[+p.t.toFixed(1),Math.round(p.x),Math.round(p.y),p.targetId])});
    }
   }
   r.productiveCircleSamples+=Number(productive);
   activeFlags.set(u.id,{orbit,indecision});
   prior.set(u.id,{x:u.x,y:u.y,access,targetId:u.focus});
  }
 }
 function end(s){
  for(const u of s.units){const r=row(s,u),c=u.combatStats||{};for(const k of ['damage','damageTaken','attacks','wallHits'])r[k]+=c[k]||0;}
  prior.clear();recoveries.clear();windows.clear();activeFlags.clear();exposedStalls.clear();
 }
 return {sample,end,report:()=>({groups:Object.fromEntries(rows),events,exposedEvents})};
}
export function mergeReports(reports){
 const groups={};
 for(const report of reports)for(const [key,values] of Object.entries(report.groups)){
  const r=groups[key]||=fresh();for(const [k,v] of Object.entries(values)){
   if(k==='heat')v.forEach((n,i)=>r.heat[i]+=n);else if(k==='maxExposedIdleSeconds')r[k]=Math.max(r[k],v);else r[k]+=v;
  }
 }
 return {groups};
}
export function summarizeArena(report){
 const by={};for(const [key,r] of Object.entries(report.groups)){
  const n=r.samples||1,p=k=>+(100*r[k]/n).toFixed(1);
  by[key]={samples:r.samples,accessPct:p('access'),chosenPct:p('chosenAccess'),alternateOnlyPct:p('alternateOnly'),wallPct:p('nearWall'),obstaclePct:p('nearObstacle'),cornerPct:p('nearCorner'),exposedNoAccessPct:p('exposedNoAccess'),multiTeamExposurePct:p('multiTeamExposure'),wallNoAccessPct:p('wallNoAccess'),holdWithAccessPct:p('holdWithAccess'),holdWithoutAccessPct:p('holdWithoutAccess'),stationaryNoAccessPct:p('stationaryNoAccess'),stationaryExposedPct:p('stationaryExposedSamples'),exposedIdlePct:p('exposedIdleSamples'),exposedIdleSamples:r.exposedIdleSamples,exposedIdleEpisodes:r.exposedIdleEpisodes,maxExposedIdleSeconds:+r.maxExposedIdleSeconds.toFixed(2),retreatPct:p('retreat'),lostAccessPerMinute:+(r.lostAccessWhileMoving/n*600).toFixed(1),switchesPerMinute:+(r.targetSwitches/n*600).toFixed(1),rangeError:+(r.preferredRangeError/n).toFixed(2),damagePerSecond:+(r.damage/(n*3*STEP)).toFixed(2),damageTakenPerSecond:+(r.damageTaken/(n*3*STEP)).toFixed(2),wallHitsPerAttack:+(r.wallHits/Math.max(1,r.attacks)).toFixed(2),recoveries:r.recoveries,recoveryWithAccess:r.recoveryWithAccess,orbitPct:p('orbitSamples'),orbitEpisodes:r.orbitEpisodes,orbitWithAlternatePct:p('orbitWithAlternateSamples'),indecisionPct:p('indecisionSamples'),indecisionEpisodes:r.indecisionEpisodes,indecisionWithAlternatePct:p('indecisionWithAlternateSamples'),productiveCirclePct:p('productiveCircleSamples')};
 }
 return by;
}
