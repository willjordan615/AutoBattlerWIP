// Compact presentation data, never used as simulation input.
import {radiusOf} from './config.js?v=engine-360-r16';
import {arenaWidth,arenaHeight} from './world-bounds.js?v=engine-360-r16';

export const ACTOR_STRIDE=10,SHOT_STRIDE=3;
const types=['bruiser','rogue','ranged'];
export function packScaleRows(state,actors,actorOffset,shots,shotOffset,{x=0,y=0,id=0,owner=0}={}){
 let alive=0,localDense=0;
 for(let i=0;i<state.units.length;i++){
  const u=state.units[i],j=actorOffset+i*ACTOR_STRIDE;
  actors[j]=u.id+id;actors[j+1]=u.owner<0?u.owner:u.owner+owner;actors[j+2]=types.indexOf(u.type);
  actors[j+3]=u.x+x;actors[j+4]=u.y+y;actors[j+5]=u.hp;actors[j+6]=u.maxHp;
  actors[j+7]=radiusOf(u);actors[j+8]=u.attack?1:0;actors[j+9]=u.chassis.aiPolicy==='shambler'?1:0;
  if(u.hp>0){alive++;if(state.localWorkloadRows?.get(u)?.mode==='denseFast')localDense++;}
 }
 for(let i=0;i<state.projectiles.length;i++){
  const p=state.projectiles[i],j=shotOffset+i*SHOT_STRIDE;
  shots[j]=p.x+x;shots[j+1]=p.y+y;shots[j+2]=p.owner<0?p.owner:p.owner+owner;
 }
 return {alive,localDense};
}
export function scaleSnapshot(state,ended=false){
 const actors=new Float64Array(state.units.length*ACTOR_STRIDE),shots=new Float64Array(state.projectiles.length*SHOT_STRIDE);
 const counts=packScaleRows(state,actors,0,shots,0);
 return {tick:state.tick,time:state.time,ended,...counts,actors,shots,width:arenaWidth(state.arena),height:arenaHeight(state.arena),activeRegions:ended?0:1,regions:[]};
}
