// Optional fantasy game ground-targeted Hazardous cast. This proposal
// never deals damage itself; the ordinary projectile must reach its tile.
import {distance,attackLine,projectileLine} from './geometry.js?v=engine-360-r16';
import {PROJECTILE_RADIUS,radiusOf} from './config.js?v=engine-360-r16';
import {groundDanger,wakeSafe} from './terrain-mobility.js?v=engine-360-r16';
import {hazardousRadius} from './effects.js?v=engine-360-r16';
export function groundCastProposal(state,u,st,enemies){
 if(state.hazardousGroundCast===false||(state.aiExperiment??'production')!=='production'||st.delivery!=='projectile'||!u.chassis.mods.hazardous||u.cd>0||u.attack)return null;
 if(groundDanger(state,u,u,1)>=1||u.effectActivations?.hazardous?.until>state.time)return null;
 if(enemies.some(e=>distance(u,e)<=st.range&&attackLine(u,e,state.arena,st)))return null;
 const radius=hazardousRadius(u),pad=PROJECTILE_RADIUS+Math.max(0,st.area)*3;
 let best=null;
 for(const e of enemies){
  if(e.hp<=0||wakeSafe(state,e,e)||groundDanger(state,e,e,1)>=1)continue;
  // These are discrete arena ability-placement candidates, not a second
  // pathfinder or alternate projectile system.
  const candidates=[{x:e.x,y:e.y}];
  for(const offset of [radius*.6,radius])for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]])candidates.push({x:e.x+dx*offset,y:e.y+dy*offset});
  for(const p of candidates){
   const d=distance(u,p),gap=distance(p,e);
   if(d<1||d>st.range||gap>radius+radiusOf(e)||p.x<20+pad||p.x>700-pad||p.y<20+pad||p.y>500-pad)continue;
   if(!attackLine(u,p,state.arena,st)||!projectileLine(u,p,state.arena,pad))continue;
   if((state.zones||[]).some(z=>!z.slow&&z.owner===u.owner&&z.until>state.time+.5&&distance(p,z)<radius*.75))continue;
   const score=1.75+.5*(1-gap/(radius+radiusOf(e)))+.15*Math.min(4,u.chassis.mods.hazardous);
   if(!best||score>best.score)best={kind:'ground-cast',targetId:e.id,castPoint:p,score};
  }
 }
 return best;
}
