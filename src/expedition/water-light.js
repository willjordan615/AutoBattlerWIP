// Client-only river light. World-seeded, camera-independent, no sim clock,
// no offscreen surfaces, and no terrain-cache invalidation.
import {riverEdges,bankPoints,traceRiverPath} from './terrain-art.js?v=architecture6';
import {terrainHash} from './terrain-region.js?v=land1';
import {H,mapHeight} from './world.js?v=land1';

const tile=20,spacing=9,limit=72;
const groups=['#7cd4cf61','#d1f6dfbd','#b8e8d29a'];
const unit=n=>n/4294967295;
export function prepareWaterLight(world){
 const edges=riverEdges(world);
 const banks=['left','right'].map(side=>bankPoints(edges,side));
 const bridgeRows=new Set(world.bridges);
 const waterMask=typeof Path2D==='function'?new Path2D():null;
 if(waterMask)traceRiverPath(waterMask,...banks);
 return {banks,bridgeRows,waterMask,seed:world.seed,minX:Math.min(...banks[0].map(p=>p.x)),maxX:Math.max(...banks[1].map(p=>p.x))};
}
// Same monotone curve as the static terrain. Invert the y cubic by a few
// bisection steps; the resulting position is stable at any camera or LOD.
function bankAt(points,y){
 const i=Math.min(H,Math.max(0,Math.floor((y+10)/tile)));
 const a=points[i],b=points[i+1],d=(b.y-a.y)*.42;
 let lo=0,hi=1;
 for(let j=0;j<7;j++){
  const t=(lo+hi)/2,s=1-t;
  const v=s*s*s*a.y+3*s*s*t*(a.y+d)+3*s*t*t*(b.y-d)+t*t*t*b.y;
  if(v<y)lo=t;else hi=t;
 }
 const t=(lo+hi)/2;
 return a.x+(b.x-a.x)*t*t*(3-2*t);
}
function bridgeGap(field,y){
 const r=Math.floor(y/tile);
 // Art and bridge shadow extend outside the traversable bridge row.
 return field.bridgeRows.has(r)||field.bridgeRows.has(r-1)&&y-r*tile<11||
  field.bridgeRows.has(r+1)&&(r+1)*tile-y<6;
}
export function waterHighlights(field,view,seconds){
 if(!field||!Number.isFinite(seconds)||view.z<3)return [];
 const bottom=Math.min(mapHeight,view.top+view.height/view.z);
 const right=view.left+view.width/view.z;
 if(right<field.minX||view.left>field.maxX||bottom<=0||view.top>=mapHeight)return [];
 const start=Math.max(0,Math.floor((view.top-14)/spacing));
 const end=Math.min(Math.ceil(mapHeight/spacing),Math.ceil((bottom+8)/spacing));
 const marks=[],fine=view.z>=8;
 for(let i=start;i<end&&marks.length<limit;i++){
  const n=terrainHash(field.seed^0x4dd60,i);
  if(!fine&&i%2!==0)continue;
  for(let lane=0;lane<(fine?4:2)&&marks.length<limit;lane++){
   const h=terrainHash(n,lane),phase=seconds*(.16+unit(h)*.08)+unit(terrainHash(h,8));
   const p=phase-Math.floor(phase),brightness=Math.sin(p*Math.PI);
   if(brightness<.14)continue;
   const y=i*spacing+unit(terrainHash(h,2))*spacing*.7+(p-.5)*8;
   if(y<1||y>mapHeight-1||y<view.top-4||y>bottom+4||bridgeGap(field,y))continue;
   const l=bankAt(field.banks[0],y),r=bankAt(field.banks[1],y),width=r-l;
   if(width<9||r<view.left||l>right)continue;
   const edge=lane>=2,side=lane===2?-1:1;
   const fraction=lane===0?.22+.25*unit(h):.53+.25*unit(h);
   const x=edge?(side<0?l+1.9:r-1.9):l+width*fraction;
   const len=(edge?1.8+unit(h)*2.4:2.4+unit(h)*4.3)*brightness;
   // Short edge glints follow the local bank, long center glints sweep across
   // the current. Keep center marks within shallow edges and all marks clear
   // of the bridge; testable without Canvas.
   const dy=edge?len*.68:len*.11;
   const dx=edge?(bankAt(field.banks[side<0?0:1],Math.min(mapHeight,y+dy))-bankAt(field.banks[side<0?0:1],Math.max(0,y-dy)))/2:Math.min(len,(width-5)*.20);
   if(x+Math.abs(dx)+1<view.left||x-Math.abs(dx)-1>right||bridgeGap(field,y-dy)||bridgeGap(field,y+dy))continue;
   // On steep bends use the inner side of the bank rather than painting foam
   // over dry ground. Reject marks that stray from the true water silhouette.
   const valid=(xx,yy)=>xx>bankAt(field.banks[0],yy)+.55&&xx<bankAt(field.banks[1],yy)-.55;
   const thickness=(edge?.29:.48+unit(h)*.39)*brightness;
   if(!valid(x-dx-thickness,y-dy)||!valid(x+dx+thickness,y+dy)||!valid(x-thickness,y)||!valid(x+thickness,y))continue;
   const group=edge?2:h%3===0?1:0;
   marks.push({x,y,dx,dy,thickness,group});
   if(!edge&&fine&&h%4===0&&marks.length<limit){
    const xx=x+dx*.32,yy=y+1.5,ddx=dx*.47,ddy=dy*.47;
    if(!bridgeGap(field,yy-ddy)&&!bridgeGap(field,yy+ddy)&&valid(xx-ddx,yy-ddy)&&valid(xx+ddx,yy+ddy))
     marks.push({x:xx,y:yy,dx:ddx,dy:ddy,thickness:thickness*.44,group:0});
   }
  }
 }
 return marks;
}
export function paintWaterLight(g,field,view,seconds){
 const marks=waterHighlights(field,view,seconds);
 if(!marks.length)return 0;
 g.save();
 if(field.waterMask)g.clip(field.waterMask);
 else{g.beginPath();traceRiverPath(g,...field.banks);g.clip();}
 // Two tapered curves make a painted reflection, rather than a glowing dot.
 // Only three batched fills, independent of the number of visible highlights.
 for(let group=0;group<groups.length;group++){
  g.beginPath();
  for(const {x,y,dx,dy,thickness,group:kind} of marks){
   if(kind!==group)continue;
   const nx=group===2?thickness:0,ny=group===2?0:thickness;
   g.moveTo(x-dx,y-dy);
   g.bezierCurveTo(x-dx*.48+nx,y-dy*.48-ny*1.6,x+dx*.4+nx,y+dy*.4-ny*.8,x+dx,y+dy);
   g.bezierCurveTo(x+dx*.4-nx,y+dy*.4-ny*.25,x-dx*.48-nx,y-dy*.48+ny*.8,x-dx,y-dy);
   g.closePath();
  }
  g.fillStyle=groups[group];g.fill();
 }
 g.restore();
 return marks.length;
}
