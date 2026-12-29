import {arcade} from "./browser/courtyard-stone.js";
import {obstacleProjection} from './browser/obstacle-art.js?v=2026-12-20-population-rate-6122';
// Original, low-contrast tactical surface. Cached by standee-renderer, no simulation RNG.
// Keep all visual boundaries aligned to their existing logical footprints.
export function paintCourtyard(c,arena,detail=true){
 c.fillStyle='#252b2c';c.fillRect(0,0,720,520);
 c.save();c.beginPath();c.rect(20,20,680,480);c.clip();
 const floor=c.createLinearGradient(20,20,700,500);floor.addColorStop(0,'#484d49');floor.addColorStop(1,'#3e4543');c.fillStyle=floor;c.fillRect(20,20,680,480);
 if(detail){
  c.strokeStyle='rgba(22,29,28,.22)';c.lineWidth=1;c.beginPath();
  for(let j=0;j<8;j++){const y=20+j*60;c.moveTo(20,y);c.lineTo(700,y);for(let x=20-(j%2)*40;x<700;x+=80){c.moveTo(x,y);c.lineTo(x,y+60)}}
  c.stroke();
  c.strokeStyle='rgba(192,176,132,.09)';c.lineWidth=1.5;for(const r of [79,86]){c.beginPath();c.arc(360,260,r,0,Math.PI*2);c.stroke()}
 }
 // Static directional obstacle shadows share the miniatures' lower-right light direction.
 for(const o of arena?.obstacles||[]){
  const {height,rise}=obstacleProjection(o),depth=Math.max(rise,Math.min(24,height*.42)),dx=depth*.85,dy=depth*.50;
  for(let k=3;k>=1;k--){const spread=k*3;c.fillStyle=k===1?'rgba(18,21,20,.22)':'rgba(18,21,20,.075)';c.beginPath();c.moveTo(o.x,o.y+o.h);c.lineTo(o.x+dx+spread,o.y+o.h+dy+spread);c.lineTo(o.x+o.w+dx+spread,o.y+o.h+dy+spread);c.lineTo(o.x+o.w+dx+spread,o.y+dy);c.lineTo(o.x+o.w,o.y);c.lineTo(o.x+o.w,o.y+o.h);c.closePath();c.fill();}
 }
 c.restore();
 // Decorative frame is outside the playable area.
 c.fillStyle='#393d38';c.fillRect(0,0,720,18);c.fillRect(0,502,720,18);c.fillRect(0,18,18,484);c.fillRect(702,18,18,484);
 c.strokeStyle='#92866c';c.lineWidth=1.5;c.strokeRect(19.5,19.5,681,481);
 c.strokeStyle='#52564d';c.lineWidth=1;c.strokeRect(6.5,6.5,707,507);

}

// Decorative rear wall above the logical arena; painted only into cached terrain.
export function paintRearWall(c,height=96,detail=true,drawCloth=true,stone=null){
 const top=-height;
 const g=c.createLinearGradient(0,top,0,0);g.addColorStop(0,'#272c2c');g.addColorStop(1,'#41453e');
 c.fillStyle=g;c.fillRect(0,top,720,height);
 c.strokeStyle='#303632';c.lineWidth=1;
 if(stone)arcade(c,stone,height);else if(detail){c.beginPath();for(let j=0;j<4;j++){const y=top+j*height/4;c.moveTo(0,y);c.lineTo(720,y);for(let x=-(j%2)*36;x<720;x+=72){c.moveTo(x,y);c.lineTo(x,y+height/4);}}c.stroke();}
 for(const x of [116,360,604]){
  const shadow=c.createRadialGradient(x,top+height*.51,8,x,top+height*.51,49);
  shadow.addColorStop(0,'rgba(16,22,20,.25)');shadow.addColorStop(.60,'rgba(16,22,20,.14)');shadow.addColorStop(1,'rgba(16,22,20,0)');
  c.fillStyle=shadow;c.fillRect(x-49,top+3,98,height-6);
  c.fillStyle='#4d4840';c.fillRect(x-35,top+5,70,5);
  if(drawCloth)paintBanner(c,x,top,detail,0);
 }
 c.fillStyle='#252b29';c.fillRect(0,-5,720,5);c.fillStyle='#81765d';c.fillRect(0,-5,720,1.5);
}

