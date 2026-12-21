import {randomStream} from './world.js?v=houses1';
import {deploy,scale} from './travel.js?v=brush1';

// Two overlapping 90-second windows. Advance one source at a time so
// a route to the newer source remains useful through the next change.
export const shiftSeconds=45;
export const radius=8*20*scale;
export function heatCycle(world){
 const rand=randomStream(world.seed^0x1af67c);
 const remaining=world.rooms.map(room=>deploy(room.id)),cycle=[];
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
export function heatAt(active,point){
 let nearest=radius;
 for(const p of active)nearest=Math.min(nearest,Math.hypot(point.x-p.x,point.y-p.y));
 return 1-nearest/radius;
}
