import {prepareDoodadArt} from './doodad-renderer.js?v=story-scenes1';
// Small, outlined tabletop scenery drawn with the existing canvas and scale.
// No additional background surface, animation loop or per-actor cache.
const names=['story','story-remnants','story-rural','story-frontier'];
const atlases=names.map(()=>typeof Image==='function'?new Image():null);
export function prepareStoryArt(){
 return Promise.all([prepareDoodadArt(),...atlases.map((im,i)=>im&&new Promise(resolve=>{
  im.onload=im.onerror=resolve;
  im.src='./assets/art/arena-skins/expedition/'+names[i]+'.webp?v=land1';
 }))]);
}
const defaultArt={camp:0,cart:1,barricade:2,expedition:3,grave:4,vigil:5,hidden:6};
// Calibrated opaque bounds per sprite on four 512×256 atlases.
const bounds=[[6,15,118,108],[133,22,117,101],[258,9,120,112],[386,23,121,100],[7,140,114,108],[133,137,110,108],[255,151,123,93],[385,149,123,96],[3,21,122,107],[130,27,122,101],[256,26,126,101],[386,28,124,100],[2,141,122,109],[131,142,116,108],[254,151,129,99],[384,161,127,89],[6,14,122,115],[133,18,119,111],[259,28,120,103],[385,23,120,105],[4,142,122,108],[131,145,122,105],[258,164,119,85],[384,142,122,108],[5,5,119,125],[130,29,125,101],[255,11,127,119],[384,47,126,83],[3,130,122,122],[126,130,126,121],[256,156,126,96],[384,157,126,93]];
export function drawStoryProp(g,kind,x,y,size,art=defaultArt[kind]){
 const image=atlases[Math.floor(art/8)],rect=bounds[art];
 if(image?.complete&&image.naturalWidth===512&&image.naturalHeight===256&&rect){
  const [dx,dy,w,h]=rect,s=size*1.1/Math.max(w,h);
  g.drawImage(image,dx,dy,w,h,x-w*s/2,y+size*.14-h*s,w*s,h*s);
  return true;
 }
 if(kind==='quiet'||kind==='hidden')return false;
 if(['well','campfire','shrine','bell','rack'].includes(kind)){
  g.save();g.translate(x,y);g.scale(size/24,size/24);
  const box=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);g.strokeStyle='#39281f';g.lineWidth=.7;g.strokeRect(x,y,w,h);};
  const oval=(x,y,rx,ry,color)=>{g.fillStyle=color;g.strokeStyle='#39281f';g.lineWidth=.7;g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fill();g.stroke();};
  if(kind==='bell'){
   box(-7,-16,2,17,'#926039');box(5,-16,2,17,'#926039');box(-8,-17,16,2,'#a8743d');
   g.fillStyle='#f4bd62';g.strokeStyle='#59381c';g.beginPath();g.moveTo(-4,-6);g.quadraticCurveTo(-2,-8,-3,-12);g.quadraticCurveTo(0,-16,3,-12);g.quadraticCurveTo(2,-8,4,-6);g.closePath();g.fill();g.stroke();oval(0,-5,1,1,'#d48c3a');
  }else if(kind==='well'){
   oval(0,0,7,3,'#777b74');box(-6,-5,12,5,'#9d9c89');oval(0,-5,6,3,'#6e99a2');box(-6,-15,1.5,9,'#8f623d');box(4.5,-15,1.5,9,'#8f623d');box(-7,-16,14,2,'#c19b65');
  }else if(kind==='campfire'){
   oval(0,0,6,3,'#968b73');box(-3,-1,6,1.8,'#7b4c2b');g.fillStyle='#ffb653';g.beginPath();g.moveTo(-2,0);g.quadraticCurveTo(-4,-5,0,-9);g.quadraticCurveTo(4,-3,2,0);g.fill();
  }else if(kind==='shrine'){
   box(-6,-1,12,2,'#808b88');box(-4,-11,8,10,'#a3aaa1');oval(0,-11,4,3,'#94d4bf');box(-.6,-10,1.2,5,'#f6e8b2');
  }else{
   box(-6,-11,1.5,12,'#97613a');box(4.5,-11,1.5,12,'#97613a');box(-6,-7,12,1.5,'#ad7848');
   for(const dx of [-3,0,3]){box(dx-.4,-13,.8,13,'#b4c4c8');box(dx-1,-15,2,3,'#ccd7d3');}
  }
  g.restore();return true;
 }
 // Keep the existing low-cost vector fallback if a sheet could not load.
 if(['expedition','grave','vigil'].includes(kind)){
  g.save();g.translate(x,y);g.scale(size/24,size/24);
  const oval=(x,y,rx,ry,color)=>{g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fill();};
  const shape=(points,color)=>{
   g.beginPath();points.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));g.closePath();
   g.fillStyle=color;g.fill();g.strokeStyle='#382c24';g.lineWidth=.7;g.lineJoin='round';g.stroke();
  };
  oval(0,0,11,5,'#55483055');
  if(kind==='expedition'){
   drawStoryProp(g,'camp',-4,-1,17);
   drawStoryProp(g,'cart',5,1,12);
   shape([[-8,2],[-3,0],[-1,4],[-6,5]],'#698079');
   shape([[1,3],[4,1],[5,4],[2,5]],'#c3a360');
  }else if(kind==='grave'){
   oval(1,0,7.5,4,'#ad895a');oval(2,0,5.4,2.7,'#62452f');
   shape([[-9,-1],[-9,-7],[-7,-10],[-4,-10],[-2,-7],[-2,-1]],'#a7a99a');
   shape([[-4,-10],[-2,-7],[-2,-1],[-.5,-2],[-.5,-7]],'#686d65');
   shape([[4,1],[8,-3],[9,-2],[5,2]],'#ad8350');
   shape([[3,1],[5,2],[3,4],[1,3]],'#8b9283');
   for(const [a,b] of [[-2,3],[5,4],[8,1]])oval(a,b,1.4,.7,'#c1a174');
  }else{
   // A silent roadside memorial: stone cairn, torn pennant, cold ashes.
   for(const [a,b,r] of [[-6,1,3.3],[-3,1,3],[-5,-2,2.7],[-5,-5,1.9]])oval(a,b,r,r*.63,'#888d7c');
   shape([[3,2],[3,-10],[4,-10],[4,2]],'#926237');
   shape([[4,-10],[11,-8],[8,-5],[4,-6]],'#a56c54');
   oval(2,3,3.5,1.8,'#4f493b');
   for(const a of [-1,1,3,5])oval(a,3,.8,.55,'#a5a18b');
  }
  g.restore();return true;
 }

 g.save();g.translate(x,y);g.scale(size/24,size/24);
 const shape=(points,color)=>{
  g.fillStyle=color;g.strokeStyle='#382819';g.lineWidth=.9;g.lineJoin='round';
  g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();g.stroke();
 };
 const disc=(x,y,r,color)=>{
  g.fillStyle=color;g.strokeStyle='#382819';g.lineWidth=.8;
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();g.stroke();
 };
 if(kind==='camp'){
  shape([[-11,-2],[-7,-11],[-1,-14],[7,-8],[11,-2]],'#c49a5d');
  shape([[-11,-2],[-1,-14],[5,-2]],'#efd099');
  shape([[-4,-2],[-1,-8],[2,-2]],'#59412a');
  shape([[5,-2],[11,-2],[7,-8],[-1,-14]],'#a77541');
  for(const [dx,dy] of [[-6,2],[-3,4],[0,2]])disc(dx,dy,1.4,'#a69e86');
  shape([[-5,3],[1,1],[3,3],[-3,5]],'#503629');
 }else if(kind==='cart'){
  shape([[-9,-9],[7,-9],[9,-3],[-8,-3]],'#a46535');
  shape([[-9,-9],[-6,-13],[9,-12],[7,-9]],'#d49d55');
  shape([[5,-3],[12,1],[13,0],[7,-5]],'#b98649');
  for(const dx of [-6,6]){disc(dx,-1,3.2,'#75472b');disc(dx,-1,1,'#c6ad80');}
  shape([[-6,-10],[-3,-14],[1,-13],[2,-10]],'#cfb88b');
 }else{
  for(const dx of [-8,0,8])shape([[dx-1.5,1],[dx-1.5,-10],[dx,-13],[dx+1.5,-10],[dx+1.5,1]],'#9e673b');
  shape([[-12,-9],[12,-6],[12,-3],[-12,-6]],'#b9864b');
  shape([[-12,-3],[12,-1],[12,2],[-12,0]],'#80502e');
 }
 g.restore();return true;
}
const colors={track:'#59492e',plant:'#c6a34d',debris:'#8d5931'};
function footprints(g){
 g.fillStyle=colors.track;
 for(const [x,y] of [[-.7,-.7],[.5,.65]]){
  g.beginPath();g.ellipse(x,y,.36,.67,0,0,7);g.fill();
 }
}
let track;
function drawTrack(g){
 if(!track&&typeof document!=='undefined'){
  const tile=document.createElement('canvas');
  tile.width=tile.height=48;
  const ctx=tile.getContext('2d');
  if(ctx){
   ctx.setTransform(12,0,0,12,24,24);
   footprints(ctx);track=tile;
  }
 }
 if(track)g.drawImage(track,-2,-2,4,4);
 else footprints(g);
}
export function drawClues(g,marks,visible,scale){
 for(const m of marks){
  if(!Object.hasOwn(colors,m.kind))continue;
  const p={x:m.x/scale,y:m.y/scale};
  if(!visible(p,5))continue;
  g.save();g.translate(p.x,p.y);g.globalAlpha=.78*m.life;g.fillStyle=colors[m.kind];
  if(m.kind==='track'){
   if(m.angle)g.rotate(m.angle);
   drawTrack(g);
  }else if(m.kind==='plant'){
   g.strokeStyle='#d6b55b';g.lineWidth=.35;
   g.beginPath();for(const x of [-1,0,1]){g.moveTo(x,1);g.lineTo(x+1,-.85);}g.stroke();
  }else{
   g.rotate(.35);g.fillRect(-1.2,-.5,1.5,.45);g.fillRect(.5,.3,.8,.65);g.fillRect(-.7,.6,.5,.7);
  }
  g.restore();
 }
}
// No marker at the sound source: only a broad directional cue at the
// first living squad member, with discrete sectors and no distance readout.
export function drawStoryCues(g,view,actors,sounds,scale){
 const {left,top,z,width,height}=view;
 g.save();g.setTransform(1,0,0,1,0,0);
 for(const u of actors){
  if(!u.wealth)continue;
  const x=(u.x/scale-left)*z,y=(u.y/scale-top)*z+10;
  if(x<-10||x>width+10||y<0||y>height)continue;
  for(let i=0;i<u.wealth;i++){
   g.beginPath();g.arc(x+(i-(u.wealth-1)/2)*6,y,2.4,0,7);
   g.fillStyle='#f7cf65';g.fill();g.strokeStyle='#5b3818';g.lineWidth=1;g.stroke();
  }
 }
 const lead=actors.find(u=>u.owner===0&&u.hp>0);
 if(lead){
  const cx=(lead.x/scale-left)*z,cy=(lead.y/scale-top)*z;
  if(cx>=0&&cx<=width&&cy>=0&&cy<=height)for(const {sector,kind} of sounds){
   const a=sector*Math.PI/4;
   const x=Math.max(12,Math.min(width-12,cx+44*Math.cos(a)));
   const y=Math.max(12,Math.min(height-12,cy+44*Math.sin(a)));
   g.save();g.translate(x,y);g.rotate(a);
   g.fillStyle=kind==='combat'?'#ffa85c':kind==='bell'?'#a5e6ec':'#fff0a6';g.strokeStyle='#342316';g.lineWidth=1.5;
   g.beginPath();g.moveTo(7,0);g.lineTo(-5,-5);g.lineTo(-2,0);g.lineTo(-5,5);g.closePath();g.fill();g.stroke();g.restore();
  }
 }
 g.restore();
}
