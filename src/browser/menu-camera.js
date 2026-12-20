import {resolveCameraFocus} from './portrait-camera.js?v=2026-12-20-population-rate-6122';

// CSS fits the entire world height. Follow only along the surplus axis so
// the roof and rail remain fixed and the original canvas still maps taps.
export function createMenuCamera(){
 let focus=null,center=360,stamp=null;
 function reset(){focus=null;center=360;stamp=null;}
 function update(units,width,now,reduced){
  if(width>=720||reduced){reset();return 360;}
  const half=width/2;
  const clamp=x=>Math.max(half,Math.min(720-half,x));
  const target=resolveCameraFocus(units,focus,0);
  if(target){
   if(focus?.owner!==target.owner||focus.slot!==target.id%100)
    focus={owner:target.owner,slot:target.id%100};
   const dt=stamp===null?0:Math.min(.1,Math.max(0,(now-stamp)/1000));
   // Leave small strafing movements alone. Ease across deaths and dashes.
   const delta=clamp(target.x)-center;
   const slack=Math.min(24,width*.06);
   if(stamp===null)center=clamp(target.x);
   else if(Math.abs(delta)>slack)center+=(delta-Math.sign(delta)*slack)*(1-Math.exp(-dt*6));
  }
  stamp=now;center=clamp(center);
  return center;
 }
 return {reset,update};
}
