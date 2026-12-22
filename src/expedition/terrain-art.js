// Cosmetic material palette and seeded country ground. Never feeds navigation.
import {W,H,mapWidth,mapHeight,randomStream,open,col,row} from './world.js?v=risk1';

const tile=20;
export const terrainPalette=Object.freeze({grass:'#788d3e',shade:'#627c38',light:'#899c47',
 earth:'#a88b55',bank:'#856844',water:'#267d82',shallow:'#4b9c96',deep:'#236c77'});
const xOf=id=>col(id)*tile+10,yOf=id=>row(id)*tile+10;
function fill(g,color){g.fillStyle=color;g.fill();}
function oval(g,x,y,rx,ry,color){
 g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);fill(g,color);
}
// An irregular organic silhouette: deterministic, bounded and no tiled edges.
function patch(g,x,y,rx,ry,rand,color){
 const p=Array.from({length:8},(_,i)=>{
  const a=i*Math.PI/4,r=.76+rand()*.24;
  return {x:x+Math.cos(a)*rx*r,y:y+Math.sin(a)*ry*r};
 });
 g.beginPath();g.moveTo((p[7].x+p[0].x)/2,(p[7].y+p[0].y)/2);
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length];
  g.quadraticCurveTo(a.x,a.y,(a.x+b.x)/2,(a.y+b.y)/2);
 }
 g.closePath();fill(g,color);
}

