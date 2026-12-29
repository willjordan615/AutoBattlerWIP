import {obstacleProjection} from './obstacle-art.js?v=2026-12-20-population-rate-6122';

// Baked into the terrain cache. Keep the playable rectangle and wall lights independent.
export function paintGroundLight(c,arena){
 c.save();
 c.beginPath();c.rect(20,20,680,480);c.clip();
 const light=c.createLinearGradient(20,20,700,500);
 light.addColorStop(0,'rgba(255,220,158,.09)');
 light.addColorStop(.48,'rgba(35,29,46,0)');
 light.addColorStop(1,'rgba(19,20,42,.17)');
 c.fillStyle=light;c.fillRect(20,20,680,480);
 // Inner lip and the deeper band beneath the rear wall.
 for(const width of [24,12,5]){
  c.lineWidth=width;c.strokeStyle='rgba(23,18,31,.10)';
  c.strokeRect(20,20,680,480);
 }
 const sill=c.createLinearGradient(0,20,0,56);
 sill.addColorStop(0,'rgba(21,15,31,.26)');
 sill.addColorStop(1,'rgba(21,15,31,0)');
 c.fillStyle=sill;c.fillRect(20,20,680,36);
 for(const o of arena?.obstacles||[]){
  const {height,rise}=obstacleProjection(o);
  const length=Math.max(rise,Math.min(22,height*.4));
  const right=o.x+o.w,bottom=o.y+o.h;
  for(const scale of [1.25,1,.75,.23]){
   const dx=length*scale,dy=dx*.62;
   c.fillStyle=scale<.3?'rgba(19,14,28,.31)':'rgba(24,18,32,.115)';
   c.beginPath();c.moveTo(o.x,bottom);
   c.lineTo(o.x+dx,bottom+dy);
   c.lineTo(right+dx,bottom+dy);
   c.lineTo(right+dx,o.y+dy);
   c.lineTo(right,o.y);c.lineTo(right,bottom);c.closePath();c.fill();
  }
 }
 c.restore();
}
