// Invert the same backing-store projection used for each rendered view.
export function fieldPoint(x,y,rect,canvas,sheet,live){
 if(!rect.width||!rect.height||!sheet)return null;
 const px=(x-rect.left)*canvas.width/rect.width,py=(y-rect.top)*canvas.height/rect.height;
 if(live)return {x:live.left+px/live.z,y:live.top+py/live.z};
 return {x:(px-sheet.x)/sheet.zoom,y:(py-sheet.y)/sheet.zoom};
}
export function screenPoint(point,live){
 return {x:(point.x-live.left)*live.z,y:(point.y-live.top)*live.z};
}
