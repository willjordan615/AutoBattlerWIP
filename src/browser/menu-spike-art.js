// Shared, deterministic sprite timeline for the existing periodic terrain.
// The single transparent WebP atlas is the approved steel spike animation.
const CELL=24, SRC='../../assets/art/courtyard-spike.webp?v=2026-12-10-terrain-readability-5926';
let atlas=null;
function image(){
 if(!atlas&&typeof Image!=='undefined'){
  atlas=new Image();atlas.src=new URL(SRC,import.meta.url).href;
 }
 return atlas?.complete&&atlas.naturalWidth===96&&atlas.naturalHeight===96?atlas:null;
}
export function spikeFrame(region,time,index=0,reducedMotion=false){
 const c=region.cycle;if(!c||!(c.period>0)||!(c.active>0))return 0;
 const phase=((time-(c.offset||0))%c.period+c.period)%c.period;
 if(phase>=c.active)return 0;
 if(reducedMotion)return 8;
 // Keep all art within the active interval, with very short staggered
 // emergence and retraction. The shared terrain clock decides damage.
 const lead=(index%3)*.035,tail=((index+1)%3)*.035;
 const rise=Math.min(.26,c.active*.24),fall=Math.min(.24,c.active*.24);
 const start=Math.min(lead,rise*.5),end=c.active-Math.min(tail,fall*.5);
 if(phase<start||phase>=end)return 0;
 if(phase<rise)return Math.min(7,Math.floor(8*(phase-start)/Math.max(.001,rise-start)));
 if(phase>end-fall)return Math.min(15,10+Math.floor(6*(phase-(end-fall))/fall));
 return 8;
}
export function drawMenuSpikes(ctx,region,time,reducedMotion=false){
 const art=image();if(!art)return 0;
 const {x,y,w,h}=region,size=Math.min(64,Math.min(w,h))*.38;
 let drawn=0;
 // Keep individual spikes at miniature scale; distribute additional sockets
 // across the larger circle using the same shared atlas.
 const grid=Math.min(w,h)>=128?5:3,spacing=grid===5?.19:.29;
 for(let row=0;row<grid;row++)for(let col=0;col<grid;col++){
  const dx=(col-(grid-1)/2)*spacing,dy=(row-(grid-1)/2)*spacing;
  if(Math.hypot(dx,dy)>.48)continue;
  const i=row*grid+col,frame=spikeFrame(region,time,i,reducedMotion);
  const px=x+w*(.5+dx),py=y+h*(.5+dy);
  const scale=size*(.94+.04*(i%3));
  ctx.drawImage(art,(frame%4)*CELL,Math.floor(frame/4)*CELL,CELL,CELL,px-scale/2,py-scale,scale,scale);drawn++;
 }
 return drawn;
}
