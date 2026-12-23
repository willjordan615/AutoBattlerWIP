// Raster modules use native engine units; no geometry or collision changes.
export const modularReady=art=>art?.materials?.naturalWidth===576&&art?.walls?.naturalWidth===512;
export const constructionReady=image=>image?.naturalWidth===640;
const material=style=>['vault','chapel'].includes(style)?2:['court','breach'].includes(style)?0:1;
const floor=style=>material(style)===0?1:material(style)===1?0:2;
const roof=style=>['loom','croft'].includes(style)?4:['vault','chapel'].includes(style)?5:3;
const swatch=i=>[i%3*192,Math.floor(i/3)*192,192,192];
function tile(g,image,[sx,sy,sw,sh],x,y,w,h,tw,th){
 for(let dy=0;dy<h;dy+=th)for(let dx=0;dx<w;dx+=tw){
  const dw=Math.min(tw,w-dx),dh=Math.min(th,h-dy);
  g.drawImage(image,sx,sy,sw*dw/tw,sh*dh/th,x+dx,y+dy,dw,dh);
 }
}
export function tileFloor(g,art,style,x,y,w,h){
 tile(g,art.materials,swatch(floor(style)),x,y,w,h,150,150);
}
export function tileRoof(g,art,style,x,y,w,h){
 tile(g,art.materials,swatch(roof(style)),x,y,w,h,150,150);
 const ridge=y+h*.46;
 g.fillStyle='#21172647';g.fillRect(x,ridge,w,h*.54);
 g.fillStyle='#f6dca12b';g.fillRect(x,y,w,h*.46);
}
export const rearWall=({y,w,h})=>y<=-164&&w>h;
export function paintModularWall(g,{x,y,w,h},style,art){
 const sy=material(style)*256;
 if(w>=h){
  const rear=rearWall({y,w,h}),rise=rear?10:25;
  tile(g,art.walls,[0,sy+(rear?0:72),256,rear?64:96],x,y-rise,w,h+rise,Math.max(90,h*4),h+rise);
 }else{
  // Side faces repeat along the true footprint instead of bridging door gaps.
  tile(g,art.walls,[264,sy,80,240],x,y,w,h,w,Math.max(80,w*4));
 }
}
export function paintJamb(g,art,style,x,y,size){
 g.drawImage(art.walls,356,material(style)*256,96,96,x-size/2,y-size,size,size);
}
export function constructionStamp(g,image,index,x,y,w,h=w){
 g.drawImage(image,index%4*160,Math.floor(index/4)*160,160,160,x,y,w,h);
}
