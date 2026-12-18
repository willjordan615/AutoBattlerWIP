import {PROJECTILE_RADIUS,ATTACK_TIMING,radiusOf} from './config.js?v=engine-360-r16';
import {segmentCircleHit,projectileLine,clearLine,distance} from './geometry.js?v=engine-360-r16';
import {timingMode} from './utility-timing.js?v=engine-360-r16';
import {revisedMode} from './utility-revisions.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';

// A snapshot is taken before reactive movement. Request only the fields that
// can be consumed during this action; never lazily read a displaced fighter.
const FULL=Object.freeze({shots:true,melee:true,close:true,engaging:true,retreating:true,finish:true,allies:true});
export function actionTacticalAssessment(state,u,target,st,enemies){
 const now=state.time,passives=u.chassis.passives;
 const reaction=k=>passives.includes(k)&&(u.reactionCd?.[k]||0)<=now;
 const mobility=k=>st[k]&&(u.mobilityCd?.[k]||0)<=now&&timingMode(state,u,k)!=='off';
 const dodge=reaction('dodge')&&timingMode(state,u,'dodge')!=='off';
 const backstep=mobility('backstep'),revisedBackstep=backstep&&revisedMode(timingMode(state,u,'backstep'));
 const stasis=passives.includes('stasis')&&(u.mobilityCd?.stasis||0)<=now;
 const defensive=reaction('bulwark')||reaction('anchor')||reaction('repulsion')||stasis;
 const haste=reaction('haste');
 const need={shots:dodge||revisedBackstep||defensive,melee:dodge||backstep||defensive,
  close:backstep||defensive||haste,engaging:mobility('dash')||haste,retreating:haste,
  finish:reaction('focus'),allies:reaction('aegis')||mobility('intercept')};
 return tacticalAssessment(state,u,target,st,enemies,need);
}

// Projectile risk uses projected swept motion; melee risk uses attack readiness.
// Public diagnostic calls continue to request the complete assessment.
export function tacticalAssessment(state,u,target,st,enemies,need=FULL){
 const now=state.time,lookahead=.26,radius=radiusOf(u)+PROJECTILE_RADIUS+2;
 const shots=[];
 if(need.shots)for(const shot of state.projectiles||[]){
  if(shot.owner===u.owner)continue;
  const horizon=Math.min(lookahead,shot.remaining/Math.max(1,shot.speed));
  if(horizon<=0)continue;
  const end={x:shot.x+shot.vx*shot.speed*horizon,y:shot.y+shot.vy*shot.speed*horizon};
  const impact=segmentCircleHit(shot,end,u,radius+Math.max(0,(shot.radius||3)-PROJECTILE_RADIUS));
  if(impact===null)continue;
  const when=horizon*impact;
  // A blocking wall means the shot will not reach this fighter.
  const hitPoint={x:shot.x+(end.x-shot.x)*impact,y:shot.y+(end.y-shot.y)*impact};
  if(!projectileLine(shot,hitPoint,state.arena,shot.radius||PROJECTILE_RADIUS))continue;
  shots.push({shot,when,damage:shot.utility==='hook'?12:Math.max(1,shot.damage-st.defense)});
 }
 shots.sort((a,b)=>a.when-b.when||a.shot.id-b.shot.id);
 // The fused scan pays for its focus index only in genuinely large
 // opponent sets. Keep ordinary and medium encounters on the verified
 // original assessment; both paths share the projectile sweep.
 if(enemies.length>=48&&(need.melee||need.close||need.allies))return denseAssessment(state,u,target,st,enemies,shots,now,need);
 const melee=need.melee?enemies.filter(e=>e.type!=='ranged'&&e.attack?.phase==='windup'&&e.attack.locked&&
  distance(e,u)<stats(e).range+radiusOf(u)+8&&clearLine(e,u,state.arena)&&
  Math.abs(Math.atan2(Math.sin(Math.atan2(u.y-e.y,u.x-e.x)-e.attack.direction),
    Math.cos(Math.atan2(u.y-e.y,u.x-e.x)-e.attack.direction)))<
  ATTACK_TIMING[e.type].arc*Math.PI/360+.2):[];
 const incoming=shots.reduce((sum,x)=>sum+x.damage,0)+melee.reduce((sum,e)=>sum+Math.max(1,stats(e).damage-st.defense),0);
 const close=need.close?enemies.filter(e=>distance(e,u)<Math.max(75,stats(e).range+30)):[];
 const d=need.engaging||need.finish?distance(u,target):Infinity,clear=(need.engaging||need.finish)&&clearLine(u,target,state.arena);
 const engaging=!!need.engaging&&d>st.range+20&&clear,retreating=!!need.retreating&&close.length>0&&
  (u.chassis.weights.safety||0)>(u.chassis.weights.distance||0)+.2;
 // A finishing burst needs attacks available soon enough to exploit its window.
 // Requiring more than one ordinary hit prevents using Focus on trivial cleanup.
 const estimatedHit=need.finish?Math.max(1,st.damage-stats(target).defense):0;
 const attacksDuringBurst=Math.max(1,Math.floor((1.5-Math.max(0,u.cd))/
  Math.max(.2,st.rate/1.35))+1);
 const finish=!!need.finish&&clear&&d<=st.range&&u.cd<=st.rate*.85&&
  target.hp>estimatedHit&&target.hp<=estimatedHit*attacksDuringBurst;
 const endangeredAllies=need.allies?state.units.filter(a=>a!==u&&a.owner===u.owner&&a.hp>0&&
  enemies.some(e=>e.focus===a.id&&distance(e,a)<=stats(e).range+35)):[];
 return {shots,melee,incoming,close,engaging,retreating,finish,endangeredAllies,now};
}

