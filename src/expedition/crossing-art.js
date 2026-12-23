// Original tabletop bridge materials. All variants share the same complete
// deck and approaches; this module never changes the authoritative cells.
import {terrainHash} from './terrain-region.js?v=land1';
const ink='#47352c';
function slab(g,x,y,w,h,r,fill,stroke=ink,line=.42){
 g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill();
 if(stroke){g.lineWidth=line;g.strokeStyle=stroke;g.stroke();}
}
function line(g,points,color,width){
 g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
 g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.lineJoin='round';g.stroke();
}
function oval(g,x,y,rx,ry,color){
 g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fillStyle=color;g.fill();
}
export function bridgeStyle(w,row){
 return w.archetype==='Fallen Borough'?1:terrainHash(w.seed^0x4b119,row)%3;
}
// One atlas per material: five independently reusable construction tiles.
// Coordinates are exact packed pixels; world dimensions are independent.
export const bridgeKitParts=Object.freeze({
 far:[0,0,352,72],deck:[0,80,352,176],near:[0,264,352,112],
 left:[360,0,64,272],right:[432,0,64,272]
});
const kitImage=sprite=>sprite?.naturalWidth===512&&sprite.naturalHeight===384;
const bridgeAsset=(w,row,art)=>art?.[['timber','stone','iron'][bridgeStyle(w,row)]];
const bridgePosition=(w,row)=>({x:w.river[row]*20-10,y:row*20-1});
const frontBase=27;
function drawPart(g,sprite,key,x,y,w,h){
 g.drawImage(sprite,...bridgeKitParts[key],x,y,w,h);
}
function entrancePiers(g,sprite,front){
 // The source threshold's central upright strip is discarded. Two
 // independent posts flank the horizontal entrance, not a wall across it.
 for(const [key,x] of [['left',-2.4],['right',56]]){
  const [sx,sy,sw,sh]=bridgeKitParts[key];
  const cut=front?sh-47:0,height=front?47:54;
  g.drawImage(sprite,sx,sy+cut,sw,height,x,front?18.5:-3.5,6.4,front?8.5:5.5);
 }
}
function paintBridgeFront(g,sprite,style){
 g.fillStyle=style===2?'#373337':'#503623';g.fillRect(0,21.5,60,4.9);
 for(let x=0;x<60;x+=20)drawPart(g,sprite,'near',x-.24,20.8,20.48,6.2);
 entrancePiers(g,sprite,true);
}
function paintBridgeKit(g,sprite,style,foreground){
 const [sx,sy,sw,sh]=bridgeKitParts.deck;
 // A continuous east/west walkable plane runs through both mouths.
 // Partial end tiles are cropped, with no raised sill or gate.
 for(let row=0;row<2;row++)for(let x=-row*10;x<60;x+=20){
  const a=Math.max(0,x),b=Math.min(60,x+20);
  g.drawImage(sprite,sx+(a-x)/20*sw,sy,(b-a)/20*sw,sh,a,1+row*10,b-a,10);
 }
 g.fillStyle=style===2?'#373337':'#503623';g.fillRect(0,-2.3,60,3.3);
 for(let x=0;x<60;x+=20)drawPart(g,sprite,'far',x-.24,-3.5,20.48,4.5);
 entrancePiers(g,sprite,false);
 if(foreground)paintBridgeFront(g,sprite,style);
}
// The live terrain cache omits only these five front pieces. Each visible
// bridge contributes one depth item, sorted by its physical front base.
// No new canvas, actor scan, or change to authoritative world geometry.
export function prepareBridgeForeground(w,art){
 return [...w.bridges].flatMap(row=>{
  const sprite=bridgeAsset(w,row,art);
  return kitImage(sprite)?[{...bridgePosition(w,row),row,style:bridgeStyle(w,row),sprite}]:[];
 });
}
export function bridgeDepthItems(g,view,bridges,scale){
 if(!bridges?.length)return [];
 const right=view.left+view.width/view.z,bottom=view.top+view.height/view.z;
 return bridges.filter(b=>b.x+63>=view.left&&b.x-3<=right&&b.y+frontBase>=view.top&&b.y+18.5<=bottom)
  .map(b=>({y:(b.y+frontBase)*scale,order:1,id:b.row,draw:()=>{
   g.save();g.translate(b.x*scale,b.y*scale);g.scale(scale,scale);
   paintBridgeFront(g,b.sprite,b.style);g.restore();
  }}));
}
export function paintBridge(g,w,row,detail,art=null,foreground=true){
 const {x,y}=bridgePosition(w,row),style=bridgeStyle(w,row),stone=style===1;
 const grain=(i)=>terrainHash(w.seed^row,i);
 g.save();g.translate(x,y);
 // Contact shadow, dark supporting beams, then the uninterrupted deck.
 oval(g,30,17,32,10,'#183f3f55');
 const sprite=bridgeAsset(w,row,art);
 if(kitImage(sprite)){paintBridgeKit(g,sprite,style,foreground);g.restore();return;}
 if(sprite?.naturalWidth){g.drawImage(sprite,-.6,-2,61.2,25);g.restore();return;}
 slab(g,-.6,0,61.2,23,1.5,stone?'#656058':'#65432d',ink,.75);
 slab(g,0,0,60,21.8,1.1,stone?'#a8a397':'#bd854d',ink,.6);
 if(stone){
  const colors=['#b9b4a3','#9f9a8d','#a9a69a','#c0b9a7'];
  for(let r=0;r<4;r++)for(let c=-1;c<15;c++){
   const a=Math.max(1,c*4.3+(r%2)*2.2),b=Math.min(59,c*4.3+(r%2)*2.2+4.1);
   if(b-a<.3)continue;
   const yy=1+r*4.85,i=r*17+c;
   slab(g,a,yy,b-a,4.63,.65,colors[grain(i)%4],'#6b655b',.25);
   if(detail&&b-a>1){
    line(g,[[a+.4,yy+.7],[b-.6,yy+.55]],'#e1d9bb',.32);
    if(grain(i)%7===0)line(g,[[a+.5,yy+2],[a+1.5,yy+2.6],[a+1.2,yy+4]],'#777368',.24);
   }
  }
 }else{
  const colors=['#b77c43','#c48f54','#d4a268','#b48250','#cca06b'];
  const count=detail?24:12,step=58/count;
  for(let i=0;i<count;i++){
   const bx=1+i*step,n=grain(i),color=colors[n%colors.length];
   slab(g,bx,1,step-.12,19.45,.23,color,'#765033',.20);
   line(g,[[bx+.22,1.35],[bx+.27,19.7]],'#e0b67c',.26);
   if(detail){
    const yy=3+(n%11);
    line(g,[[bx+step*.58,yy],[bx+step*.7,yy+3],[bx+step*.52,yy+6]],'#956036',.16);
    if(n%5===0)oval(g,bx+step*.58,yy+2,.27,.70,'#936239');
    for(const py of [2.3,19.2])oval(g,bx+step*.65,py,.15,.15,'#614533');
   }
  }
 }
 // The side trim remains outside the open walkable row.
 const rim=stone?'#77746a':style===2?'#735133':'#946337';
 for(const yy of [-.9,20.1]){
  slab(g,-.6,yy,61.2,2.4,.45,rim,ink,.46);
  line(g,[[.2,yy+.35],[59.8,yy+.35]],stone?'#c2baaa':'#d2a16a',.42);
 }
 for(const px of [0,15,30,45,57])for(const py of [-2,20.1]){
  slab(g,px,py,3,3.5,.45,stone?'#b1a99c':'#a16c38',ink,.45);
  slab(g,px+.4,py+.25,2.2,1.3,.35,stone?'#d1c5b3':'#d5a56e',null);
  if(detail&&style===2)line(g,[[px+.2,py+1.6],[px+2.8,py+1.6]],'#60574f',.48);
 }
 // Subtle damp/moss accents only at the banks; no obstacle-like holes.
 if(detail&&style!==0)for(const side of [0,58])
  for(let i=0;i<4;i++)oval(g,side+.45+(grain(i+19)%4)*.25,3+i*4,.6,.65,'#74804d88');
 g.restore();
}
