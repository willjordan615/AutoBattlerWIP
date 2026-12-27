// Bounded, screen-space cues drawn only in the existing field frame.
const fits=(p,r,pad)=>p.x>=r.left+pad&&p.x<=r.right-pad&&p.y>=r.top+pad&&p.y<=r.bottom-pad;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function label(g,p,text,color,px,rect){
 g.font='bold '+11*px+'px system-ui';g.textBaseline='middle';g.textAlign='center';
 const width=Math.min(g.measureText(text).width+12*px,rect.right-rect.left-8*px);
 if(width<=0)return;
 const x=clamp(p.x,rect.left+width/2+4*px,rect.right-width/2-4*px);
 const y=p.y;
 g.fillStyle='#231910e8';g.strokeStyle=color;g.lineWidth=px;
 g.beginPath();g.roundRect(x-width/2,y-9*px,width,18*px,4*px);g.fill();g.stroke();
 g.fillStyle='#fff1cf';g.fillText(text,x,y,width-8*px);
}
function screen(g,fn){g.save();g.setTransform(1,0,0,1,0,0);try{fn();}finally{g.restore();}}
export function drawInteractionCue(g,cue,project,rect,px){
 if(!cue||!rect)return;
 const p=project(cue.point);if(!fits(p,rect,25*px))return;
 const color=cue.kind==='recover'?'#d7b0ff':cue.kind==='spent'?'#a69a80':'#f0d18b';
 screen(g,()=>{
  g.strokeStyle=color;g.lineWidth=1.5*px;g.beginPath();
  g.ellipse(p.x,p.y,10*px,5*px,0,0,Math.PI*2);g.stroke();
  label(g,{x:p.x,y:p.y-19*px},cue.label,color,px,rect);
 });
}
export function drawSearchCue(g,search,project,rect,px){
 if(!search||!rect)return;
 const p=project(search.point);if(!fits(p,rect,30*px))return;
 screen(g,()=>{
  const y=p.y-20*px;
  label(g,{x:p.x,y},(search.action??'Searching')+' '+search.name,'#f0cf85',px,rect);
  g.fillStyle='#201811';g.fillRect(p.x-17*px,y+12*px,34*px,4*px);
  g.fillStyle='#f5c66a';g.fillRect(p.x-16*px,y+13*px,32*px*clamp(search.progress,0,1),2*px);
 });
}
export function drawExitChannels(g,gate,team,project,rect,px,watch){
 if(!gate||!rect)return;
 screen(g,()=>{
  for(const c of gate.channels){
   const u=team.find(u=>u.id===c.id);if(!u)continue;
   const p=project(u);if(!fits(p,rect,17*px))continue;
   const radius=12*px,color=c.blocked?'#ff8a72':'#98ebc5';
   g.lineWidth=4*px;g.strokeStyle='#261b16';
   g.beginPath();g.arc(p.x,p.y+3*px,radius,0,Math.PI*2);g.stroke();
   g.lineWidth=2*px;g.strokeStyle=color;
   g.beginPath();g.arc(p.x,p.y+3*px,radius,-Math.PI/2,-Math.PI/2+Math.PI*2*(c.blocked?1:Math.max(.025,c.progress)));g.stroke();
   if((u.id===watch||gate.channels.length===1)&&fits({x:p.x,y:p.y+28*px},rect,12*px))
    label(g,{x:p.x,y:p.y+28*px},c.blocked?'Blocked':c.seconds+'s',color,px,rect);
  }
 });
}
export function drawGateMarker(g,gate,point,rect,px){
 if(!gate||!rect||!fits(point,rect,24*px))return;
 screen(g,()=>label(g,{x:point.x,y:point.y-20*px},gate.text,gate.blocked?'#ff8a72':'#98ebc5',px,rect));
}
