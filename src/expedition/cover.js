import {clearLine} from '../engine/geometry.js?v=engine-360-r16';
import {terrainContains} from '../engine/terrain.js?v=engine-360-r16';
import {scale} from './travel.js?v=world2';

// The combat engine blocks sight even within an obscure region. Allow a
// close encounter only when both feet are in the same patch, never through walls.
export const sightRadius=36*scale,contactRadius=8*scale;
export function visible(arena,eye,target){
 const distance=Math.hypot(eye.x-target.x,eye.y-target.y);
 if(distance>sightRadius)return false;
 return clearLine(eye,target,arena);
}
export function spotted(arena,s,target){
 return target.hp!==0&&s.some(u=>u.hp>0&&visible(arena,u,target));
}
export function concealed(arena,s){
 return s.filter(u=>u.hp>0&&arena.terrain.some(t=>terrainContains(u,t))).length;
}
