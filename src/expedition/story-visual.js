// Small, outlined tabletop scenery drawn with the existing canvas and scale.
// No additional background surface, animation loop or per-actor cache.
const atlas=typeof Image==='function'?new Image():null;
if(atlas)atlas.src='./assets/art/arena-skins/expedition/story.webp?v=risk1';
export function drawStoryProp(g,kind,x,y,size){
 if(atlas?.complete&&atlas.naturalWidth===288){
  const i=['camp','cart','barricade'].indexOf(kind),s=size/82;
  if(i>=0){g.drawImage(atlas,i*96,0,96,80,x-48*s,y-58*s,96*s,80*s);return;}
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
 g.restore();
}
const colors={track:'#59492e',plant:'#c6a34d',corpse:'#646458',debris:'#8d5931'};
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
  const p={x:m.x/scale,y:m.y/scale};
  if(!visible(p,5))continue;
  g.save();g.translate(p.x,p.y);g.globalAlpha=.78*m.life;g.fillStyle=colors[m.kind];
  if(m.kind==='corpse'){
   // A fallen tabletop silhouette, not an extra live standee.
   g.rotate(-.5);g.strokeStyle='#372c26';g.lineWidth=.3;
   g.beginPath();g.ellipse(0,0,2.6,1.2,0,0,7);g.fill();g.stroke();
   g.beginPath();g.arc(-1.9,-.6,.85,0,7);g.fillStyle='#b7ad96';g.fill();g.stroke();
  }else if(m.kind==='track'){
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
