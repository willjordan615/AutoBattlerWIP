// Static, presentation-only staging of the confirmed local roster.
// Not a prediction of combat positions; no simulation RNG or mutable match state.
import {ARENAS} from '../simulation.js?v=engine-360-r16';
import {stats} from '../engine/stats.js?v=engine-360-r16';

export const DRAFT_CROP=Object.freeze({left:180,top:0,width:360,height:144});
export function draftTableau(match,seat){
 const player=match?.players?.[seat];
 const squad=player?.hp>0?player.squad:[];
 const units=squad.map((chassis,i)=>{
  const u={id:seat*100+i,owner:seat,type:chassis.type,chassis,
   squadSize:squad.length,livingAllies:squad.length-1,x:360+(i-(squad.length-1)/2)*85,y:104,
   hp:1,stateTime:0,facing:Math.PI/2,effects:{}};
  const hp=stats(u).hp;
  return {...u,hp,maxHp:hp};
 });
 return {round:match?.round||1,time:0,tick:0,arena:ARENAS[((match?.round||1)-1)%ARENAS.length],units,zones:[],projectiles:[]};
}
export function draftSceneCamera(canvas,scale){
 const width=Math.round(DRAFT_CROP.width*scale),height=Math.round(DRAFT_CROP.height*scale);
 if(canvas.width!==width)canvas.width=width;
 if(canvas.height!==height)canvas.height=height;
 return {...DRAFT_CROP,zoom:width/(scale*DRAFT_CROP.width)};
}
export function draftScenePoint(bounds,x,y){
 return {x:DRAFT_CROP.left+(x-bounds.left)*DRAFT_CROP.width/bounds.width,
  y:DRAFT_CROP.top+(y-bounds.top)*DRAFT_CROP.height/bounds.height};
}