// Derive the banks from the authoritative water cells, not the centerline.
// Every row stays aligned with its real water cells; curves are cosmetic.
export function riverEdges(w){
 const edges=Array.from({length:H},()=>({left:Infinity,right:-Infinity}));
 for(const id of w.water){
  const r=edges[row(id)];
  r.left=Math.min(r.left,col(id)*tile);r.right=Math.max(r.right,(col(id)+1)*tile);
 }
 return edges;
}
// Convert the staircase contour to short rounded corners (max 5 world units
// away from a real cell edge). Subtle insets on long banks break up straight runs.
export function bankPoints(edges,side){
 const points=[{x:edges[0][side],y:0}];
 for(let r=0;r<edges.length;r++){
  const x=edges[r][side],next=edges[r+1]?.[side]??x,y=(r+1)*tile;
  // Meander gently along long uninterrupted edges, without moving the bank
  // far enough to put traversable tile centers underwater.
  if(r>0&&edges[r-1][side]===x&&next===x)
   points.push({x:x+Math.sin(r*.83+(side==='left'?0:2))*2,y:y-10});
  if(next!==x){points.push({x,y},{x:next,y});}
 }
 points.push({x:edges.at(-1)[side],y:mapHeight});
 return points;
}
function trace(g,points){
 const p=points;
 g.beginPath();
 for(let i=0;i<p.length;i++){
  const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length];
  const before=Math.min(5,Math.hypot(b.x-a.x,b.y-a.y)*.45);
  const after=Math.min(5,Math.hypot(c.x-b.x,c.y-b.y)*.45);
  const toward=(t,d)=>{const n=Math.hypot(t.x-b.x,t.y-b.y)||1;return [b.x+(t.x-b.x)*d/n,b.y+(t.y-b.y)*d/n];};
  const start=toward(a,before),end=toward(c,after);
  if(i===0)g.moveTo(...start);else g.lineTo(...start);
  g.quadraticCurveTo(b.x,b.y,...end);
 }
 g.closePath();
}
function drawRiver(g,w,rand){
 const edges=riverEdges(w),bank=[...bankPoints(edges,'left'),...bankPoints(edges,'right').reverse()];
 const path=()=>trace(g,bank);
 g.lineJoin=g.lineCap='round';
 // Earth and shallow rim visually separate traversable ground from water.
 for(const [width,color] of [[9,'#a58a56'],[4.5,terrainPalette.bank]]){
  path();g.lineWidth=width;g.strokeStyle=color;g.stroke();
 }
 path();fill(g,terrainPalette.water);
 g.save();path();g.clip();
 // Keep all decorative water inside the actual bank contour.
 for(let r=0;r<H;r++){
  const {left,right}=edges[r],y=r*tile+10,width=right-left;
  const cx=(left+right)/2;
  patch(g,cx+(rand()-.5)*width*.45,y,width*.44,18,rand,r%3?'#2b8589':'#256f7a');
  if(r%2===0){
   for(const x of [left+4,right-4])patch(g,x,y,3.8,11,rand,terrainPalette.shallow);
  }
  if(rand()<.48){
   const x=left+width*(.2+rand()*.55);
   g.beginPath();g.moveTo(x-4,y+2);g.quadraticCurveTo(x,y-1,x+4,y-2);
   g.strokeStyle='#a3d8c57d';g.lineWidth=.8;g.stroke();
  }
 }
 g.restore();
 // Ground reeds and pebbles stay small and never read as collision obstacles.
 for(let r=1;r<H-1;r++){
  if(w.bridges.has(r-1)||w.bridges.has(r)||w.bridges.has(r+1)||rand()>.45)continue;
  const side=rand()<.5?-1:1,x=(side<0?edges[r].left:edges[r].right)+side*3.4,y=r*tile+10;
  if(!open(w,r*W+Math.floor(x/tile)))continue;
  oval(g,x,y+1,2.5,1,'#4c542d50');
  if(rand()<.5){
   g.beginPath();g.moveTo(x-1.6,y+1);g.quadraticCurveTo(x-2,y-2,x-2.6,y-3);
   g.moveTo(x,y+1);g.quadraticCurveTo(x+.2,y-3,x+1.2,y-4.5);
   g.moveTo(x+.8,y+1);g.quadraticCurveTo(x+2,y-1,x+3,y-2);
   g.strokeStyle='#536b32';g.lineWidth=1.1;g.stroke();
  }else oval(g,x,y,1.8,1.1,'#817c65');
 }
 for(const r of w.bridges)drawBridge(g,w,r);
}
function drawBridge(g,w,r){
 const x=w.river[r]*tile-10,y=r*tile-1;
 // The walkable 20-unit lane is unbroken; posts lie outside that row.
 oval(g,x+31,y+15,32,13,'#283d3040');
 g.fillStyle='#503725';g.beginPath();g.roundRect(x,y,60,22,2);g.fill();
 const boards=['#b97c40','#c68b4b','#b78044','#d09952','#bc8246','#c18a4d'];
 for(let i=0;i<6;i++){
  const bx=x+i*10+1;
  g.fillStyle=boards[i];g.beginPath();g.roundRect(bx,y+1,8.5,20,1);g.fill();
  g.fillStyle='#e6b479';g.fillRect(bx+1,y+2,6.5,1);
  g.strokeStyle='#794b2b80';g.lineWidth=.45;
  g.beginPath();g.moveTo(bx+2,y+8+i%3);g.quadraticCurveTo(bx+4,y+12,bx+3,y+17);g.stroke();
 }
 for(const px of [x+1,x+55])for(const py of [y-2,y+19]){
  g.fillStyle='#513923';g.beginPath();g.roundRect(px,py,4,5,1);g.fill();
  g.fillStyle='#ca9957';g.fillRect(px+.7,py+.6,2.6,2.1);
 }
}
export function paintTerrain(g,w,{detail=false}={}){
 const rand=randomStream(w.seed^0x7a19ce);
 g.fillStyle=terrainPalette.grass;g.fillRect(0,0,mapWidth,mapHeight);
 // Broad, overlapping low-contrast swaths. Nothing repeats on the game grid.
 for(let i=0;i<290;i++){
  patch(g,rand()*mapWidth,rand()*mapHeight,30+rand()*105,22+rand()*75,rand,
   ['#849747','#6e853e','#7d9041','#72883a'][i%4]);
 }
 for(const s of w.sites.filter(s=>s.kind==='poi')){
  const color=({1:'#597b38',4:'#879449',5:'#9a9249',6:'#777956',7:'#6b8244'})[s.sprite];
  if(!color)continue;
  for(let i=0;i<10;i++){
   const a=rand()*Math.PI*2,d=rand()*65;
   patch(g,xOf(s.id)+Math.cos(a)*d,yOf(s.id)+Math.sin(a)*d,22+rand()*49,18+rand()*38,rand,color);
  }
 }
 // Ground contact is baked, not rendered for every actor or frame.
 for(const p of w.props){
  if(p.story)continue;
  const x=xOf(p.id),y=yOf(p.id)+6,s=p.size*12;
  patch(g,x,y,s*.48,s*.20,rand,p.sprite<=2?'#64783a':'#93824f');
  oval(g,x+s*.10,y+s*.035,s*.43,s*.14,'#303a2447');
 }
 for(const s of [...w.sites,...w.cottages]){
  const x=xOf(s.id),y=yOf(s.id)-(w.blocked.has(s.id-W)?13:9),size=s.kind==='start'?15:28;
  patch(g,x,y,size*.52,size*.28,rand,'#968354');
  oval(g,x+size*.1,y,size*.4,size*.17,'#403a2945');
 }
 for(const f of w.fields){
  patch(g,f.x+f.w/2,f.y+f.h/2,f.w*.55,f.h*.57,rand,'#a28843');
  if(!detail)continue;
  for(let i=0;i<4;i++){
   const y=f.y+5+i*10;
   g.beginPath();g.moveTo(f.x+2,y);g.quadraticCurveTo(f.x+f.w*.5,y+Math.sin(i+1)*4,f.x+f.w-2,y+1);
   g.lineWidth=1.2;g.strokeStyle='#80652f56';g.stroke();
  }
 }
 if(detail){
  // Light tufts are static, not thousands of per-frame strokes.
  for(let id=0;id<W*H;id++){
   if(!open(w,id)||w.water.has(id)||rand()<.38)continue;
   const x=xOf(id)+(rand()-.5)*16,y=yOf(id)+(rand()-.5)*16;
   g.beginPath();g.moveTo(x-.95,y-.9);g.quadraticCurveTo(x-.1,y-.8,x,y);
   g.moveTo(x,y);g.quadraticCurveTo(x+.25,y-1.1,x+.9,y-1.45);
   g.lineWidth=.45;g.lineCap='round';g.strokeStyle='#526f3599';g.stroke();
   if(rand()<.08)oval(g,x+.7,y-1.5,.35,.35,'#d9cd88');
  }
 }
 drawRiver(g,w,rand);
}
