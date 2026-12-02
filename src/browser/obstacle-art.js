// Raised courtyard obstacles. Projection is cosmetic; base rect is authoritative.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function obstacleStyle(o,seed=0){
 const ratio=Math.max(o.w,o.h)/Math.max(1,Math.min(o.w,o.h));
 let h=(Number(seed)^Math.imul(o.x|0,73856093)^Math.imul(o.y|0,19349663)^Math.imul(o.w|0,83492791)^Math.imul(o.h|0,2654435761))|0;
 h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);const t=((h^(h>>>16))>>>0)/4294967296;
 return t<(ratio>=1.65?.78:.25)?'wall':'masonry';
}
export function obstacleProjection(o){
 // Compress the visible cap without expanding the painted silhouette or ground footprint.
 const rise=clamp(Math.min(o.w,o.h)*.27,8,14),side=0;
 const height=(o.h+rise)*.72,capDepth=o.h+rise-height;
 return {height,capDepth,rise,side,depth:o.y+o.h,x:o.x-side-2,y:o.y-rise-2,w:o.w+side+4,h:o.h+rise+4};
}
function face(c,points,fill,stroke='#353b37'){
 c.beginPath();for(let i=0;i<points.length;i++){const [x,y]=points[i];if(i)c.lineTo(x,y);else c.moveTo(x,y);}c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=1.1;c.stroke();
}
export function paintObstacle(c,o,style='wall',detail=true){
 const {height:H,capDepth:D,rise:R,side:S}=obstacleProjection(o),{x,y,w,h}=o,b=y+h,X=x+w,tx=x-S,ty=y-R,TX=X-S,TB=ty+D;
 c.save();
 // A narrow contact edge marks the true base, not an expanded collision area.
 c.fillStyle='#292f2c';c.fillRect(x,y,w,h);
 const front=c.createLinearGradient(0,TB,0,b);front.addColorStop(0,'#656d60');front.addColorStop(.38,'#5b6257');front.addColorStop(1,'#4b5449');
 face(c,[[tx,TB],[TX,TB],[X,b],[x,b]],front);
 const top=c.createLinearGradient(tx,ty,TX,TB);top.addColorStop(0,'#919588');top.addColorStop(1,'#6f776a');
 face(c,[[tx,ty],[TX,ty],[TX,TB],[tx,TB]],top,'#4d554b');
 c.strokeStyle='#a6aa96';c.lineWidth=1.5;c.beginPath();c.moveTo(tx+1,TB-1);c.lineTo(tx+1,ty+1);c.lineTo(TX-1,ty+1);c.stroke();
 c.strokeStyle='#353d36';c.lineWidth=1.2;c.beginPath();c.moveTo(tx+1,TB);c.lineTo(TX,TB);c.stroke();
 if(detail){
  // Broad fitted courses for walls; staggered individual blocks for masonry.
  const course=style==='wall'?Math.max(12,Math.round(D/2)):12;
  c.save();c.beginPath();c.rect(tx+1,ty+1,w-2,Math.max(0,D-2));c.clip();
  for(let row=0,yy=ty+course;yy<TB;row++,yy+=course){
   c.strokeStyle='rgba(39,45,38,.44)';c.lineWidth=1.1;c.beginPath();c.moveTo(tx,yy);c.lineTo(TX,yy);c.stroke();
   c.strokeStyle='rgba(215,217,187,.15)';c.beginPath();c.moveTo(tx,yy+1.5);c.lineTo(TX,yy+1.5);c.stroke();
  }
  if(style==='masonry'){for(let row=0,yy=ty;yy<TB;row++,yy+=course){for(let xx=tx+((row%2)*13)+13;xx<TX;xx+=26){c.strokeStyle='rgba(40,47,39,.37)';c.beginPath();c.moveTo(xx,yy);c.lineTo(xx,Math.min(TB,yy+course));c.stroke();}}}
  c.restore();
  c.save();c.beginPath();c.moveTo(tx,TB);c.lineTo(TX,TB);c.lineTo(X,b);c.lineTo(x,b);c.closePath();c.clip();
  const rows=Math.max(1,Math.min(6,Math.ceil(H/(style==='wall'?24:15))));
  for(let j=1;j<rows;j++){const t=j/rows,yy=TB+H*t;c.strokeStyle='rgba(25,33,27,.52)';c.beginPath();c.moveTo(tx+S*t,yy);c.lineTo(TX+S*t,yy);c.stroke();}
  if(style==='masonry')for(let j=0;j<rows;j++){const lo=j/rows,hi=(j+1)/rows;for(let dx=12+(j%2)*9;dx<w;dx+=19){c.strokeStyle='rgba(30,36,30,.48)';c.beginPath();c.moveTo(tx+dx+S*lo,TB+H*lo);c.lineTo(tx+dx+S*hi,TB+H*hi);c.stroke();}}
  c.restore();
  // Narrow cap edge gives the same overhead-light treatment as the rear wall.
  c.strokeStyle='rgba(206,207,181,.32)';c.lineWidth=1;c.beginPath();c.moveTo(tx+1,TB-2);c.lineTo(TX-1,TB-2);c.stroke();
 }
 c.restore();
}
