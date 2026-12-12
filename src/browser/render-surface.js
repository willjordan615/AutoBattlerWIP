// Shared presentation-only canvas primitives. No scene or simulation dependency.
export const WORLD_WIDTH=720,WORLD_HEIGHT=520;
export const TEAM_COLORS=Object.freeze(['#64b3ff','#f58086','#f4d16f','#d3a2ff']);
let backingWrites=0;
export function backingStats(){return {backingWrites};}
export function resizeBacking(canvas,width,height){
 width=Math.max(1,Math.round(width));height=Math.max(1,Math.round(height));
 if(canvas.width!==width){canvas.width=width;backingWrites++;}
 if(canvas.height!==height){canvas.height=height;backingWrites++;}
 return {width,height};
}
export function fullFieldBacking(canvas,scale=1,headroom=0){
 return resizeBacking(canvas,WORLD_WIDTH*scale,(WORLD_HEIGHT+headroom)*scale);
}
export function clearSurface(ctx){
 ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
}
export function beginWorldFrame(ctx,scale=1,headroom=0,camera=null){
 clearSurface(ctx);
 const s=scale*(camera?.zoom||1);
 ctx.setTransform(s,0,0,s,-(camera?.left||0)*s,-(camera?.top??-headroom)*s);
 return s;
}
