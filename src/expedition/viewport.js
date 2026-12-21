// Use the available screen shape, with a bounded backing store on phones.
export function fieldSize(width,height){
 const ratio=width/height;
 const w=Math.min(720,1440*ratio);
 return {width:Math.round(w),height:Math.round(w/ratio)};
}
export function cameraBounds(width,height,z,scale,lead){
 const w=width*scale/z,h=height*scale/z;
 return {width:w,height:h,
  left:Math.max(0,Math.min(720*scale-w,lead.x-w/2)),
  top:Math.max(0,Math.min(960*scale-h,lead.y-h*.5625))};
}
