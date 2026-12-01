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
  const depth=Math.min(30,Math.max(15,o.h*.24)),dx=depth*.8,dy=depth*.45;
  for(let k=3;k>=1;k--){const spread=k*3;c.fillStyle=k===1?'rgba(18,21,20,.22)':'rgba(18,21,20,.075)';c.beginPath();c.moveTo(o.x,o.y+o.h);c.lineTo(o.x+dx+spread,o.y+o.h+dy+spread);c.lineTo(o.x+o.w+dx+spread,o.y+o.h+dy+spread);c.lineTo(o.x+o.w+dx+spread,o.y+dy);c.lineTo(o.x+o.w,o.y);c.lineTo(o.x+o.w,o.y+o.h);c.closePath();c.fill();}
 }
 c.restore();
 // Decorative frame is outside the playable area.
 c.fillStyle='#393d38';c.fillRect(0,0,720,18);c.fillRect(0,502,720,18);c.fillRect(0,18,18,484);c.fillRect(702,18,18,484);
 c.strokeStyle='#92866c';c.lineWidth=1.5;c.strokeRect(19.5,19.5,681,481);
 c.strokeStyle='#52564d';c.lineWidth=1;c.strokeRect(6.5,6.5,707,507);
 for(const o of arena?.obstacles||[]){
  c.save();c.beginPath();c.rect(o.x,o.y,o.w,o.h);c.clip();
  c.fillStyle='#252e2d';c.fillRect(o.x,o.y,o.w,o.h);
  c.fillStyle='#626760';c.fillRect(o.x+2,o.y+2,Math.max(0,o.w-4),Math.max(0,o.h-7));
  c.fillStyle='#82877b';c.fillRect(o.x+2,o.y+2,Math.max(0,o.w-4),3);
  if(detail){c.strokeStyle='rgba(40,47,42,.3)';c.lineWidth=1;c.beginPath();for(let y=o.y+24;y<o.y+o.h-6;y+=24){c.moveTo(o.x+3,y);c.lineTo(o.x+o.w-3,y)}c.stroke()}
  c.strokeStyle='#929487';c.lineWidth=1;c.strokeRect(o.x+.5,o.y+.5,Math.max(0,o.w-1),Math.max(0,o.h-1));c.restore();
 }
}

// Decorative rear wall above the logical arena; painted only into cached terrain.
export function paintRearWall(c,height=96,detail=true,drawCloth=true){
 const top=-height;
 const g=c.createLinearGradient(0,top,0,0);g.addColorStop(0,'#272c2c');g.addColorStop(1,'#41453e');
 c.fillStyle=g;c.fillRect(0,top,720,height);
 c.strokeStyle='#303632';c.lineWidth=1;
 if(detail){c.beginPath();for(let j=0;j<4;j++){const y=top+j*24;c.moveTo(0,y);c.lineTo(720,y);for(let x=-(j%2)*36;x<720;x+=72){c.moveTo(x,y);c.lineTo(x,y+24);}}c.stroke();}
 for(const x of [116,360,604]){
  c.fillStyle='#202626';c.fillRect(x-33,top+8,66,height-22);
  c.fillStyle='#4d4840';c.fillRect(x-35,top+5,70,5);
  if(drawCloth)paintBanner(c,x,top,detail,0);
 }
 c.fillStyle='#252b29';c.fillRect(0,-5,720,5);c.fillStyle='#81765d';c.fillRect(0,-5,720,1.5);
}

// Banner geometry is shared by the cached still and the animated cloth layer.
// The top remains fixed on its rail, the free lower edge moves only a few pixels.
export function paintBanner(c,x,top=-96,detail=true,sway=0){
 const y=top+10,s=sway;
 c.save();c.beginPath();c.moveTo(x-29,y);c.lineTo(x+29,y);
 c.quadraticCurveTo(x+29+s*.24,y+31,x+29+s,-19);
 c.quadraticCurveTo(x+14+s,-15,x+s,-7);
 c.quadraticCurveTo(x-14+s,-15,x-29+s,-19);
 c.quadraticCurveTo(x-29+s*.24,y+31,x-29,y);c.closePath();
 c.fillStyle='#4e5148';c.fill();c.strokeStyle='#82765b';c.lineWidth=1.4;c.stroke();
 if(detail){
  c.save();c.clip();c.fillStyle='rgba(22,26,24,.075)';
  for(const dx of [-23,13]){c.beginPath();c.moveTo(x+dx,y);c.quadraticCurveTo(x+dx+s*.4,y+35,x+dx+s,-10);c.lineTo(x+dx+6+s,-10);c.quadraticCurveTo(x+dx+5+s*.2,y+30,x+dx+6,y);c.closePath();c.fill();}
  c.restore();
  const off=s*.44;c.beginPath();c.moveTo(x+off,top+26);c.lineTo(x+10+off,top+41);c.lineTo(x+off,top+56);c.lineTo(x-10+off,top+41);c.closePath();c.strokeStyle='#77715a';c.stroke();
 }
 c.restore();
}
