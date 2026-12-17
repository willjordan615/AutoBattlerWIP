// Profile the exact same course creation and tick function used by Dungeon Lab.
// Sampling is external to the deterministic engine and never enabled in production.
import {Session} from 'node:inspector/promises';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createCourse,stepCourse} from '../src/dungeon-course.js';
const out=process.argv[2]||'qa-artifacts';mkdirSync(out,{recursive:true});
const profiling=process.env.DUNGEON_PROFILE!=='0';
const presets=process.argv.slice(3);if(!presets.length)presets.push('benchmark325','benchmark500');
for(const worldPreset of presets){
 const run=createCourse(8127,{worldPreset,utilities:true,loadout:'utility',workload:'balanced'});
 for(let i=0;i<60;i++)stepCourse(run);
 const profiler=new Session();profiler.connect();
 try{
  if(profiling){await profiler.post('Profiler.enable');await profiler.post('Profiler.setSamplingInterval',{interval:1000});await profiler.post('Profiler.start');}
  const first=run.battle.tick,start=performance.now(),samples=[];
  while(run.status==='exploring'&&run.battle.tick-first<240){
   const t=performance.now();stepCourse(run);samples.push(performance.now()-t);
  }
  const elapsed=performance.now()-start;
  const profile=profiling?(await profiler.post('Profiler.stop')).profile:null;
  const b=run.battle,hash=createHash('sha256').update(JSON.stringify({tick:b.tick,time:b.time,status:run.status,units:b.units.map(u=>[u.id,u.x,u.y,u.hp,u.facing,u.focus,u.attack,u.intent,u.moveDecision,u.effects,u.mobilityCd,u.reactionCd]),progress:run.progress,events:b.events,visual:b.visualEvents,discovered:[...run.discovered],telemetry:b.moduleTelemetry,diagnostics:b.diagnostics,workloadCounts:b.workloadCounts,cadence:b.decisionCadenceCounts})).digest('hex');
  if(profile)writeFileSync(out+'/engine-'+worldPreset+'.cpuprofile',JSON.stringify(profile));
  samples.sort((a,b)=>a-b);
  console.log('DUNGEON_ENGINE '+JSON.stringify({worldPreset,hash,actors:run.battle.units.length,ticks:run.battle.tick-first,tps:(run.battle.tick-first)*1000/elapsed,p95:samples[Math.ceil(samples.length*.95)-1],living:run.battle.units.filter(u=>u.hp>0).length}));
 }finally{profiler.disconnect();}
}