// Hanging cloth is pinned across its entire top edge. A slow travelling wave
// gains amplitude towards the free hem; horizontal positions move out of phase.
export function clothPoint(u,v,pose={}){
 const strength=Number.isFinite(pose.strength)?Math.max(0,Math.min(1,pose.strength)):0;
 const phase=Number.isFinite(pose.phase)?pose.phase:0;
 const weight=v*v,phaseAt=phase-v*4.3+u*1.6;
 return {x:29*u+strength*weight*(3.3*Math.sin(phaseAt)+1.4*Math.sin(phase*1.61-v*6.2-u*1.9)),
  y:v*72+v*v*(7*(1-u*u))+strength*weight*(2.1*Math.sin(phaseAt+.8)+.7*u*Math.cos(phase-v*3))};
}
export function paintBanner(c,x,top=-96,detail=true,pose={}){
 const y=top+10,point=(u,v)=>{const p=clothPoint(u,v,pose);return [x+p.x,y+p.y];};
 // Quadratic interpolation keeps the silhouette and fold lines smooth without
 // simulating cloth physics or allocating a mesh every frame.
 const move=(u,v)=>c.moveTo(...point(u,v));
 const curve=(u,v0,v1)=>{const a=point(u,v0),m=point(u,(v0+v1)/2),b=point(u,v1);c.quadraticCurveTo(2*m[0]-(a[0]+b[0])/2,2*m[1]-(a[1]+b[1])/2,...b);};
 const hem=(u0,u1)=>{const a=point(u0,1),m=point((u0+u1)/2,1),b=point(u1,1);c.quadraticCurveTo(2*m[0]-(a[0]+b[0])/2,2*m[1]-(a[1]+b[1])/2,...b);};
 const fold=u=>{c.beginPath();move(u,0);for(let j=0;j<4;j++)curve(u,j/4,(j+1)/4);};
 c.save();c.beginPath();move(-1,0);c.lineTo(...point(1,0));
 for(let j=0;j<4;j++)curve(1,j/4,(j+1)/4);
 hem(1,0);hem(0,-1);
 for(let j=4;j>0;j--)curve(-1,j/4,(j-1)/4);
 c.closePath();
 const cloth=c.createLinearGradient(x,y,x,y+79);
 cloth.addColorStop(0,'#55584d');cloth.addColorStop(.48,'#51544a');cloth.addColorStop(1,'#4a4e45');
 c.fillStyle=cloth;c.fill();
 if(detail){
  c.save();c.clip();c.lineCap='round';c.lineJoin='round';
  // Broad, feathered low-opacity strokes rather than hard-edged polygons.
  for(const u of [-.71,.15,.72]){
   fold(u);for(const [width,alpha] of [[15,.018],[11,.018],[7,.022],[3,.022]]){
    c.strokeStyle='rgba(18,24,21,'+alpha+')';c.lineWidth=width;c.stroke();
   }
   fold(u+.13);for(const [width,alpha] of [[8,.016],[4,.024]]){
    c.strokeStyle='rgba(200,190,150,'+alpha+')';c.lineWidth=width;c.stroke();
   }
  }
  // The woven emblem follows the surface rather than sliding rigidly.
  c.beginPath();move(0,.23);c.lineTo(...point(.32,.43));c.lineTo(...point(0,.63));c.lineTo(...point(-.32,.43));c.closePath();c.strokeStyle='#77715a';c.lineWidth=1.15;c.stroke();
  c.restore();
 }
 // Rebuild the hem and outline after clipping/fold strokes replaced the path.
 c.beginPath();move(-1,0);c.lineTo(...point(1,0));for(let j=0;j<4;j++)curve(1,j/4,(j+1)/4);
 hem(1,0);hem(0,-1);for(let j=4;j>0;j--)curve(-1,j/4,(j-1)/4);
 c.closePath();c.strokeStyle='#82765b';c.lineWidth=1.25;c.stroke();
 c.restore();
}
