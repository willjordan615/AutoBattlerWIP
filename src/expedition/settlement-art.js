// Static country materials; baked into the original background on world load.
const center=(id,width)=>({x:(id%width+.5)*20,y:(Math.floor(id/width)+.5)*20});
function roadPath(g,points){
 g.beginPath();g.moveTo(points[0].x,points[0].y);
 for(let i=1;i<points.length-1;i++){
  const a=points[i],b=points[i+1];
  g.quadraticCurveTo(a.x,a.y,(a.x+b.x)/2,(a.y+b.y)/2);
 }
 const last=points.at(-1);g.lineTo(last.x,last.y);
}
export function paintRoads(g,w,width){
 g.save();g.lineCap=g.lineJoin='round';
 const paths=(w.roads??[]).map(r=>{
  const points=r.ids.map(id=>{
   const p=center(id,width);
   if(w.bridges.has(Math.floor(id/width)))return p;
   const hash=Math.imul(id^w.seed,0x45d9f3b)>>>0;
   return {x:p.x+((hash&255)/255-.5)*3.2,y:p.y+(((hash>>>8)&255)/255-.5)*3.2};
  });
  if(r.door){
   const a=center(r.door.id,width),b=center(r.door.lot,width);
   points.unshift({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  }
  return {points,wide:r.kind==='road'};
 }).filter(r=>r.points.length>1);
 // Paint edges first so junctions blend instead of stacking dark outlines.
 for(const pass of [0,1])for(const {points,wide} of paths){
  roadPath(g,points);
  g.lineWidth=(wide?[10.6,8.4]:[6.4,4.5])[pass];
  g.strokeStyle=['#9c8a57','#b29a68'][pass];g.stroke();
 }
 // Small, uneven scuffs and verge fragments break up the smooth cart track.
 // Sample along straight sections only; turns and junctions remain readable.
 let seed=(w.seed^0x3be41)>>>0;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(const {points,wide} of paths)for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
  if(!len)continue;
  // Stay close to the exact painted centerline at corners.
  const t=.42+rand()*.15,side=(rand()-.5)*(wide?3:1.5);
  const x=a.x+dx*t-dy/len*side,y=a.y+dy*t+dx/len*side;
  if(rand()<.35)continue;
  oval(g,x,y,wide?1.5+rand():.8,.45+rand()*.4,rand()<.5?'#c0a876':'#a28c60');
 }
 g.restore();
}
function oval(g,x,y,rx,ry,color){
 g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill();
}
function face(g,points,color){
 g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
 g.fillStyle=color;g.fill();g.strokeStyle='#443c2b';g.lineWidth=.6;g.stroke();
}
export function paintSettlementLot(g,p,width){
 const {x,y}=center(p.id,width);
 g.save();g.translate(x,y);
 // The planted bed or broken foundation occupies the entire solid lot.
 oval(g,0,3,9.8,7.8,'#5a6a37');
 oval(g,-.5,1,9.3,8.7,p.settlement==='grave'?'#8b895f':'#98804b');
 if(p.settlement==='orchard'){
  oval(g,0,0,8.4,7.2,'#705c39');
  oval(g,1,1,6.8,5.8,'#8b7046');
  // The tree itself is still depth-sorted as a normal woodland sprite.
 }else if(p.settlement==='garden'){
  for(const dx of [-5,0,5])for(const dy of [-5,0,5]){
   oval(g,dx,dy,2.6,1.9,'#456737');oval(g,dx-.5,dy-.7,1.8,1.2,'#8aab4c');
  }
  for(const dy of [-8,8]){
   face(g,[[-9,dy-3],[9,dy-3],[9,dy-1],[-9,dy-1]],'#ae8046');
   for(const dx of [-9,0,9])face(g,[[dx-1,dy+1],[dx-1,dy-5],[dx,dy-6],[dx+1,dy-5],[dx+1,dy+1]],'#be9153');
  }
  for(const dx of [-9,9])face(g,[[dx-1,-8],[dx+1,-8],[dx+1,8],[dx-1,8]],'#91683d');
 }else if(p.settlement==='grave'){
  for(const [dx,dy] of [[-4,-3],[4,3]]){
   oval(g,dx,dy+3,3.6,4.9,'#6c6a4d');
   face(g,[[dx-2.6,dy+1],[dx-2.6,dy-4],[dx-1.5,dy-6],[dx+1.4,dy-6],[dx+2.5,dy-4],[dx+2.5,dy+1]],'#b0afa0');
   face(g,[[dx+1.5,dy-6],[dx+3.2,dy-4.6],[dx+3.2,dy+1],[dx+2.5,dy+1],[dx+2.5,dy-4]],'#777970');
  }
 }else{
  for(const [dx,dy,h] of [[-5,-3,5],[2,-3,6],[5,4,4],[-4,4,3]]){
   face(g,[[dx-4,dy-h],[dx+2,dy-h-1],[dx+4,dy-h+1],[dx+4,dy+2],[dx-4,dy+2]],'#838177');
   face(g,[[dx-4,dy-h],[dx+2,dy-h-1],[dx+4,dy-h+1],[dx-2,dy-h+2]],'#b0a894');
   oval(g,dx+1,dy-h+1,2.8,1.2,'#729147');
  }
 }
 g.restore();
}