function denseAssessment(state,u,target,st,enemies,shots,now,need){
 // One synchronous enemy pass, sharing distance and stat results between
 // proximity, readiness and expected damage. Preserve both output orders
 // and the original separate shot/melee accumulation order.
 const melee=[],close=[],focused=new Map(),ownRadius=radiusOf(u);
 const allies=need.allies?state.units.filter(a=>a!==u&&a.owner===u.owner&&a.hp>0):[];
 const allyIds=new Set(allies.map(a=>a.id));
 let meleeDamage=0,targetStats,targetDistance;
 for(const e of enemies){
  const meleeReady=need.melee&&e.type!=='ranged'&&e.attack?.phase==='windup'&&e.attack.locked;
  const focusedAlly=allyIds.has(e.focus);
  if(!need.close&&!meleeReady&&!focusedAlly)continue;
  const es=stats(e),closeLimit=need.close?Math.max(75,es.range+30):0,meleeLimit=meleeReady?es.range+ownRadius+8:0;
  // Both proximity tests are strict. A disjoint axis excludes both
  // without a hypotenuse; the actual target always receives exact distance.
  const reach=Math.max(closeLimit,meleeLimit),dx=Math.abs(e.x-u.x),dy=Math.abs(e.y-u.y);
  const gap=e!==target&&(dx>=reach||dy>=reach)?Infinity:distance(e,u);
  if(e===target){targetStats=es;targetDistance=gap;}
  if(need.close&&gap<closeLimit)close.push(e);
  if(meleeReady&&gap<meleeLimit&&clearLine(e,u,state.arena)&&
   Math.abs(Math.atan2(Math.sin(Math.atan2(u.y-e.y,u.x-e.x)-e.attack.direction),
     Math.cos(Math.atan2(u.y-e.y,u.x-e.x)-e.attack.direction)))<
   ATTACK_TIMING[e.type].arc*Math.PI/360+.2){
   melee.push(e);meleeDamage+=Math.max(1,es.damage-st.defense);
  }
  if(focusedAlly){
   let rows=focused.get(e.focus);
   if(!rows){rows=[];focused.set(e.focus,rows);}
   rows.push({e,range:es.range});
  }
 }
 const incoming=shots.reduce((sum,x)=>sum+x.damage,0)+meleeDamage;
 const d=need.engaging||need.finish?(targetDistance??distance(u,target)):Infinity,clear=(need.engaging||need.finish)&&clearLine(u,target,state.arena);
 const engaging=!!need.engaging&&d>st.range+20&&clear,retreating=!!need.retreating&&close.length>0&&
  (u.chassis.weights.safety||0)>(u.chassis.weights.distance||0)+.2;
 // A finishing burst needs attacks available soon enough to exploit its window.
 // Requiring more than one ordinary hit prevents using Focus on trivial cleanup.
 const estimatedHit=need.finish?Math.max(1,st.damage-(targetStats??stats(target)).defense):0;
 const attacksDuringBurst=Math.max(1,Math.floor((1.5-Math.max(0,u.cd))/
  Math.max(.2,st.rate/1.35))+1);
 const finish=!!need.finish&&clear&&d<=st.range&&u.cd<=st.rate*.85&&
  target.hp>estimatedHit&&target.hp<=estimatedHit*attacksDuringBurst;
 const endangeredAllies=allies.filter(a=>
  (focused.get(a.id)||[]).some(({e,range})=>distance(e,a)<=range+35));
 return {shots,melee,incoming,close,engaging,retreating,finish,endangeredAllies,now};
}
