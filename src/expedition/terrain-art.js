import {paintRoads,paintSettlementLot} from "./settlement-art.js?v=discoveries1";
// Cosmetic material palette and seeded country ground. Never feeds navigation.
import {W,H,mapWidth,mapHeight,randomStream,open,col,row} from './world.js?v=discoveries1';

const tile=20;
export const terrainPalette=Object.freeze({grass:'#7c9044',shade:'#627c38',light:'#899c47',
 earth:'#a88b55',bank:'#856844',water:'#267d82',shallow:'#4b9c96',deep:'#236c77'});
const xOf=id=>col(id)*tile+10,yOf=id=>row(id)*tile+10;
function fill(g,color){g.fillStyle=color;g.fill();}
function oval(g,x,y,rx,ry,color){
 g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);fill(g,color);
}
// An irregular organic silhouette: deterministic, bounded and no tiled edges.
function patch(g,x,y,rx,ry,rand,color){
 const p=Array.from({length:12},(_,i)=>{
  const a=i*Math.PI/6+(rand()-.5)*.14,r=.64+rand()*.36;
  return {x:x+Math.cos(a)*rx*r,y:y+Math.sin(a)*ry*r};
 });
 g.beginPath();const last=p.at(-1);g.moveTo((last.x+p[0].x)/2,(last.y+p[0].y)/2);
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
// Interpolate through row centers, instead of rounding each stair corner.
// Keep row centers aligned with the water grid and keep the bridge row flat.
export function bankPoints(edges,side){
 const points=[{x:edges[0][side],y:0}];
 for(let r=0;r<edges.length;r++){
  const x=edges[r][side],steady=r>0&&edges[r-1][side]===x&&edges[r+1]?.[side]===x;
  points.push({x:x+(steady?Math.sin(r*.83+(side==='left'?0:2))*1.6:0),y:r*tile+10});
 }
 points.push({x:edges.at(-1)[side],y:mapHeight});
 return points;
}
// Vertically monotone cubic interpolation. No horizontal ledges or overshoot.
function traceLine(g,points,move=true){
 const [first,...rest]=points;
 if(move)g.moveTo(first.x,first.y);else g.lineTo(first.x,first.y);
 let a=first;
 for(const b of rest){
  const d=(b.y-a.y)*.42;
  g.bezierCurveTo(a.x,a.y+d,b.x,b.y-d,b.x,b.y);a=b;
 }
}
function trace(g,left,right){
 g.beginPath();traceLine(g,left);traceLine(g,[...right].reverse(),false);g.closePath();
}
function drawRiver(g,w,rand){
 const edges=riverEdges(w),left=bankPoints(edges,'left'),right=bankPoints(edges,'right');
 const path=()=>trace(g,left,right);
 g.lineJoin=g.lineCap='round';
 // The broad damp-earth rim signals that the bank is an approximate visual
 // boundary, not a new route around the authoritative tile obstacles.
 for(const [width,color] of [[12,'#9a905b'],[7,terrainPalette.bank]]){
  path();g.lineWidth=width;g.strokeStyle=color;g.stroke();
 }
 path();fill(g,terrainPalette.water);
 g.save();path();g.clip();
 path();g.strokeStyle=terrainPalette.shallow;g.lineWidth=6;g.stroke();
 // Lengthwise flow ribbons stretch through narrows and floodplains.
 for(const [fraction,width,color] of [[.50,18,'#185e7166'],[.30,5,'#61a9a32b'],[.75,8,'#1d69745c']]){
  const points=edges.map(({left,right},r)=>({x:left+(right-left)*fraction+Math.sin(r*.38+fraction*5)*2,y:r*tile+10}));
  points.unshift({...points[0],y:0});points.push({...points.at(-1),y:mapHeight});
  g.beginPath();traceLine(g,points);g.strokeStyle=color;g.lineWidth=width;g.stroke();
 }
 for(let r=0;r<H;r++){
  const {left,right}=edges[r],y=r*tile+10,width=right-left;
  if(rand()<.65){
   const x=left+width*(.2+rand()*.55);
   g.beginPath();g.moveTo(x-3,y+2);g.quadraticCurveTo(x,y-1,x+3,y-2);
   g.strokeStyle='#a3d8c560';g.lineWidth=.65;g.stroke();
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
 for(let i=0;i<360;i++){
  patch(g,rand()*mapWidth,rand()*mapHeight,24+rand()*90,17+rand()*65,rand,
   ['#99a85226','#607b3428','#869c4129','#6c843b25'][i%4]);
 }
 for(const s of w.sites.filter(s=>s.kind==='poi')){
  const color=({1:'#52753645',4:'#a1a45938',5:'#b4a24f40',6:'#77795644',7:'#607e4040'})[s.sprite];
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
  patch(g,f.x+f.w/2,f.y+f.h/2,f.w*.55,f.h*.57,rand,'#a2884390');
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
 paintRoads(g,w,W);
 drawRiver(g,w,rand);
 for(const p of w.props)if(p.settlement)paintSettlementLot(g,p,W);
}
