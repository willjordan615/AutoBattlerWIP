import {mapWidth,mapHeight} from './world.js?v=expansion1';
// Use the available screen shape, with a bounded backing store on phones.
export function fieldSize(width,height){
 const ratio=width/height;
 const w=Math.min(720,1440*ratio);
 return {width:Math.round(w),height:Math.round(w/ratio)};
}
export function cameraBounds(width,height,z,scale,lead){
 const w=width*scale/z,h=height*scale/z;
 return {width:w,height:h,
  left:Math.max(0,Math.min(mapWidth*scale-w,lead.x-w/2)),
  top:Math.max(0,Math.min(mapHeight*scale-h,lead.y-h*.5625))};
}
// The tactical sheet overlays the world. Input uses the very same projection.
export function mapFrame(width,height,hudBottom,footerTop,railLeft){
 const side=railLeft>0;
 const top=side?0:hudBottom,bottom=side?height:footerTop;
 const available=side?railLeft:width;
 const zoom=Math.max(.001,Math.min((available-8)/mapWidth,(bottom-top-8)/mapHeight));
 return {x:(available-mapWidth*zoom)/2,y:(top+bottom-mapHeight*zoom)/2,zoom};
}
export function mapPoint(frame,x,y){
 return {x:(x-frame.x)/frame.zoom,y:(y-frame.y)/frame.zoom};
}
