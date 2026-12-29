import {formationPoint} from '../src/expedition/travel.js';
// Accept a precise rally inside its authoritative open tile only when the
// whole living formation fits. Otherwise retain the ordinary safe tile goals.
export function preciseRally(point,center,team,bounds,clear){
 if(!point||Math.abs(point.x-center.x)>=200||Math.abs(point.y-center.y)>=200)return null;
 const living=team.filter(u=>u.hp>0);
 const targets=living.map((u,i)=>({id:u.id,target:formationPoint(point,i,living.length,42)}));
 if(targets.some(({target:t})=>t.x<25||t.y<25||t.x>bounds.right-25||t.y>bounds.bottom-25||!clear(t)))return null;
 return targets;
}
