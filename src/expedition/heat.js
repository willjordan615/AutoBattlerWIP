import {randomStream} from './world.js?v=land1';
import {deploy,scale} from './travel.js?v=navmesh1';

// The secondary location previews the next primary for a full rotation.
export const shiftSeconds=600;
export function shiftClock(time){
 const left=shiftSeconds-Math.floor(time)%shiftSeconds;
 return Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
}
export const radius=8*20*scale;
export function heatCycle(world){
 const rand=randomStream(world.seed^0x1af67c);
 const remaining=world.rooms.filter(room=>!room.secondary).map(room=>deploy(room.id)),cycle=[];
 while(remaining.length){
  const prev=cycle.at(-1);
  const distant=remaining.filter(p=>!prev||Math.hypot(p.x-prev.x,p.y-prev.y)>=radius);
  const choices=distant.length?distant:remaining;
  const next=choices[Math.floor(rand()*choices.length)];
  remaining.splice(remaining.indexOf(next),1);
  cycle.push(next);
 }
 return cycle;
}
export function sources(cycle,time){
 const i=Math.floor(time/shiftSeconds);
 return [cycle[i%cycle.length],cycle[(i+1)%cycle.length]];
}
// Keep even the nearest pair distinct when the cycle wraps.
export function heatRadius([a,b]){
 return Math.min(radius,Math.hypot(a.x-b.x,a.y-b.y));
}
export function heatAt(active,point){
 const reach=heatRadius(active);
 let heat=0;
 for(const [i,p] of active.entries()){
  const strength=i===0?1:.5;
  heat=Math.max(heat,strength*(1-Math.hypot(point.x-p.x,point.y-p.y)/reach));
 }
 return heat;
}

