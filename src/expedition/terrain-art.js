import {storyArtwork} from './story-art.js?v=story-scenes1';
import {paintShoreDetail} from './shoreline-art.js?v=land-art2';
import {landscapePatterns} from './terrain-materials.js?v=bridge-kit5';
import {paintBridge} from './crossing-art.js?v=bridge-depth6';
import {intersects,terrainHash} from './terrain-region.js?v=land1';
import {paintRoads,paintSettlementLot} from "./settlement-art.js?v=polish16i";
// Cosmetic material palette and seeded country ground. Never feeds navigation.
import {W,H,mapWidth,mapHeight,randomStream,open,col,row} from './world.js?v=land1';

const tile=20;
export const terrainPalette=Object.freeze({grass:'#82964f',shade:'#62793e',light:'#98a65b',
 earth:'#b99a68',bank:'#8d704c',water:'#357e83',shallow:'#66a89e',deep:'#255f70'});
const groundPalettes=Object.freeze({
 Riverlands:['#80924f','#a1b27536','#607b3830','#91a65a39','#707f4430'],
 Farmland:['#9a9c5b','#c0b47538','#777c4030','#ab9d5c45','#8b844831'],
 Blackwood:['#657e4b','#8da36b40','#495e3838','#78944e42','#506d4238'],
 Floodplain:['#7b9565','#a8b98a35','#597d5f35','#8aa77d40','#64846434'],
 'Fallen Borough':['#8c8b6b','#aba3823a','#696b5634','#98936c3c','#79735b36'],
 Borderlands:['#93945c','#b6ae7138','#717b4733','#a39d5e43','#7d834934']
});
export const groundPalette=archetype=>groundPalettes[archetype]??groundPalettes.Riverlands;
const xOf=id=>col(id)*tile+10,yOf=id=>row(id)*tile+10;
function fill(g,color){g.fillStyle=color;g.fill();}
function oval(g,x,y,rx,ry,color){
 g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);fill(g,color);
}
// An irregular organic silhouette: deterministic, bounded and no tiled edges.
function patch(g,x,y,rx,ry,rand,color,region){
 if(!intersects(region,x,y,rx,ry)){for(let i=0;i<24;i++)rand();return;}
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
export function traceRiverPath(g,left,right){
 traceLine(g,left);traceLine(g,[...right].reverse(),false);g.closePath();
}
function trace(g,left,right){g.beginPath();traceRiverPath(g,left,right);}
function drawRiver(g,w,detail,region,styles,art,bridgeForeground){
 const edges=riverEdges(w),left=bankPoints(edges,'left'),right=bankPoints(edges,'right');
 const path=()=>trace(g,left,right);
 const min=Math.min(...edges.map(e=>e.left)),max=Math.max(...edges.map(e=>e.right));
 if(!intersects(region,(min+max)/2,mapHeight/2,(max-min)/2+18,mapHeight/2))return;
 g.lineJoin=g.lineCap='round';
 // The broad damp-earth rim signals that the bank is an approximate visual
 // boundary, not a new route around the authoritative tile obstacles.
 if(styles.bank){
  // Variable outer rim: the water's authoritative visual boundary remains
  // exactly the original path. Only the dry verge grows and narrows.
  const verge=(points,side,extra=0)=>points.map((p,i)=>{
   const r=Math.min(H-1,Math.max(0,Math.floor(p.y/tile)));
   const h=terrainHash(w.seed^0x6a243,r*2+(side>0?1:0));
   const width=w.bridges.has(r)?4.3:3.2+(h%37)/10;
   return {x:p.x+side*(width+extra),y:p.y};
  });
  trace(g,verge(left,-1,1.4),verge(right,1,1.4));fill(g,'#98a065');
  trace(g,verge(left,-1),verge(right,1));fill(g,'#988967');
  g.save();g.globalAlpha=.58;
  trace(g,verge(left,-1),verge(right,1));fill(g,styles.bank);
  g.restore();
  path();g.lineWidth=2.2;g.strokeStyle='#655741bb';g.stroke();
 }else for(const [width,color] of [[13,'#97a36a'],[10,'#ab9360'],[6.5,'#987a52'],[3.8,'#675a43']]){
  path();g.lineWidth=width;g.strokeStyle=color;g.stroke();
 }
 path();fill(g,terrainPalette.water);
 if(styles.river){
  g.save();g.globalAlpha=.84;path();fill(g,styles.river);g.restore();
  // Broad, hand-painted looking depth contours follow the river, rather
  // than stretching the same uniform blue texture across the shallows.
  const channel=(fraction,phase)=>left.map((a,i)=>({
   y:a.y,x:a.x+(right[i].x-a.x)*(fraction+(Math.sin(a.y*.035+phase)*.025+Math.sin(a.y*.11+phase)*.012))
  }));
  for(let i=0;i<7;i++){
   trace(g,channel(.08+i*.035,1),channel(.92-i*.035,3));fill(g,'#144a7215');
  }
  trace(g,channel(.09,4),channel(.18,5));fill(g,'#72c5b913');
 }
 g.save();path();g.clip();
 path();g.strokeStyle=styles.bank?'#70bdacaa':terrainPalette.shallow;g.lineWidth=styles.bank?8.8:7;g.stroke();
 if(styles.shallow){g.save();g.globalAlpha=.8;path();g.strokeStyle=styles.shallow;g.lineWidth=8.4;g.stroke();g.restore();}
 path();g.strokeStyle=styles.bank?'#bdd4bd77':'#b4c8acaa';g.lineWidth=styles.bank?.62:1.05;g.stroke();
 // Lengthwise flow ribbons stretch through narrows and floodplains.
 if(!styles.river)for(const [fraction,width,color] of [[.47,18,'#235f6f66'],[.26,7,'#7ab6a633'],[.72,8,'#23647166']]){
  const points=edges.map(({left,right},r)=>({x:left+(right-left)*fraction+Math.sin(r*.38+fraction*5)*2,y:r*tile+10}));
  points.unshift({...points[0],y:0});points.push({...points.at(-1),y:mapHeight});
  g.beginPath();traceLine(g,points);g.strokeStyle=color;g.lineWidth=width;g.stroke();
 }
 // Small cel-shaped current and foam strokes, seeded per river row.
 for(let r=0;r<H;r++){
  const {left,right}=edges[r],width=right-left;
  if(!intersects(region,(left+right)/2,r*tile+10,width/2+2,13))continue;
  const n=terrainHash(w.seed^0x7c0,r);
  const count=styles.river?(r%3===0?1:0):detail?3:1;
  for(let i=0;i<count;i++){
   const h=terrainHash(n,i),y=r*tile+3+(h%140)/10;
   const x=left+width*(.12+((h>>>8)%75)/100),l=1.5+((h>>>16)%33)/10;
   g.beginPath();g.moveTo(x-l,y+.7);g.quadraticCurveTo(x-.5,y-.4,x+l,y-.9);
   g.strokeStyle=styles.river?'#abd9c34b':i===0?'#abd9c3a6':'#80b8b26d';g.lineWidth=i===0?.34:.23;g.stroke();
  }
 }
 g.restore();
 // Low bank detail remains decorative and follows the same seeded row.
 for(let r=1;r<H-1;r++){
  if(w.bridges.has(r-1)||w.bridges.has(r)||w.bridges.has(r+1))continue;
  for(const side of [-1,1]){
   const n=terrainHash(w.seed^0x72d,r*2+(side===1?1:0));
   const edge=side<0?edges[r].left:edges[r].right;
   const x=edge+side*(2+(n%25)/10),y=r*tile+4+((n>>>8)%120)/10;
   if(!intersects(region,x,y,5)||!open(w,r*W+Math.floor(x/tile)))continue;
   if(detail&&paintShoreDetail(g,art?.shore,n,x,y))continue;
   oval(g,x,y+1,2.3,1.25,'#4d5a3a55');
   if(n%3===0){
    const color=['#a29d86','#b7ad8c','#8d927e'][n%3];
    g.beginPath();g.moveTo(x-1.8,y+.7);g.lineTo(x-1.1,y-1);g.lineTo(x+.7,y-1.5);g.lineTo(x+1.8,y-.1);g.lineTo(x+.9,y+1);g.closePath();
    fill(g,color);g.strokeStyle='#6b6d55';g.lineWidth=.28;g.stroke();
    if(detail){g.beginPath();g.moveTo(x-1.05,y-.85);g.lineTo(x+.65,y-1.25);g.strokeStyle='#d3c6a1';g.lineWidth=.25;g.stroke();}
   }else{
    g.beginPath();g.moveTo(x-1.6,y+1);g.quadraticCurveTo(x-2,y-1.4,x-2.4,y-2.6);
    g.moveTo(x,y+1);g.quadraticCurveTo(x+.1,y-2.7,x+1.2,y-3.6);
    g.moveTo(x+.7,y+1);g.quadraticCurveTo(x+1.7,y-1.2,x+2.4,y-2);
    g.strokeStyle='#4e6538';g.lineWidth=.72;g.stroke();
    if(detail){g.beginPath();g.moveTo(x+.2,y+.1);g.lineTo(x+.9,y-2.7);g.strokeStyle='#96a85f';g.lineWidth=.3;g.stroke();}
   }
  }
 }
 for(const r of w.bridges)if(intersects(region,w.river[r]*tile+20,r*tile+10,35,18))paintBridge(g,w,r,detail,art,bridgeForeground);
}
export function paintTerrain(g,w,{detail=false,fine=detail,region=null,art=null,bridgeForeground=true}={}){
 const rand=randomStream(w.seed^0x7a19ce);
 const styles=landscapePatterns(g,art);
 const bounds=[region?.left??0,region?.top??0,region?region.right-region.left:mapWidth,region?region.bottom-region.top:mapHeight];
 const colors=groundPalette(w.archetype);
 g.fillStyle=colors[0];g.fillRect(...bounds);
 if(styles.grass){g.save();g.globalAlpha=.47;g.fillStyle=styles.grass;g.fillRect(...bounds);g.restore();}
 // Broad, overlapping low-contrast swaths. Nothing repeats on the game grid.
 for(let i=0;i<360;i++){
  const color=(i%4===0?styles.meadow:i%4===2?styles.dry:null);
  if(color){g.save();g.globalAlpha=.23;}
  patch(g,rand()*mapWidth,rand()*mapHeight,24+rand()*90,17+rand()*65,rand,
   color??colors[1+i%4],region);
  if(color)g.restore();
 }
 for(const s of w.sites.filter(s=>s.kind==='poi')){
  const color=({1:'#52753645',4:'#a1a45938',5:'#b4a24f40',6:'#77795644',7:'#607e4040'})[s.sprite];
  if(!color)continue;
  for(let i=0;i<10;i++){
   const a=rand()*Math.PI*2,d=rand()*65;
   patch(g,xOf(s.id)+Math.cos(a)*d,yOf(s.id)+Math.sin(a)*d,22+rand()*49,18+rand()*38,rand,color,region);
  }
 }
 // Ground contact is baked, not rendered for every actor or frame.
 const sceneLots=storyArtwork(w).props;
 for(const p of w.props){
  if(p.story)continue;
  // Quiet scenes replace ordinary tree/rock lots; don't retain their giant
  // contact oval. Consume the same visual RNG draws to keep other patches stable.
  if(sceneLots.has(p.id)){for(let i=0;i<24;i++)rand();continue;}
  const x=xOf(p.id),y=yOf(p.id)+6,s=p.size*12;
  patch(g,x,y,s*.48,s*.20,rand,p.sprite<=2?'#6b8148':'#9e8758',region);
  if(!intersects(region,x,y,s*.6,s*.25))continue;
  oval(g,x+s*.10,y+s*.035,s*.43,s*.14,'#303a2447');
  // Small, static vegetation/litter clusters at existing prop contacts.
  // Never scatter foreground-scale marks across navigable open ground.
  if(fine&&p.sprite<=2){
   const n=terrainHash(w.seed,p.id),side=n%2?1:-1;
   const bx=x+side*s*.38,by=y+s*.08;
   oval(g,bx,by,1.55,.48,'#57693e55');
   g.strokeStyle='#536f42';g.lineWidth=.29;g.beginPath();
   for(let k=0;k<3;k++){
    const xx=bx+(k-1)*.55;
    g.moveTo(xx,by);g.quadraticCurveTo(xx+side*.35,by-.55,xx+side*.48,by-1.15-(n%3)*.22);
   }
   g.stroke();
  }
 }
 for(const s of [...w.sites,...w.cottages]){
  const x=xOf(s.id),y=yOf(s.id)-(w.blocked.has(s.id-W)?13:9),size=s.kind==='start'?15:28;
  patch(g,x,y,size*.52,size*.28,rand,'#9d8756',region);
  if(!intersects(region,x,y,size*.6,size*.3))continue;
  oval(g,x+size*.1,y,size*.4,size*.17,'#403a2945');
 }
 for(const f of w.fields){
  patch(g,f.x+f.w/2,f.y+f.h/2,f.w*.55,f.h*.57,rand,'#a78c5090',region);
  if(!detail||!intersects(region,f.x+f.w/2,f.y+f.h/2,f.w*.6,f.h*.6))continue;
  for(let i=0;i<4;i++){
   const y=f.y+5+i*10;
   g.beginPath();g.moveTo(f.x+2,y);g.quadraticCurveTo(f.x+f.w*.5,y+Math.sin(i+1)*4,f.x+f.w-2,y+1);
   g.lineWidth=1.2;g.strokeStyle='#80652f56';g.stroke();
  }
 }
 if(detail&&!styles.grass){
  // Local decoration uses independent cell hashes: chunk order and LOD
  // never change the location or shape of a ground detail.
  const x0=Math.max(0,Math.floor((region?.left??0)/tile)-1),x1=Math.min(W,Math.ceil((region?.right??mapWidth)/tile)+1);
  const y0=Math.max(0,Math.floor((region?.top??0)/tile)-1),y1=Math.min(H,Math.ceil((region?.bottom??mapHeight)/tile)+1);
  for(let cy=y0;cy<y1;cy++)for(let cx=x0;cx<x1;cx++){
   const id=cy*W+cx,n=terrainHash(w.seed^0x63a4,id);
   if(!open(w,id)||w.water.has(id)||n%5===0)continue;
   for(let i=0;i<(fine?3:1);i++){
    const h=terrainHash(n,i),x=xOf(id)+((h&255)/255-.5)*17,y=yOf(id)+(((h>>>8)&255)/255-.5)*17;
    if(!intersects(region,x,y,2.5))continue;
    oval(g,x,y+.25,1.05,.42,'#627b4270');
    g.beginPath();g.moveTo(x-.85,y-.7);g.quadraticCurveTo(x-.1,y-.7,x,y);
    g.moveTo(x,y);g.quadraticCurveTo(x+.25,y-1.15,x+.85,y-1.55);
    g.lineWidth=.37;g.lineCap='round';g.strokeStyle='#59773d';g.stroke();
    if(h%6===0)oval(g,x+.7,y-1.5,.24,.24,'#ddc997');
    else if(h%7===0)oval(g,x-.25,y+.15,.7,.3,'#b5aa78');
   }
  }
 }

 paintRoads(g,w,W,{detail,region,material:styles.road,dampMaterial:styles.roadDamp});
 drawRiver(g,w,detail,region,styles,art,bridgeForeground);
 for(const p of w.props)if(p.settlement&&intersects(region,xOf(p.id),yOf(p.id),13))paintSettlementLot(g,p,W,art?.construction);
}
