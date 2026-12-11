import {draftTableau} from './draft-scene.js?v=2026-12-10-terrain-readability-5926';
import {introFrame,INTRO_SWEEP_MS} from '../match-intro-timing.js?v=2026-12-10-terrain-readability-5926';
import {sceneSummonPose} from './summoning.js?v=2026-12-10-terrain-readability-5926';
import {sweepRectangle,cameraSweepDuration,followRectangle} from './portrait-camera.js?v=2026-12-10-terrain-readability-5926';
// Presentation-only staging: clockwise seats, unchanged combat geometry.
const anchors=[[180,155],[540,155],[540,365],[180,365]];
function court(match,seat){
 const scene=draftTableau(match,seat);
 scene.units=match.players.flatMap((p,owner)=>draftTableau(match,owner).units.map((u,i,a)=>({...u,x:anchors[owner][0]+(i-(a.length-1)/2)*52,y:anchors[owner][1]})));
 return scene;
}
function rectangle(owner,headroom,aspect){
 if(owner<0){
  const width=Math.max(720,(520+headroom)*aspect),height=width/aspect;
  return {left:(720-width)/2,top:(520-headroom-height)/2,width,height};
 }
 const [x,y]=anchors[owner]||[360,260],unit={x,y,id:owner*100,owner,hp:1};
 return followRectangle(unit,[unit],aspect,headroom);
}
export function openingScene(match,seat,elapsed,{reduced,headroom,aspect,backingWidth,scale,saver,emoteFor}){
 const frame=introFrame(elapsed,reduced),scene=court(match,seat),summons=new Map();
 scene.units=scene.units.filter(u=>frame.actors[u.owner].visible).map(u=>{
  const a=frame.actors[u.owner];
  if(a.summon!==null)summons.set(u.id,sceneSummonPose(a.summon,'in',{saver}));
  return a.emote===null?u:{...u,visualEmote:{id:emoteFor(u),progress:a.emote}};
 });
 const overview=rectangle(-1,headroom,aspect);let c=overview;
 if(!reduced&&frame.index>=0){
  const target=rectangle(frame.index,headroom,aspect),from=rectangle(frame.index-1,headroom,aspect);
  c=frame.settling?sweepRectangle(target,overview,frame.settle):sweepRectangle(from,target,Math.min(1,frame.age/Math.min(INTRO_SWEEP_MS,cameraSweepDuration(from,target))));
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
