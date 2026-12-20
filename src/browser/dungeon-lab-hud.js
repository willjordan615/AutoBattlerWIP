// Dungeon Lab status, scale and combat readouts; no simulation ownership.
import {expeditionRooms} from '../dungeon-lab.js';
import {courseSummary} from '../dungeon-course.js?v=course-1';
import {nextRewardKills} from '../dungeon-progression.js';
import {arenaWidth,arenaHeight} from '../engine/world-bounds.js?v=engine-360-r16';
import {plannerMetricsText} from './dungeon-lab-controls.js';
export function renderDungeonHud({$,run,canvas,preview,worker,workerStepP95,workerSnapshotP95,workerPlanner,profile,ticks,draws,captures,p95,drawCount,rate}){
 const b=run.battle,hz=run.tickHz??30;canvas.dataset.targetTps=String(hz);
 const phase=({exploring:run.benchmark?.startsWith('ffa-')?'Battle in progress':'Exploring / engaging',fighting:'Encounter in progress',traveling:'Traveling',reward:'Choose a reward',complete:'Complete',failed:'Encounter failed or timed out'})[run.status];
 $('status').textContent=phase+' · '+(run.status==='traveling'?run.travelSeconds:b.time).toFixed(1)+'s';
 const backend=worker?(workerPlanner?.backend||'reference'):'main';
 const engine=({'compiled-reference':'Compiled CPU · exact AI','batch-compiled-cpu':'Adaptive + compiled CPU','batch-adaptive-cpu':'Adaptive CPU',reference:'JavaScript CPU',main:'JavaScript · main thread',pending:'Starting engine…'})[backend]||backend;
 $('engineIndicator').textContent=engine+(workerPlanner?.reason&&workerPlanner.requested==='compiled-reference'&&backend!=='compiled-reference'?' · fallback':'');
 const allies=b.units.filter(u=>u.owner===0).slice(0,run.benchmark?3:undefined);
 const now=performance.now();
 if(rate.targetHz!==hz){rate.targetHz=hz;rate.sample=null;rate.text='';$('rateTps').textContent='—/'+hz;}
 if(!rate.sample||b.tick<rate.sample.tick)rate.sample={now,tick:b.tick,draws:drawCount};
 else if(now-rate.sample.now>=1000){
  const seconds=(now-rate.sample.now)/1000,tps=((b.tick-rate.sample.tick)/seconds).toFixed(1),fps=((drawCount-rate.sample.draws)/seconds).toFixed(1);
  $('rateTps').textContent=tps+'/'+hz;$('rateFps').textContent=fps;rate.text=tps+' TPS · '+fps+' FPS · ';rate.sample={now,tick:b.tick,draws:drawCount};
 }
 const live=b.units.reduce((n,u)=>n+Number(u.hp>0),0);canvas.dataset.actorCount=String(b.units.length);canvas.dataset.livingCount=String(live);$('livePopulation').textContent=live.toLocaleString('en-US')+'/'+b.units.length.toLocaleString('en-US');
 // Avoid building party cards and diagnostic strings in the render loop while hidden.
 if(!$('labDetails').open)return allies;
 const room=run.course?{name:run.descent?'Depth '+run.depth+' / '+run.maxDepth+' · Seed '+run.seed:'Expedition Circuit',description:run.descent?run.layout.lanes+' connected halls · Find the exit to descend. HP, builds and cooldowns carry forward.':'Explore connected halls, encounter resident enemies, reach the exit. No room resets.'}:expeditionRooms(run)[run.room];
 $('description').textContent=run.residentProfile==='full'?'Expedition · three adventurers and ordinary equipped resident fighters':run.benchmark?'Active baseline: '+run.benchmark+' · standard tactical AI'+(run.benchmark.startsWith('ffa-')?' · independent fighters; shared display colors':' · 300 fixed ticks'):room.name+' — '+room.description;
 $('party').replaceChildren(...allies.map(u=>{const card=document.createElement('span'),meter=document.createElement('meter');card.textContent=u.type+' '+Math.ceil(u.hp)+'/'+Math.ceil(u.maxHp);meter.max=u.maxHp;meter.value=u.hp;card.append(meter);const inventory=document.createElement('small');inventory.textContent=u.chassis.modules.map(m=>m.name.replace(/^(Utility|Attack|Tactics|Morphology): /,'')).join(' · ')||'No modules';card.append(inventory);return card}));
 const records=Object.values(b.diagnostics?.units||{});
 const step=(worker?workerStepP95:p95(ticks)).toFixed(1),drawTime=p95(draws).toFixed(1),prep=p95(captures).toFixed(1);
 $('scaleMetrics').textContent=(rate.text||'Measuring FPS / TPS… · ')+arenaWidth(b.arena)+' × '+arenaHeight(b.arena)+' world · '+live+'/'+b.units.length+' living · '+(canvas.dataset.overviewDetail||'auto')+' · Step p95 '+step+' ms · Draw p95 '+drawTime+' ms · Prep p95 '+prep+' ms'+(worker?' · Snapshot p95 '+workerSnapshotP95.toFixed(1)+' ms':'')+' · '+(run.rateMode==='auto'?'Auto':'Fixed')+' target '+hz+' TPS / '+profile.fps+' FPS';
 $('scaleMetrics').textContent+=plannerMetricsText(workerPlanner);
 $('telemetry').textContent='Attacks: '+b.units.reduce((n,u)=>n+(u.combatStats?.attacks||0),0)+' · Replans: '+records.reduce((n,u)=>n+u.replans,0)+' · Stuck events: '+records.reduce((n,u)=>n+u.stuck,0);
 if(run.course){const s=worker?run.summary:courseSummary(run);$('telemetry').textContent='Discovered '+s.discovered+'/'+s.totalEnemies+' · Cleared '+s.defeated+'/'+s.totalEnemies+' · Checkpoints '+s.checkpoints+'/'+run.layout.checkpoints.length+' · Dash crossings '+s.dashCrossings+' · Wake '+s.wakePatches+(run.descent?' · Total '+(run.elapsed+s.seconds).toFixed(1)+'s':'');}
 if(run.residentProfile==='full'){const engaged=b.units.reduce((n,u)=>n+Number(u.hp>0&&u.focus!=null),0);$('scaleMetrics').textContent+=' · '+engaged+' engaged';}
 if(run.benchmark){const m=(worker?run.summary:courseSummary(run)).benchmarkMetrics;const activity=run.benchmark==='roaming'?m.traveling+' navigating':m.engaged+' engaged';$('scaleMetrics').textContent+=' · '+activity+' · '+m.moving+' moving · '+m.attacking+' attacking';$('telemetry').textContent='Total attacks: '+m.attacks;}
 if(run.descent){const last=run.rewards.at(-1);$('telemetry').textContent+=' · '+run.loadout+' loadout · Kills '+run.kills+' · Modules '+run.earned+' · Next at '+nextRewardKills(run.earned)+(last?' · Latest '+last.type+': '+last.name:'');}
 return allies;
}
