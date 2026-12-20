// Presentation-only projection. Never serialize RNG, tactical caches or full run.
// Static layout is sent once per battle. Keep the original unit IDs and all
// visible combat/animation fields; authority never crosses the worker boundary.
import {courseSummary} from '../dungeon-course.js?v=course-1';
const keys='id owner type x y hp maxHp facing chassis squadSize livingAllies summonedBy raisedWithered appearanceOwner bodyModOverride menuOutfitOverride menuOpacity spellMorphTier attack cast intent effects followthroughCommit disengageUntil evadingUntil phasingUntil stasisUntil ricochetStunUntil stateTime hasteUntil focusUntil bulwarkUntil anchorUntil fortifyUntil fortifyStrength rallyUntil rallyStrength terrainSpeed tauntedBy tauntedUntil shield focus attackPhase attackElapsed'.split(' ');
function pick(o,fields){const out={};for(const k of fields)if(o[k]!==undefined)out[k]=o[k];return out;}
export function renderUnit(u){
 if(!u)return u;
 const p=pick(u,keys);
 if(u.assistedRoute?.steps)p.assistedRoute={steps:u.assistedRoute.steps.map(s=>({point:s.point}))};
 if(u.terrainGoal?.path)p.terrainGoal={path:u.terrainGoal.path};
 if(u.navigation?.path)p.navigation={path:u.navigation.path};
 return p;
}
function renderSource(o){return o.source?{...o,source:renderUnit(o.source)}:{...o};}
export function dungeonSnapshot(run,{staticFields=false,events=run.battle.visualEvents||[]}={}){
 const b=run.battle;
 const battle={tick:b.tick,time:b.time,round:b.round,phase:b.phase,units:b.units.map(renderUnit),
  projectiles:(b.projectiles||[]).map(renderSource),zones:(b.zones||[]).map(renderSource),visualEvents:events,
  workloadPolicy:b.workloadPolicy,diagnostics:{units:{}}};
 if(staticFields)battle.arena={...b.arena};
 const meta=pick(run,['seed','status','course','tickHz','rateMode','benchmark','descent','depth','maxDepth','elapsed','kills','earned','loadout','worldPreset','workload','residentProfile']);
 meta.discovered=[...run.discovered];meta.summary=courseSummary(run);meta.rewards=run.rewards?.slice(-1)||[];
 if(staticFields)meta.layout={lanes:run.layout.lanes,bridges:run.layout.bridges,goals:run.layout.goals,checkpoints:Array(run.layout.checkpoints.length).fill(null)};
 return {battle,meta};
}
