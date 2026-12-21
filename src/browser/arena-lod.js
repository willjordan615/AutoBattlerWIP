// Shared visual-only distant world layer. Screen-space threshold is based
// on nominal 100-world-unit standee height, not backing-store resolution.
import {visibleActor} from './viewport-culling.js?v=2026-12-20-population-rate-6122';
export const OVERVIEW_TIERS=Object.freeze(['tokens','silhouette','cached','full']);
const thresholds=[12,24,48],bands=[1.5,2.5,4];
const activeTiers=new WeakMap();
export function projectedHeight(camera,canvas,scale=1){
 const width=canvas.clientWidth||canvas.width/scale;
 return 100*(camera?.zoom||1)*width/(camera?.viewportWidth??720);
}
// Schmitt trigger at each boundary: a small reversal cannot re-enter
// the previous tier. State belongs to the canvas, not actors or the engine.
export function selectOverviewTier(height,previous=null){
 if(!Number.isFinite(height)||height<=0)return 'full';
 let i=OVERVIEW_TIERS.indexOf(previous);
 if(i<0){i=thresholds.filter(t=>height>t).length;return OVERVIEW_TIERS[i];}
 while(i<3&&height>thresholds[i]+bands[i])i++;
 while(i>0&&height<thresholds[i-1]-bands[i-1])i--;
 return OVERVIEW_TIERS[i];
}
export function overviewTier(camera,canvas,scale=1,override='auto'){
 if(override==='full'||!camera?.world||!(camera.zoom>0&&camera.zoom<.9999)){activeTiers.delete(canvas);return 'full';}
 const tier=selectOverviewTier(projectedHeight(camera,canvas,scale),activeTiers.get(canvas));
 activeTiers.set(canvas,tier);return tier;
}
export function resetOverviewTier(canvas){activeTiers.delete(canvas);}
export function overviewTokenMode(camera,canvas,scale=1,override='auto'){
 return overviewTier(camera,canvas,scale,override)==='tokens';
}
// Continuous logarithmic zoom, exact endpoints. A separate normalized camera
// progress is eased in wall time, never by simulation tick count.
export function advanceZoomProgress(current,target,elapsedMs){
 if(!Number.isFinite(current))return target;
 const next=target+(current-target)*Math.exp(-Math.max(0,elapsedMs)/115);
 return Math.abs(next-target)<.001?target:next;
}
export function worldZoomScale(fit,progress){
 return fit**(1-Math.max(0,Math.min(1,progress)));
}
export function interpolatedWorldCamera({width,height,headroom=0,partyX,partyY,progress,viewportWidth=720,viewportHeight=520+headroom}){
 const t=Math.max(0,Math.min(1,progress)),fit=Math.min(viewportWidth/width,viewportHeight/(height+headroom)),zoom=worldZoomScale(fit,t);
 const vw=viewportWidth/zoom,vh=viewportHeight/zoom;
 const centerX=width/2+(partyX-width/2)*t,centerY=height/2+(partyY-headroom/2-height/2)*t;
 const left=vw>=width?(width-vw)/2:Math.max(0,Math.min(width-vw,centerX-vw/2));
 const top=vh>=height+headroom?(height-vh)/2:Math.max(-headroom,Math.min(height-vh,centerY-vh/2));
 return {zoom,left,top,world:true};
}
// Group by faction, discovery opacity and size. Individual actors retain
// their interpolated world positions; no aggregation or simulation filtering.
export function drawOverviewTokens(ctx,battle,{camera,scale=1,headroom=0,colors,localSeat,effects=[],tier='tokens',standees=null}){
 const cssWidth=ctx.canvas.clientWidth||ctx.canvas.width/scale;
 const pixelsPerWorld=cssWidth/(camera.viewportWidth??720)*camera.zoom;
 const groups=new Map(),activity=[],local=[],shots=[],pieces=[];
 let count=0;
 for(const u of battle?.units||[]){
  if(!(u.hp>0)||!visibleActor(u,camera,ctx.canvas,scale,headroom,20))continue;
  const color=colors[u.owner]||'#a9a7a0',opacity=Math.max(0,Math.min(1,u.actorOpacity??u.menuOpacity??1));
  if(!opacity)continue;
  const own=u.owner===localSeat,r=(own?2.15:1.35)/pixelsPerWorld,key=color+'|'+opacity+'|'+r;
  if(tier!=='tokens'&&standees?.lodPiece)pieces.push({u,color,opacity});
  else{
  let group=groups.get(key);
  if(!group){group={color,opacity,r,units:[]};groups.set(key,group);}
  group.units.push(u);
  }
  count++;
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
 // Stable painter order for recognizable reduced sprites. The anchor is the
 // same world position and facing as the full rig; no actor resampling.
 if(pieces.length){
  pieces.sort((a,b)=>a.u.y-b.u.y||a.u.id-b.u.id);
  for(const {u,color,opacity} of pieces){
   ctx.globalAlpha=opacity;
   if(!standees.lodPiece(ctx,u,color,tier,battle.time)){
    const r=1.35/pixelsPerWorld;ctx.fillStyle=color;ctx.beginPath();ctx.arc(u.x,u.y,r,0,2*Math.PI);ctx.fill();
   }
  }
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

