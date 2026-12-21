import {cameraSweepDuration,sweepRectangle} from '../browser/portrait-camera.js?v=2026-12-20-population-rate-6122';

export function nextFighter(team,id){
 const start=team.findIndex(u=>u.id===id);
 for(let i=1;i<=team.length;i++){
  const u=team[(start+i)%team.length];
  if(u.hp>0)return u;
 }
 return null;
}

// Track the moving destination, but start even an interrupted sweep at
// the rectangle actually on screen. Zoom gestures always take precedence.
export function followCamera(){
 let shown=null,sweep=null,id=null;
 return {
  reset(){shown=sweep=id=null;},
  frame(target,rect,now,reduced){
   if(reduced||!shown||shown.width!==rect.width||shown.height!==rect.height)sweep=null;
   else if(target!==id)sweep={from:shown,start:now,duration:cameraSweepDuration(shown,rect)};
   id=target;
   if(sweep&&now-sweep.start>=sweep.duration)sweep=null;
   shown=sweep?sweepRectangle(sweep.from,rect,(now-sweep.start)/sweep.duration):rect;
   return shown;
  }
 };
}
