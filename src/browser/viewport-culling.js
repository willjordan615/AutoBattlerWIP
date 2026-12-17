// Presentation-only conservative camera culling. No simulation state is
// filtered. Keep a wide margin for oversized heads, emotes, bars and lift.
export function visibleActor(u,camera,canvas,scale=1,headroom=0,margin=180){
 if(!camera||(!camera.world&&!(camera.zoom>1))||!Number.isFinite(u.x)||!Number.isFinite(u.y))return true;
 const s=scale*camera.zoom,left=camera.left||0,top=camera.top??-headroom;
 if(!(s>0)||!Number.isFinite(canvas?.width)||!Number.isFinite(canvas?.height))return true;
 return u.x>=left-margin&&u.x<=left+canvas.width/s+margin&&u.y>=top-margin&&u.y<=top+canvas.height/s+margin;
}
