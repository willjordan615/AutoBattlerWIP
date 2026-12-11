import {draftTableau} from './draft-scene.js?v=2026-12-10-terrain-readability-5926';
import {introFrame} from '../match-intro-timing.js?v=cinematic-1';
import {sceneSummonPose} from './summoning.js?v=2026-12-10-terrain-readability-5926';
import {replayCamera} from './victory-replay.js?v=2026-12-10-terrain-readability-5926';
import {sweepRectangle,cameraSweepDuration} from './portrait-camera.js?v=2026-12-10-terrain-readability-5926';
// Presentation-only court, not a prediction of engine spawn positions.
const anchors=[[180,155],[540,155],[540,365],[180,365]];
export function matchCourt(match,seat){
 const scene=draftTableau(match,seat);
 scene.units=match.players.flatMap((p,owner)=>draftTableau(match,owner).units.map((u,i,a)=>({...u,x:anchors[owner][0]+(i-(a.length-1)/2)*52,y:anchors[owner][1]})));
 return scene;
}
function rectangle(owner,headroom){
 const [x,y]=anchors[owner]||[360,260];
 const c=owner<0?{zoom:1,left:0,top:-headroom}:replayCamera({x,y,spreadX:0,spreadY:0},1,headroom);
 return {...c,width:720/c.zoom,height:(520+headroom)/c.zoom};
}
export function openingScene(match,seat,elapsed,{reduced,headroom,saver,emoteFor}){
 const frame=introFrame(elapsed,reduced),scene=matchCourt(match,seat),summons=new Map();
 scene.units=scene.units.filter(u=>frame.actors[u.owner].visible).map(u=>{
  const a=frame.actors[u.owner];
  if(a.summon!==null)summons.set(u.id,sceneSummonPose(a.summon,'in',{saver}));
  return a.emote===null?u:{...u,visualEmote:{id:emoteFor(u),progress:a.emote}};
 });
 const overview=rectangle(-1,headroom);
 let c=overview;
 if(!reduced&&frame.index>=0){
  const target=rectangle(frame.index,headroom),from=rectangle(frame.index-1,headroom);
  c=frame.settling?sweepRectangle(target,overview,frame.settle):sweepRectangle(from,target,Math.min(1,frame.age/cameraSweepDuration(from,target)));
 }
 return {scene,camera:{...c,zoom:720/c.width},summons};
}
export function drawCourtNames(ctx,scene,camera,scale,names,colors,cssWidth,localSeat,slots=false){
 const s=scale*camera.zoom,font=Math.max(13,12*720/Math.max(240,cssWidth)/camera.zoom);
 ctx.save();ctx.setTransform(s,0,0,s,-camera.left*s,-camera.top*s);ctx.font='600 '+font+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
 for(const u of scene.units){
  if(u.id%100!==0&&!slots)continue;
  const squad=scene.units.filter(a=>a.owner===u.owner),center=squad.reduce((v,a)=>v+a.x,0)/squad.length;
  if(slots&&u.owner===localSeat&&squad.length>1){ctx.fillStyle='#ebd4a2';ctx.fillText(String(u.id%100+1),u.x,u.y+20);}
  if(u.id%100!==0)continue;
  const y=u.y+(slots&&u.owner===localSeat&&squad.length>1?39:25),limit=174;
  let name=String(names[u.owner]||''),short=name;
  while(short.length>1&&ctx.measureText(short+'…').width>limit)short=short.slice(0,-1);
  if(short!==name)name=short+'…';
  const width=Math.min(limit,ctx.measureText(name).width)+12;
  ctx.fillStyle='#172126ed';ctx.fillRect(center-width/2,y-font*.72,width,font*1.44);
  ctx.fillStyle=colors[u.owner];ctx.fillRect(center-width/2,y-font*.72,2,font*1.44);
  ctx.fillStyle='#f5ecd6';ctx.fillText(name,center,y,limit);
 }
 ctx.restore();
}
