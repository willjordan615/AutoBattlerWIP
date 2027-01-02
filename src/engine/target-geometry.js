// Position-only facts, scoped to one target selection or the pre-movement
// intent pass. Callers must discard the context before positions or HP change.
import {localTargetEnemies} from './target-neighborhood.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {distance,attackLine} from './geometry.js?v=engine-360-r16';

export function createTargetGeometry(state,shared=false){
 const teams=new Map(),cache=new Map();
 for(const a of state.units)if(a.hp>0){
  if(!teams.has(a.owner))teams.set(a.owner,[]);
  teams.get(a.owner).push(a);
 }
 const team=owner=>teams.get(owner)||[];
 function nearestOther(target,owner,excludedId,fallback){
  // A single actor selection rarely repeats a query. Avoid allocating a
  // per-target cache unless the whole stationary intent pass shares it.
  if(!shared){
   let nearest=Infinity,found=false;
   for(const a of team(owner))if(a.id!==excludedId){
    found=true;
    // Euclidean distance cannot be less than either axis separation.
    // Only discard finite candidates that cannot improve the current min;
    // retain Math.hypot for every candidate that could win (including NaN).
    const dx=Math.abs(a.x-target.x),dy=Math.abs(a.y-target.y);
    if(Number.isFinite(dx)&&Number.isFinite(dy)&&(dx>nearest||dy>nearest))continue;
    nearest=Math.min(nearest,distance(a,target));
   }
   return found?nearest:fallback;
  }
  let byOwner=cache.get(target);
  if(!byOwner){byOwner=new Map();cache.set(target,byOwner);}
  let entry=byOwner.get(owner);
  if(!entry){
   const members=team(owner),minById=new Map();
   for(const a of members){
    const d=distance(a,target);
    minById.set(a.id,Math.min(minById.get(a.id)??Infinity,d));
   }
   let first=Infinity,second=Infinity,firstId,firstSet=false,secondSet=false,invalid=false;
   for(const [id,d] of minById){
    if(!Number.isFinite(d)){invalid=true;break;}
    if(!firstSet||d<first){
     second=first;secondSet=firstSet;first=d;firstId=id;firstSet=true;
    }else if(!secondSet||d<second){second=d;secondSet=true;}
   }
   entry={first,second,firstId,firstSet,secondSet,invalid,minById:invalid?minById:null};
   byOwner.set(owner,entry);
  }
  if(entry.invalid){
   let nearest=Infinity,found=false;
   for(const [id,d] of entry.minById)if(id!==excludedId){found=true;nearest=Math.min(nearest,d);}
   return found?nearest:fallback;
  }
  return entry.firstSet&&entry.firstId!==excludedId?entry.first:entry.secondSet?entry.second:fallback;
 }
 return {team,nearestOther};
}

// Use the same per-hit damage scale as individual threat. A distant or
// disabled teammate cannot help. Bound support to about one extra strong
// attack so larger squads don't override immediate combat opportunities.
export function arenaSupportDamage(state,e,context){
 const team=context.geometry.team(e.owner);
 if(team.length<2)return 0;
 let damage=0;
 for(const ally of team){
  if(ally===e||ally.hp<=0||ally.stasisUntil>state.time)continue;
  const gap=distance(e,ally);
  if(gap<200)damage+=context.statsFor(ally).damage*(1-gap/200);
 }
 return Math.min(20,damage);
}

// Live engagement watch: zero-contribution enemies need no sight query.
export function engagementWatchPressure(state,u,enemies){
 return localTargetEnemies(state,u,enemies,30,'threat').reduce((sum,e)=>{
  const es=stats(e),reach=es.range+30;
  // Outside this finite positive reach the exact contribution is zero.
  // Keep nonfinite/exceptional rows on the original arithmetic path.
  if(Number.isFinite(reach)&&reach>0&&Number.isFinite(u.x-e.x)&&Number.isFinite(u.y-e.y)&&
   (Math.abs(u.x-e.x)>reach+1||Math.abs(u.y-e.y)>reach+1))return sum;
  const gap=distance(u,e);
  if(Number.isFinite(reach)&&reach>0&&gap>=reach)return sum;
  return sum+(attackLine(e,u,state.arena,es)?Math.max(0,1-gap/reach):0);
 },0);
}
