// Small screen-space symbols remain legible independently of map zoom.
function symbol(g,x,y,r,fill,text){
 g.save();g.translate(x,y);g.fillStyle=fill;g.strokeStyle='#2d1c15';g.lineWidth=Math.max(1,r*.25);
 g.beginPath();g.roundRect(-r,-r,r*2,r*2,r*.35);g.fill();g.stroke();
 g.fillStyle='#241711';g.font='bold '+r*1.4+'px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(text,0,0);
 g.restore();
}
export function mapCues(g,frame,px,{sites,events,hot,visited,occupied,joining,xy}){
 const project=id=>{const p=xy(id);return {x:frame.x+p.x*frame.zoom,y:frame.y+p.y*frame.zoom};};
 const mark=(id,fill,text,r=6)=>{const p=project(id);symbol(g,p.x,p.y,r*px,fill,text);};
 g.save();g.setTransform(1,0,0,1,0,0);
 for(const s of sites){
  if(s.kind==='start')mark(s.id,occupied.includes(s.id)?'#ff7772':'#90c6ff','⚑',7);
  else if(!joining&&s.kind==='exit')mark(s.id,'#84e6c7','↗',8);
  else if(!joining&&s.kind!=='scavenge'&&visited.has(s.id))mark(s.id,'#a5d1a1','✓',5);
 }
 if(!joining){
  hot.forEach((p,i)=>mark(p.id,i?'#efd37c':'#ffae53',i?'2':'1',7));
  for(const e of events){const p=project(e.site);symbol(g,p.x,p.y-15*px,8*px,'#ff9671','!');}
 }
 g.restore();
}
// One short world-anchored tap response, with no persistent waypoint prop.
export function drawRallyPulse(g,p,px,progress,reducedMotion=false){
 if(progress>=1)return;
 const t=Math.max(0,progress),ease=1-(1-t)**2;
 const radius=reducedMotion?10:5+17*ease;
 g.save();g.setTransform(1,0,0,1,0,0);g.translate(p.x,p.y);g.scale(px,px);
 g.globalAlpha=(1-t)*.94;
 g.beginPath();g.ellipse(0,0,radius,radius*.63,0,0,Math.PI*2);
 g.strokeStyle='#322213';g.lineWidth=3;g.stroke();
 g.strokeStyle='#ffc947';g.lineWidth=1.5;g.stroke();
 if(!reducedMotion){
  g.fillStyle='#ffe5a1';
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3+.28,d=5+25*ease;
   g.beginPath();g.arc(Math.cos(a)*d,Math.sin(a)*d*.63,Math.max(.4,1.65*(1-t)),0,Math.PI*2);g.fill();
  }
 }
 g.restore();
}
export function threatSectors(contacts,project,rect){
 const center={x:(rect.left+rect.right)/2,y:(rect.top+rect.bottom)/2},out=new Set();
 for(const u of contacts){
  if(u.owner!==1&&!u.relation?.hostile&&!u.relation?.alert)continue;
  const p=project(u);
  if(p.x>=rect.left&&p.x<=rect.right&&p.y>=rect.top&&p.y<=rect.bottom)continue;
  out.add((Math.round(Math.atan2(p.y-center.y,p.x-center.x)/(Math.PI/4))+8)%8);
 }
 return [...out];
}
export function drawThreatEdges(g,contacts,project,rect,px){
 if(rect.right-rect.left<30*px||rect.bottom-rect.top<30*px)return;
 const x=(rect.right+rect.left)/2,y=(rect.bottom+rect.top)/2,rx=(rect.right-rect.left)/2-13*px,ry=(rect.bottom-rect.top)/2-13*px;
 g.save();g.setTransform(1,0,0,1,0,0);
 for(const sector of threatSectors(contacts,project,rect)){
  const a=sector*Math.PI/4,dx=Math.cos(a),dy=Math.sin(a),d=Math.min(rx/Math.max(.0001,Math.abs(dx)),ry/Math.max(.0001,Math.abs(dy)));
  g.save();g.translate(x+d*dx,y+d*dy);g.rotate(a);g.scale(px,px);
  g.fillStyle='#ff8470';g.strokeStyle='#321c17';g.lineWidth=2;
  g.beginPath();g.moveTo(8,0);g.lineTo(-7,-6);g.lineTo(-3,0);g.lineTo(-7,6);g.closePath();g.fill();g.stroke();g.restore();
 }
 g.restore();
}
