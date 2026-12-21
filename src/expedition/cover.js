import {randomStream} from "./world.js?v=harvest1";
import {clearLine} from '../engine/geometry.js?v=engine-360-r16';
import {terrainContains} from '../engine/terrain.js?v=engine-360-r16';
import {formation,scale} from './travel.js?v=harvest1';

export function memberPosition(s,f){
 const scout=f.type==='bruiser'?s.inside||0:0;
 return {x:s.x+f.dx*scale,y:s.y+(f.dy-16*scout)*scale};
}
export function sentries(w){
 const rand=randomStream(w.seed^8371);
 return w.fields.map((f,i)=>({x:(f.x+(rand()<.5?40:20))*scale,y:(f.y+27)*scale,bodyMod:i%2?'skeletal':'withered'})).filter((_,i)=>i===0||rand()<.6);
}
// The combat engine blocks sight even within an obscure region. Allow a
// close encounter only when both feet are in the same patch, never through walls.
export const sightRadius=36*scale,contactRadius=8*scale;
export function visible(arena,eye,target){
 const distance=Math.hypot(eye.x-target.x,eye.y-target.y);
 if(distance>sightRadius)return false;
 if(clearLine(eye,target,arena))return true;
 return distance<=contactRadius&&arena.terrain.some(t=>terrainContains(eye,t)&&terrainContains(target,t))
  &&clearLine(eye,target,{obstacles:arena.obstacles});
}
export function alive(s,f){return !s.fighters||s.fighters[f.type].hp>0;}
export function spotted(arena,s,target){
 return formation.some(f=>alive(s,f)&&visible(arena,memberPosition(s,f),target));
}
export function concealed(arena,s){
 return formation.filter(f=>alive(s,f)&&arena.terrain.some(t=>terrainContains(memberPosition(s,f),t))).length;
}
