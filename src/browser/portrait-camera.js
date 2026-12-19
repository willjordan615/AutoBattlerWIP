import {resizeBacking} from './render-surface.js?v=2026-12-18-movement-efficiency-6114';
// Presentation-only portrait viewport. All coordinates remain in arena space.
const W=720,H=520;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const living=u=>u.hp>0;
const slot=u=>u.id%100;
export function resolveCameraFocus(units,focus,localSeat){
 const previous=units.find(u=>u.owner===focus?.owner&&slot(u)===focus.slot);
 if(previous&&living(previous))return previous;
 const nearest=owner=>{
  let best=null,distance=Infinity;
  for(const u of units){
   if(!living(u)||(owner!==undefined&&u.owner!==owner))continue;
   const d=previous?Math.hypot(u.x-previous.x,u.y-previous.y):0;
   if(d<distance){distance=d;best=u;}
  }
  return best;
 };
 return nearest(localSeat)||(focus?.owner!==localSeat?nearest(focus?.owner):null)||nearest()||null;
}
// Same uniform world-to-pixel scale on both axes. The backing pixel budget
// never exceeds the corresponding full-field quality preset.
export function portraitBacking(aspect,scale,headroom){
 const w=Math.sqrt(W*(H+headroom)*aspect);
 return {width:Math.max(1,Math.floor(w*scale)),height:Math.max(1,Math.floor(w/aspect*scale))};
}
export function followRectangle(unit,units,aspect,headroom,previous=null,dt=1,visibleFraction=1){
 // Only the lower dock may cover world space. Fit the usable rectangle first,
 // then extend the presentation crop behind the dock without changing gameplay.
 const visible=clamp(visibleFraction,.25,1),usableAspect=aspect/visible;
 const enemy=units.reduce((best,u)=>{
  if(!living(u)||u.owner===unit.owner)return best;
  const distance=Math.hypot(u.x-unit.x,u.y-unit.y);
  return !best||distance<best.distance?{u,distance}:best;
 },null);
 // Widen slightly when an opponent is nearby; do not chase distant targets.
 const near=enemy&&enemy.distance<220?enemy.u:null;
 const desired=clamp(410+(near?enemy.distance*.27:0),410,475);
 const maxWidth=Math.min(W,(H+headroom)*usableAspect);
 const width=Math.min(desired,maxWidth),blend=previous?1-Math.exp(-Math.max(0,dt)*9):1;
 const w=clamp(previous?previous.width+(width-previous.width)*blend:width,Math.min(360,maxWidth),maxWidth);
 const h=w/aspect,safeHeight=h*visible;
 const cx=unit.x+(near?(near.x-unit.x)*.18:0);
 const cy=unit.y-34+(near?(near.y-unit.y)*.18:0);
 const x=previous?previous.left+(cx-w/2-previous.left)*blend:cx-w/2;
 const y=previous?previous.top+(cy-safeHeight/2-previous.top)*blend:cy-safeHeight/2;
 // A fast displacement may outrun the easing; keep the fighter in-frame.
 const left=clamp(clamp(x,unit.x-w+42,unit.x-42),0,W-w);
 const top=clamp(clamp(y,unit.y-safeHeight+38,unit.y-65),-headroom,H-safeHeight);
 return {left,top,width:w,height:h};
}
// A target change deliberately suspends the normal keep-in-frame constraint.
// Interpolate the view itself (not any actor), so distant targets do not snap.
export function cameraSweepDuration(from,to){
 const distance=Math.hypot(to.left+to.width/2-from.left-from.width/2,to.top+to.height/2-from.top-from.height/2);
 return clamp(420+distance*.8,420,850);
}
export function sweepRectangle(from,to,progress){
 if(progress<=0)return {...from};if(progress>=1)return {...to};
 const t=progress,ease=t*t*(3-2*t);
 return Object.fromEntries(['left','top','width','height'].map(key=>[key,from[key]+(to[key]-from[key])*ease]));
}
// Adapt the preparation viewpoint to the new canvas aspect, then travel to
// the actual fighter. Only the camera moves; the battle is already authoritative.
export function preparationRectangle(destination,headroom,visibleFraction,progress){
 const width=Math.min(360,destination.width*.88),height=width*destination.height/destination.width;
 const safeHeight=height*visibleFraction;
 const from={left:clamp(360-width/2,0,W-width),top:clamp(104-safeHeight/2,-headroom,H-safeHeight),width,height};
 return sweepRectangle(from,destination,clamp(progress,0,1));
}
export function focusedArenaPoint(bounds,x,y,rectangle){
 return {x:rectangle.left+(x-bounds.left)*rectangle.width/bounds.width,y:rectangle.top+(y-bounds.top)*rectangle.height/bounds.height};
}
function paintMap(canvas,units,arena,rectangle,colors,focus){
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const sx=canvas.width/W,sy=canvas.height/H;
 ctx.setTransform(sx,0,0,sy,0,0);ctx.fillStyle='#303833';ctx.fillRect(0,0,W,H);
 ctx.strokeStyle='#b6a27d';ctx.lineWidth=6;ctx.strokeRect(20,20,680,480);
 ctx.fillStyle='#77786b';for(const o of arena?.obstacles||[])ctx.fillRect(o.x,o.y,o.w,o.h);
 if(rectangle){const x=rectangle.left,y=Math.max(0,rectangle.top),bottom=Math.min(H,rectangle.top+rectangle.height);
  ctx.fillStyle='#0005';ctx.fillRect(0,0,W,H);ctx.fillStyle='#e3d5ae28';ctx.fillRect(x,y,rectangle.width,bottom-y);
  ctx.strokeStyle='#f5e8cb';ctx.lineWidth=9;ctx.strokeRect(x,y,rectangle.width,bottom-y);
 }
 for(const u of units){if(!living(u))continue;ctx.beginPath();ctx.fillStyle=colors[u.owner]||'#a9a7a0';ctx.arc(u.x,u.y,u.id===focus?.id?22:14,0,Math.PI*2);ctx.fill();
  if(u.id===focus?.id){ctx.strokeStyle='#fff';ctx.lineWidth=7;ctx.stroke();}
 }
}
export function createPortraitCamera({canvas,layout,button,map,label}){
 const media=globalThis.matchMedia?.('(orientation: portrait) and (max-width: 1100px)');
 let following=true,focus=null,rectangle=null,mode='',dirty=true,stamp=null,mapStamp=-Infinity,dimensions=null;
 let lastScale=null,lastHeadroom=null,targetId=null,sweep=null,visibleFraction=1,opening=false,openingRect=null;
 let lastClientWidth=0,lastClientHeight=0,lastDockHeight=0;
 const dock=layout.querySelector?.('#portraitFighters');
 const invalidate=()=>{dirty=true;};
 if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(invalidate);observer.observe(canvas);if(dock)observer.observe(dock);}
 media?.addEventListener?.('change',invalidate);
 function reset(localSeat,reducedMotion=false,fromDraft=false,fromRectangle=null){opening=fromDraft&&!reducedMotion;openingRect=opening?fromRectangle:null;following=!reducedMotion;focus={owner:localSeat,slot:0};rectangle=null;stamp=null;targetId=null;sweep=null;dirty=true;}
 function select(owner,index){opening=false;following=true;focus={owner,slot:index};}
 function toggle(){opening=false;following=!following;rectangle=null;sweep=null;targetId=null;dirty=true;}
 function update({enabled,battle,localSeat,headroom,scale,reducedMotion,colors,now,entryProgress=null,externalBacking=false}){
  const portrait=!!media?.matches&&enabled;
  const units=battle?.units||[],target=portrait&&following?resolveCameraFocus(units,focus,localSeat):null;
  if(portrait&&following&&!target)following=false;
  if(target)focus={owner:target.owner,slot:slot(target)};
  const next=portrait?(target?'follow':'overview'):'wide';
  if(mode!==next){mode=next;layout.dataset.portraitCamera=mode;button.hidden=!portrait;button.setAttribute('aria-pressed',String(mode==='follow'));label.textContent=mode==='follow'?'Overview':'Follow fighter';rectangle=null;dirty=true;mapStamp=-Infinity;stamp=null;targetId=null;sweep=null;}
  if(lastScale!==scale||lastHeadroom!==headroom){lastScale=scale;lastHeadroom=headroom;dirty=true;}
  // The draft tableau owns its own small backing store. Never allocate a
  // full arena just to replace it immediately with the preparation crop.
  if(externalBacking){dimensions=null;dirty=true;}
  // The phase handoff can change CSS dimensions before ResizeObserver delivers.
  // Verify the measured slot on follow frames so the first redraw is proportional.
  if(!externalBacking&&mode==='follow'){
   const w=canvas.clientWidth,h=canvas.clientHeight,d=dock&&!dock.hidden?dock.offsetHeight:0;
   if(w!==lastClientWidth||h!==lastClientHeight||d!==lastDockHeight){dirty=true;lastClientWidth=w;lastClientHeight=h;lastDockHeight=d;}
  }
  if(!externalBacking&&(dirty||!dimensions)){
   dirty=false;
   if(mode==='follow'&&canvas.clientWidth>0&&canvas.clientHeight>0){
    dimensions=portraitBacking(canvas.clientWidth/canvas.clientHeight,scale,headroom);
    const overlay=dock&&!dock.hidden&&globalThis.getComputedStyle?.(dock).position==='absolute';
    const fraction=overlay?clamp(1-dock.offsetHeight/canvas.clientHeight,.25,1):1;
    if(Math.abs(fraction-visibleFraction)>.001){rectangle=null;sweep=null;}
    visibleFraction=fraction;
   }else{visibleFraction=1;dimensions={width:Math.round(W*scale),height:Math.round((H+headroom)*scale)};}
   resizeBacking(canvas,dimensions.width,dimensions.height);
  }
  if(mode==='follow'&&target){
   if(reducedMotion||entryProgress===null||entryProgress>=1)opening=false;
   const dt=stamp===null?1:clamp((now-stamp)/1000,0,.12);stamp=now;
   const aspect=canvas.width/canvas.height;
   // A rotation or graphics change can change the view ratio mid-sweep.
   // Start fresh at the new aspect rather than interpolating unlike rectangles.
   if(rectangle&&Math.abs(rectangle.width/rectangle.height-aspect)>.001){rectangle=null;sweep=null;}
   if(reducedMotion)sweep=null;
   if(!reducedMotion&&rectangle&&targetId!==null&&targetId!==target.id){
    const destination=followRectangle(target,units,aspect,headroom,null,1,visibleFraction);
    sweep={from:rectangle,start:now,duration:cameraSweepDuration(rectangle,destination)};
   }
   targetId=target.id;
   if(opening){
    const destination=followRectangle(target,units,aspect,headroom,null,1,visibleFraction);
    if(openingRect){
     const w=Math.min(720,(520+headroom)*aspect,openingRect.width),h=w/aspect;
     const px=clamp((target.x-openingRect.left)/openingRect.width,.12,.88),py=clamp((target.y-openingRect.top)/openingRect.height,.12,.88);
     const start={left:clamp(target.x-w*px,0,720-w),top:clamp(target.y-h*py,-headroom,520-h),width:w,height:h};
     rectangle=sweepRectangle(start,destination,entryProgress);
    }else rectangle=preparationRectangle(destination,headroom,visibleFraction,entryProgress);
    sweep=null;
   }else if(sweep){
    const destination=followRectangle(target,units,aspect,headroom,null,1,visibleFraction);
    const progress=(now-sweep.start)/sweep.duration;
    rectangle=sweepRectangle(sweep.from,destination,progress);
    if(progress>=1)sweep=null;
   }else rectangle=followRectangle(target,units,aspect,headroom,reducedMotion?null:rectangle,dt,visibleFraction);
   if(now-mapStamp>=100){paintMap(map,units,battle.arena,{...rectangle,height:rectangle.height*visibleFraction},colors,target);mapStamp=now;}
   return {...rectangle,zoom:canvas.width/(scale*rectangle.width),focus};
  }
  opening=false;rectangle=null;stamp=null;targetId=null;sweep=null;return null;
 }
 return {reset,select,toggle,update,invalidate,point(bounds,x,y){return rectangle?focusedArenaPoint(bounds,x,y,rectangle):null;}};
}
