// Presentation-only portrait viewport. All coordinates remain in arena space.
const W=720,H=520;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const living=u=>u.hp>0;
const slot=u=>u.id%100;
export function resolveCameraFocus(units,focus,localSeat){
 const current=units.find(u=>living(u)&&u.owner===focus?.owner&&slot(u)===focus.slot);
 return current||units.find(u=>living(u)&&u.owner===localSeat)||null;
}
// Same uniform world-to-pixel scale on both axes. The backing pixel budget
// never exceeds the corresponding full-field quality preset.
export function portraitBacking(aspect,scale,headroom){
 const w=Math.sqrt(W*(H+headroom)*aspect);
 return {width:Math.max(1,Math.floor(w*scale)),height:Math.max(1,Math.floor(w/aspect*scale))};
}
export function followRectangle(unit,units,aspect,headroom,previous=null,dt=1){
 const enemy=units.reduce((best,u)=>{
  if(!living(u)||u.owner===unit.owner)return best;
  const distance=Math.hypot(u.x-unit.x,u.y-unit.y);
  return !best||distance<best.distance?{u,distance}:best;
 },null);
 // Widen slightly when an opponent is nearby; do not chase distant targets.
 const near=enemy&&enemy.distance<220?enemy.u:null;
 const desired=clamp(410+(near?enemy.distance*.27:0),410,475);
 const maxWidth=Math.min(W,(H+headroom)*aspect);
 const width=Math.min(desired,maxWidth),blend=previous?1-Math.exp(-Math.max(0,dt)*9):1;
 const w=clamp(previous?previous.width+(width-previous.width)*blend:width,Math.min(360,maxWidth),maxWidth);
 const h=w/aspect;
 const cx=unit.x+(near?(near.x-unit.x)*.18:0);
 const cy=unit.y-34+(near?(near.y-unit.y)*.18:0);
 const x=previous?previous.left+(cx-w/2-previous.left)*blend:cx-w/2;
 const y=previous?previous.top+(cy-h/2-previous.top)*blend:cy-h/2;
 // A fast displacement may outrun the easing; keep the fighter in-frame.
 const left=clamp(clamp(x,unit.x-w+42,unit.x-42),0,W-w);
 const top=clamp(clamp(y,unit.y-h+38,unit.y-65),-headroom,H-h);
 return {left,top,width:w,height:h};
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
 for(const u of units){if(!living(u))continue;ctx.beginPath();ctx.fillStyle=colors[u.owner];ctx.arc(u.x,u.y,u.id===focus?.id?22:14,0,Math.PI*2);ctx.fill();
  if(u.id===focus?.id){ctx.strokeStyle='#fff';ctx.lineWidth=7;ctx.stroke();}
 }
}
export function createPortraitCamera({canvas,layout,button,map,label}){
 const media=globalThis.matchMedia?.('(orientation: portrait) and (max-width: 1100px)');
 let following=true,focus=null,rectangle=null,mode='',dirty=true,stamp=null,mapStamp=-Infinity,dimensions=null;
 let lastScale=null,lastHeadroom=null;
 const invalidate=()=>{dirty=true;};
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(invalidate).observe(canvas);
 media?.addEventListener?.('change',invalidate);
 function reset(localSeat,reducedMotion=false){following=!reducedMotion;focus={owner:localSeat,slot:0};rectangle=null;stamp=null;dirty=true;}
 function select(owner,index){following=true;focus={owner,slot:index};}
 function toggle(){following=!following;rectangle=null;dirty=true;}
 function update({enabled,battle,localSeat,headroom,scale,reducedMotion,colors,now}){
  const portrait=!!media?.matches&&enabled;
  const units=battle?.units||[],target=portrait&&following?resolveCameraFocus(units,focus,localSeat):null;
  if(portrait&&following&&!target)following=false;
  if(target)focus={owner:target.owner,slot:slot(target)};
  const next=portrait?(target?'follow':'overview'):'wide';
  if(mode!==next){mode=next;layout.dataset.portraitCamera=mode;button.hidden=!portrait;button.setAttribute('aria-pressed',String(mode==='follow'));label.textContent=mode==='follow'?'Overview':'Follow fighter';rectangle=null;dirty=true;mapStamp=-Infinity;stamp=null;}
  if(lastScale!==scale||lastHeadroom!==headroom){lastScale=scale;lastHeadroom=headroom;dirty=true;}
  if(dirty){
   dirty=false;
   if(mode==='follow'&&canvas.clientWidth>0&&canvas.clientHeight>0)dimensions=portraitBacking(canvas.clientWidth/canvas.clientHeight,scale,headroom);
   else dimensions={width:Math.round(W*scale),height:Math.round((H+headroom)*scale)};
   if(canvas.width!==dimensions.width)canvas.width=dimensions.width;
   if(canvas.height!==dimensions.height)canvas.height=dimensions.height;
  }
  if(mode==='follow'&&target){
   const dt=stamp===null?1:clamp((now-stamp)/1000,0,.12);stamp=now;
   rectangle=followRectangle(target,units,canvas.width/canvas.height,headroom,reducedMotion?null:rectangle,dt);
   if(now-mapStamp>=100){paintMap(map,units,battle.arena,rectangle,colors,target);mapStamp=now;}
   return {...rectangle,zoom:canvas.width/(scale*rectangle.width),focus};
  }
  rectangle=null;stamp=null;return null;
 }
 return {reset,select,toggle,update,invalidate,point(bounds,x,y){return rectangle?focusedArenaPoint(bounds,x,y,rectangle):null;}};
}
