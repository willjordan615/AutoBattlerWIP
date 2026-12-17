import {PROJECTILE_RADIUS,ATTACK_TIMING,radiusOf} from './config.js?v=engine-360-r16';
import {segmentCircleHit,projectileLine,clearLine,distance} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';

// One small deterministic threat/opportunity assessment per fighter per tick.
// Projectile risk uses projected swept motion; melee risk uses attack readiness.
export function tacticalAssessment(state,u,target,st,enemies){
 const now=state.time,lookahead=.26,radius=radiusOf(u)+PROJECTILE_RADIUS+2;
 const shots=[];
 for(const shot of state.projectiles||[]){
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
 // One synchronous enemy pass, sharing distance and stat results between
 // proximity, readiness and expected damage. Preserve both output orders
 // and the original separate shot/melee accumulation order.
 const melee=[],close=[],focused=enemies.length>=24?new Map():null,ownRadius=radiusOf(u);
 let meleeDamage=0,targetStats,targetDistance;
 for(const e of enemies){
  const es=stats(e),gap=distance(e,u);
  if(e===target){targetStats=es;targetDistance=gap;}
  if(gap<Math.max(75,es.range+30))close.push(e);
  if(e.type!=='ranged'&&gap<es.range+ownRadius+8&&
   e.attack?.phase==='windup'&&e.attack.locked&&clearLine(e,u,state.arena)&&
   Math.abs(Math.atan2(Math.sin(Math.atan2(u.y-e.y,u.x-e.x)-e.attack.direction),
     Math.cos(Math.atan2(u.y-e.y,u.x-e.x)-e.attack.direction)))<
   ATTACK_TIMING[e.type].arc*Math.PI/360+.2){
   melee.push(e);meleeDamage+=Math.max(1,es.damage-st.defense);
  }
  if(focused){
   let rows=focused.get(e.focus);
   if(!rows){rows=[];focused.set(e.focus,rows);}
   rows.push({e,range:es.range});
  }
 }
 const incoming=shots.reduce((sum,x)=>sum+x.damage,0)+meleeDamage;
 const d=targetDistance??distance(u,target),clear=clearLine(u,target,state.arena);
 const engaging=d>st.range+20&&clear,retreating=close.length>0&&
  (u.chassis.weights.safety||0)>(u.chassis.weights.distance||0)+.2;
 // A finishing burst needs attacks available soon enough to exploit its window.
 // Requiring more than one ordinary hit prevents using Focus on trivial cleanup.
 const estimatedHit=Math.max(1,st.damage-(targetStats??stats(target)).defense);
 const attacksDuringBurst=Math.max(1,Math.floor((1.5-Math.max(0,u.cd))/
  Math.max(.2,st.rate/1.35))+1);
 const finish=clear&&d<=st.range&&u.cd<=st.rate*.85&&
  target.hp>estimatedHit&&target.hp<=estimatedHit*attacksDuringBurst;
 const endangeredAllies=state.units.filter(a=>a!==u&&a.owner===u.owner&&a.hp>0&&
  (focused?(focused.get(a.id)||[]).some(({e,range})=>distance(e,a)<=range+35):
  enemies.some(e=>e.focus===a.id&&distance(e,a)<=stats(e).range+35)));
 return {shots,melee,incoming,close,engaging,retreating,finish,endangeredAllies,now};
}
