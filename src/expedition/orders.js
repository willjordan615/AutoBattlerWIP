import {W,H,open} from './world.js?v=houses1';
import {deploy,scale} from './travel.js?v=brush1';
import {spotted,sightRadius} from './cover.js?v=brush1';
import {physicalLineClear} from '../engine/navigation.js?v=engine-360-r16';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function contacts(b){
 return b.state.units.filter(u=>u.owner===1&&u.hp>0&&spotted(b.arena,b.team,u));
}
export function defended(b,seen=contacts(b)){
 if(b.stance==='Aggressive')return false;
 const strength=b.team.reduce((n,u)=>n+Math.max(0,u.hp)/u.maxHp,0);
 return seen.length>=(b.stance==='Defensive'?1:Math.max(2,Math.ceil(strength+1)));
}
// Use the shared engine's acquisition range. Existing windups and recovery
// still finish, but forced travel never picks a fresh combat target.
export function directive(b,mode){
 b.directive=mode;
 const forced=mode==='Flee'||mode==='Extract';
 for(const u of b.team){
  u.awarenessDistance=forced?0:mode==='Hold'?115:
   b.stance==='Defensive'?140:b.stance==='Aggressive'?sightRadius:330;
  if(forced){u.focus=null;u.terrainGoal=null;}
 }
}
export function nearestOpen(world,p){
 const tile=20*scale;
 const x=Math.floor(p.x/tile),y=Math.floor(p.y/tile);
 let best=null,cost=Infinity;
 for(let j=Math.max(0,y-2);j<=Math.min(H-1,y+2);j++)
  for(let i=Math.max(0,x-2);i<=Math.min(W-1,x+2);i++){
   const id=j*W+i;
   if(!open(world,id))continue;
   const delta=distance(deploy(id),p);
   if(delta<cost){best=id;cost=delta;}
  }
 return best;
}
export function escapePoint(b,world,preferred,seen=contacts(b)){
 if(!seen.length)return nearestOpen(world,preferred);
 const hero=b.team.find(u=>u.hp>0);
 let best=null,score=-Infinity;
 for(let i=0;i<16;i++){
  const angle=i*Math.PI/8;
  const id=nearestOpen(world,{x:hero.x+Math.cos(angle)*1200,y:hero.y+Math.sin(angle)*1200});
  if(id==null)continue;
  const p=deploy(id);
  const separation=Math.min(...seen.map(e=>distance(e,p)));
  const clear=physicalLineClear(hero,p,b.arena,20);
  const value=separation-.18*distance(p,preferred)+(clear?300:0);
  if(value>score){score=value;best=id;}
 }
 return best??nearestOpen(world,preferred);
}
