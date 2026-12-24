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
  else if(!joining&&visited.has(s.id))mark(s.id,'#a5d1a1','✓',5);
 }
 if(!joining){
  hot.forEach((p,i)=>mark(p.id,i?'#efd37c':'#ffae53',i?'2':'1',7));
  for(const e of events){const p=project(e.site);symbol(g,p.x,p.y-15*px,8*px,'#ff9671','!');}
 }
 g.restore();
}
export function rallyFlag(g,p,px,pending){
 g.save();g.setTransform(1,0,0,1,0,0);g.translate(p.x,p.y);g.scale(px,px);
 g.strokeStyle='#2c1b13';g.lineWidth=4;
 g.beginPath();g.moveTo(0,4);g.lineTo(0,-15);g.lineTo(12,-12);g.lineTo(0,-7);g.stroke();
 g.fillStyle=pending?'#e0cc9d':'#ffc947';g.strokeStyle=g.fillStyle;g.lineWidth=1.7;
 if(pending)g.setLineDash([3,2]);
 g.beginPath();g.moveTo(0,4);g.lineTo(0,-15);g.lineTo(12,-12);g.lineTo(0,-7);g.stroke();
 if(!pending){g.closePath();g.fill();}
 g.beginPath();g.ellipse(0,5,5,2.5,0,0,7);g.stroke();g.restore();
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
