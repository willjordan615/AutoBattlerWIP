import {draftTableau} from './draft-scene.js?v=2026-12-10-terrain-readability-5926';
import {introFrame,INTRO_SWEEP_MS} from '../match-intro-timing.js?v=2026-12-10-terrain-readability-5926';
import {sceneSummonPose} from './summoning.js?v=2026-12-10-terrain-readability-5926';
import {sweepRectangle,cameraSweepDuration,followRectangle} from './portrait-camera.js?v=2026-12-10-terrain-readability-5926';
// Viewer-local presentation court. Engine spawns and timing are unchanged.
const rivals=[[160,150],[560,150],[160,390]];
function anchorFor(owner,localSeat,boardAspect){
 if(owner===localSeat)return boardAspect>1.3?[545,210]:[360,365];
 return rivals[(owner-localSeat+4)%4-1];
}
function court(match,seat,boardAspect){
 const scene=draftTableau(match,seat);
 scene.units=match.players.flatMap((p,owner)=>{
  const [x,y]=anchorFor(owner,seat,boardAspect);
  return draftTableau(match,owner).units.map((u,i,a)=>({...u,x:x+(i-(a.length-1)/2)*52,y}));
 });
 return scene;
}
function rectangle(owner,localSeat,headroom,aspect,boardAspect){
 if(owner<0){const width=Math.max(720,(520+headroom)*aspect),height=width/aspect;return {left:(720-width)/2,top:(520-headroom-height)/2,width,height};}
 const [x,y]=anchorFor(owner,localSeat,boardAspect),unit={x,y,id:owner*100,owner,hp:1};
 return followRectangle(unit,[unit],aspect,headroom);
}
export function preparationBoardCamera(localSeat,aspect,boardAspect,headroom=0){
 const [x,y]=anchorFor(localSeat,localSeat,boardAspect),landscape=boardAspect>1.3;
 const width=landscape?Math.min(720,Math.max(470,(520+headroom)*aspect*.85)):Math.min(410,Math.max(300,aspect*(520+headroom)*.94)),height=width/aspect;
 return {left:x-width*(landscape?.81:.5),top:y-height*(landscape?.34:.76),width,height};
}
export function openingScene(match,seat,elapsed,{reduced,headroom,aspect,boardAspect=aspect,backingWidth,scale,saver,emoteFor,preparation=false}){
 const frame=introFrame(elapsed,reduced,seat),scene=court(match,seat,boardAspect),summons=new Map();
 scene.units=scene.units.filter(u=>frame.actors[u.owner].visible).map(u=>{
  const a=frame.actors[u.owner];
  if(a.summon!==null)summons.set(u.id,sceneSummonPose(a.summon,'in',{saver}));
  return a.emote===null?u:{...u,visualEmote:{id:emoteFor(u),progress:a.emote}};
 });
 const overview=rectangle(-1,seat,headroom,aspect,boardAspect);let c=overview;
 if(preparation||reduced&&frame.index===3)c=preparationBoardCamera(seat,aspect,boardAspect,headroom);
 else if(!reduced&&frame.index>=0){
  const from=rectangle(frame.index===0?-1:frame.order[frame.index-1],seat,headroom,aspect,boardAspect);
  const target=frame.index===3?preparationBoardCamera(seat,aspect,boardAspect,headroom):rectangle(frame.seat,seat,headroom,aspect,boardAspect);
  c=sweepRectangle(from,target,Math.min(1,frame.age/Math.min(INTRO_SWEEP_MS,cameraSweepDuration(from,target))));
 }
 return {frame,scene,camera:{...c,zoom:backingWidth/(scale*c.width)},summons};
}
export function drawCourtNames(ctx,scene,camera,scale,names,colors,cssWidth,frame){
 const s=scale*camera.zoom,font=Math.max(13,12*720/Math.max(240,cssWidth)/camera.zoom);
 ctx.save();ctx.setTransform(s,0,0,s,-camera.left*s,-camera.top*s);ctx.font='600 '+font+'px Georgia, serif';ctx.textAlign='center';ctx.textBaseline='middle';
 for(const u of scene.units){
  if(u.id%100!==0)continue;
  const a=frame.actors[u.owner],alpha=a.summon===null?1:a.summon;
  if(alpha<=0)continue;
  const name=String(names[u.owner]||'Player '+(u.owner+1)),y=u.y+28,limit=185;
  ctx.globalAlpha=alpha;let short=name;
  while(short.length>1&&ctx.measureText(short+'…').width>limit)short=short.slice(0,-1);
  if(short!==name)short+='…';
  const width=Math.min(limit,ctx.measureText(short).width)+14;
  ctx.fillStyle='#172126ed';ctx.fillRect(u.x-width/2,y-font*.75,width,font*1.5);
  ctx.fillStyle=colors[u.owner];ctx.fillRect(u.x-width/2,y-font*.75,2,font*1.5);
  ctx.fillStyle='#f5ecd6';ctx.fillText(short,u.x,y,limit);
 }
 ctx.restore();
}
