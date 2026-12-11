import {previewCombatSpawn} from '../headless.js?v=engine-360-r16';
import {introFrame,INTRO_SWEEP_MS} from '../match-intro-timing.js?v=2026-12-10-terrain-readability-5926';
import {sceneSummonPose} from './summoning.js?v=2026-12-10-terrain-readability-5926';
import {sweepRectangle,cameraSweepDuration,followRectangle} from './portrait-camera.js?v=2026-12-10-terrain-readability-5926';
// The server already supplies the seed, round, squads and prior slots. The
// actual spawn function is pure here; presentation never chooses new corners.
export function openingFormation(match){return previewCombatSpawn(match);}
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
function targetFor(scene,owner){return scene.units.find(u=>u.owner===owner&&u.id%100===0)||scene.units.find(u=>u.owner===owner);}
function rectangle(scene,owner,headroom,aspect){
 if(owner<0){const width=Math.max(720,(520+headroom)*aspect),height=width/aspect;return {left:(720-width)/2,top:(520-headroom-height)/2,width,height};}
 const unit=targetFor(scene,owner);
 return unit?followRectangle(unit,[unit],aspect,headroom):rectangle(scene,-1,headroom,aspect);
}
export function preparationBoardCamera(scene,localSeat,aspect,boardAspect,headroom=0){
 const unit=targetFor(scene,localSeat);if(!unit)return rectangle(scene,-1,headroom,aspect);
 const {x,y}=unit,landscape=boardAspect>1.3,px=landscape?.81:.5,py=landscape?.34:.76;
 const desired=landscape?Math.min(720,Math.max(470,(520+headroom)*aspect*.85)):Math.min(410,Math.max(300,aspect*(520+headroom)*.94));
 // Place the actual miniature in the exposed portion of the draft board.
 // Near the arena edges, close in as needed rather than moving the fighter.
 const fit=Math.min(x/px,(720-x)/(1-px),(y+headroom)*aspect/py,(520-y)*aspect/(1-py));
 const maxWidth=Math.min(720,(520+headroom)*aspect),width=Math.min(maxWidth,desired,Math.max(Math.min(210,maxWidth),fit)),height=width/aspect;
 return {left:clamp(x-width*px,0,720-width),top:clamp(y-height*py,-headroom,520-height),width,height};
}
export function openingScene(match,seat,elapsed,{reduced,headroom,aspect,boardAspect=aspect,backingWidth,scale,saver,emoteFor,preparation=false,formation=openingFormation(match)}){
 const frame=introFrame(elapsed,reduced,seat),scene={...formation},summons=new Map();
 scene.units=formation.units.filter(u=>frame.actors[u.owner].visible).map(u=>{
  const a=frame.actors[u.owner];
  if(a.summon!==null)summons.set(u.id,sceneSummonPose(a.summon,'in',{saver}));
  return a.emote===null?u:{...u,visualEmote:{id:emoteFor(u),progress:a.emote}};
 });
 const overview=rectangle(formation,-1,headroom,aspect);let c=overview;
 if(preparation||reduced&&frame.index===3)c=preparationBoardCamera(formation,seat,aspect,boardAspect,headroom);
 else if(!reduced&&frame.index>=0){
  const from=rectangle(formation,frame.index===0?-1:frame.order[frame.index-1],headroom,aspect);
  const target=frame.index===3?preparationBoardCamera(formation,seat,aspect,boardAspect,headroom):rectangle(formation,frame.seat,headroom,aspect);
  c=sweepRectangle(from,target,Math.min(1,frame.age/Math.min(INTRO_SWEEP_MS,cameraSweepDuration(from,target))));
 }
 return {frame,scene,camera:{...c,zoom:backingWidth/(scale*c.width)},summons};
}
export function drawCourtNames(ctx,scene,camera,scale,names,colors,cssWidth,frame,localSeat){
 const s=scale*camera.zoom,font=13;
 ctx.save();ctx.setTransform(s,0,0,s,-camera.left*s,-camera.top*s);ctx.font='bold '+font+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
 for(const u of scene.units){
  if(u.id%100!==0)continue;
  const a=frame.actors[u.owner],alpha=a.summon===null?1:a.summon;
  if(alpha<=0)continue;
  const local=u.owner===localSeat,name=(local?'You · ':'')+String(names[u.owner]||'Player '+(u.owner+1)),y=u.y+34,limit=185;
  ctx.globalAlpha=alpha;let short=name;
  while(short.length>1&&ctx.measureText(short+'…').width>limit)short=short.slice(0,-1);
  if(short!==name)short+='…';
  const width=Math.min(limit,ctx.measureText(short).width)+14;
  ctx.fillStyle='#172126ed';ctx.fillRect(u.x-width/2,y-font*.75,width,font*1.5);
  ctx.fillStyle=colors[u.owner];ctx.fillRect(u.x-width/2,y-font*.75,local?4:2,font*1.5);if(local){ctx.strokeStyle=colors[u.owner];ctx.lineWidth=1.5;ctx.strokeRect(u.x-width/2,y-font*.75,width,font*1.5);}
  // Match the existing B/R/A chassis rune typography, with a small team glow.
  ctx.save();ctx.lineWidth=3.5;ctx.lineJoin='round';ctx.strokeStyle='#171d1e';ctx.strokeText(short,u.x,y,limit);
  ctx.shadowColor=colors[u.owner];ctx.shadowBlur=Math.min(4,2.5*s);ctx.fillStyle='#eee9d9';ctx.fillText(short,u.x,y,limit);ctx.restore();
 }
 ctx.restore();
}
