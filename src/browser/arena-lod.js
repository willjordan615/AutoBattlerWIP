// Shared visual-only distant world layer. Screen-space threshold is based
// on nominal 100-world-unit standee height, not backing-store resolution.
import {visibleActor} from './viewport-culling.js?v=2026-12-13-recruit-catchup-614';
export function overviewTokenMode(camera,canvas,scale=1,override='auto'){
 if(override==='full'||!camera?.world||!(camera.zoom>0&&camera.zoom<1))return false;
 const cssWidth=canvas.clientWidth||canvas.width/scale;
 return Number.isFinite(cssWidth)&&cssWidth>0&&100*camera.zoom*cssWidth/720<=12;
}
// Group by faction, discovery opacity and size. Individual actors retain
// their interpolated world positions; no aggregation or simulation filtering.
export function drawOverviewTokens(ctx,battle,{camera,scale=1,headroom=0,colors,localSeat,effects=[]}){
 const cssWidth=ctx.canvas.clientWidth||ctx.canvas.width/scale;
 const pixelsPerWorld=cssWidth/720*camera.zoom;
 const groups=new Map(),activity=[],local=[],shots=[];
 let count=0;
 for(const u of battle?.units||[]){
  if(!(u.hp>0)||!visibleActor(u,camera,ctx.canvas,scale,headroom,20))continue;
  const color=colors[u.owner]||'#a9a7a0',opacity=Math.max(0,Math.min(1,u.actorOpacity??u.menuOpacity??1));
  if(!opacity)continue;
  const own=u.owner===localSeat,r=(own?2.15:1.35)/pixelsPerWorld,key=color+'|'+opacity+'|'+r;
  let group=groups.get(key);
  if(!group){group={color,opacity,r,units:[]};groups.set(key,group);}
  group.units.push(u);count++;
  if(own)local.push(u);
  if((u.attack||u.cast)&&opacity>.5)activity.push(u);
 }
 ctx.save();
 // Each path contains disconnected circles, drawn in a single fill.
 for(const {color,opacity,r,units} of groups.values()){
  ctx.globalAlpha=opacity;ctx.fillStyle=color;ctx.beginPath();
  for(const u of units){ctx.moveTo(u.x+r,u.y);ctx.arc(u.x,u.y,r,0,2*Math.PI);}
  ctx.fill();
 }
 ctx.globalAlpha=1;
 // A thin party outline keeps the followed squad identifiable at a glance.
 if(local.length){const r=2.65/pixelsPerWorld;ctx.strokeStyle='#eaf5ff';ctx.lineWidth=.65/pixelsPerWorld;ctx.beginPath();for(const u of local){ctx.moveTo(u.x+r,u.y);ctx.arc(u.x,u.y,r,0,2*Math.PI);}ctx.stroke();}
 if(activity.length){const r=.65/pixelsPerWorld;ctx.fillStyle='#fff2cb';ctx.beginPath();for(const u of activity){ctx.moveTo(u.x+r,u.y);ctx.arc(u.x,u.y,r,0,2*Math.PI);}ctx.fill();}
 for(const p of battle?.projectiles||[])if(visibleActor(p,camera,ctx.canvas,scale,headroom,20))shots.push(p);
 if(shots.length){const r=.85/pixelsPerWorld;ctx.fillStyle='#ffe9a3';ctx.beginPath();for(const p of shots){ctx.moveTo(p.x+r,p.y);ctx.arc(p.x,p.y,r,0,2*Math.PI);}ctx.fill();}
 // Small transient flashes replace expensive pose-anchored effects.
 const now=battle?.time||0;
 for(const e of effects){
  if(!Number.isFinite(e.x)||!Number.isFinite(e.y)||!(e.duration>0))continue;
  const age=now-e.born;if(age<0||age>=e.duration)continue;
  if(e.kind!=='defeat'&&e.kind!=='damage'&&e.kind!=='heal'&&e.kind!=='attackCommit')continue;
  ctx.globalAlpha=.7*(1-age/e.duration);ctx.strokeStyle=e.kind==='heal'?'#86edaa':'#ffda9e';ctx.lineWidth=.7/pixelsPerWorld;ctx.beginPath();ctx.arc(e.x,e.y,(2+age/e.duration*2)/pixelsPerWorld,0,2*Math.PI);ctx.stroke();
 }
 ctx.restore();return count;
}
