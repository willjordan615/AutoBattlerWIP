import {distance,attackLine} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {createOrderedProximity} from './spatial-perception.js?v=engine-360-r16';

export function recordTickDiagnostics(state,attacks){
 if(state.diagnostics){for(const u of state.units){const record=state.diagnostics.units[u.id];if(!record?.before)continue;const before=record.before,actual=distance(before,u);record.actual+=actual;record.intended+=before.step*(record.lastDirection.x||record.lastDirection.y?1:0);if(before.step>0&&actual<before.step*.2&&(record.lastDirection.x||record.lastDirection.y))record.collisionLoss++;if(before.seeking&&before.step>0&&(record.lastDirection.x||record.lastDirection.y)&&actual<before.step*.2)record.pursuitStallFrames=(record.pursuitStallFrames||0)+1;else record.pursuitStallFrames=0;record.maxPursuitStallFrames=Math.max(record.maxPursuitStallFrames||0,record.pursuitStallFrames);if(before.waypointDistance!==null&&u.navigation?.path?.[0])record.routeProgress+=before.waypointDistance-distance(u,u.navigation.path[0]);delete record.before;
 if(state.tick%30===0&&record.samples.length<35)record.samples.push({t:Math.round(state.time),x:Math.round(u.x),y:Math.round(u.y),idle:record.idle,blocked:record.blocked,stuck:record.stuck});}}
 // This telemetry is opt-in and does not change AI decisions or reward kills.
 // Mutual passivity requires ALL active fighters to be holding outside an attack
 // opportunity, with no attack committed and no projectile in flight.
 if(state.diagnostics){
  const d=state.diagnostics,units=state.units.filter(u=>u.hp>0);
  const owners=new Set(units.map(u=>u.owner)),active=owners.size>1||owners.has(NaN)?units:[];
  const holding=active.filter(u=>u.holdingPosition);
  const index=createOrderedProximity(units,{minimum:48,minSpan:720}),access=new Map();
  const hasAccess=u=>{
   if(access.has(u))return access.get(u);
   const st=stats(u);
   const eligible=e=>e.owner!==u.owner&&distance(u,e)<=st.range&&attackLine(u,e,state.arena,st);
   const result=index?index.indices(u,st.range).some(i=>eligible(units[i])):units.some(eligible);
   access.set(u,result);return result;
  };
  const opportunity=active.some(hasAccess);
  const committed=active.some(u=>u.attack)||(state.projectiles||[]).length>0||attacks.length>0;
  const passive=active.length>=2&&holding.length===active.length&&!opportunity&&!committed;
  d.tactical||={frames:0,holdingUnitFrames:0,mutualPassiveFrames:0,
   maxMutualPassiveFrames:0,mutualPassiveStreak:0,productiveCombatFrames:0,
   attackReleases:0,holdWithAttackAccess:0,holdAwaitingApproach:0};
  const t=d.tactical;t.frames++;t.holdingUnitFrames+=holding.length;
  const holdingWithAccess=holding.filter(hasAccess).length;
  t.holdWithAttackAccess+=holdingWithAccess;
  t.holdAwaitingApproach+=holding.length-holdingWithAccess;
  // Attack releases are fighter events, NOT the number of hit records.
  // This includes projectile launches and counts multi-target releases once.
  t.attackReleases=state.units.reduce((sum,u)=>sum+(u.combatStats?.attacks||0),0);
  t.supportUnitFrames=(t.supportUnitFrames||0)+active.filter(u=>u.supportingAlly!=null).length;
  t.screenUnitFrames=(t.screenUnitFrames||0)+active.filter(u=>u.supportMode==='screen').length;
  if(opportunity||committed)t.productiveCombatFrames++;
  if(passive){t.mutualPassiveFrames++;t.mutualPassiveStreak++}
  else t.mutualPassiveStreak=0;
  t.maxMutualPassiveFrames=Math.max(t.maxMutualPassiveFrames,t.mutualPassiveStreak);
 }
}
