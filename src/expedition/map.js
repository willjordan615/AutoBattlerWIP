import {drawRuin} from './ruins.js?v=events1';
import {col,row,W,H,mapWidth,mapHeight,randomStream} from './world.js?v=events1';
import {drawStoryProp} from "./story-visual.js?v=events1";
export const X=i=>20*col(i)+10,Y=i=>20*row(i)+10;
// Include the flag, name and occupied badge in one phone-sized target.
export function watchPostAt(w,x,y,unitsPerPixel){
 const pad=Math.max(65,22*unitsPerPixel);
 return w.sites.find(s=>s.kind==='start'&&Math.abs(x-X(s.id))<=Math.max(112,pad)&&
  y>=Y(s.id)-Math.max(93,pad)&&y<=Y(s.id)+Math.max(90,pad));
}
export function paint(g,w,art,baseOnly=false,joining=false){
 const rand=randomStream(w.seed^3183);
 // Reproject map locations, keeping landmark artwork and lettering proportional.
 const aspect=baseOnly?1:g.canvas.width*mapHeight/(g.canvas.height*mapWidth);
 const sx=Math.min(1,1/aspect),sy=Math.min(1,aspect);
 function oval(x,y,a,b,c){
  g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,0,0,Math.PI*2);g.fill();
 }
 function stamp(sprite,x,y,width){
  oval(x,y-1,width*.43,width*.095,'#352e264e');
  g.drawImage(art,sprite%4*112,Math.floor(sprite/4)*100,112,100,x-width*sx/2,y-width*sy*.89,width*sx,width*sy*.89);
 }
 g.fillStyle='#608635';g.fillRect(0,0,W*20,H*20);
 for(const s of w.sites.filter(s=>s.kind==='poi')){
  const c=({1:'#317744',4:'#84a32f',5:'#cf8d21',6:'#706954',7:'#427235'})[s.sprite];
  for(let n=0;n<55;n++){
   const a=rand()*6.284,r=rand()*122;
   oval(X(s.id)+Math.cos(a)*r,Y(s.id)+Math.sin(a)*r,55,46,c);
  }
 }
 for(let k=0;k<W*H;k++){
  const x=rand()*mapWidth,y=rand()*mapHeight;
  oval(x,y,2+rand()*7,2+rand()*2,k%2?'#e3bc4330':'#173d2333');
 }
 // Water tiles widen into shallows between the crossings.
 for(const id of w.water){
  const x=X(id),y=Y(id);
  g.fillStyle='#137e91';g.fillRect(x-10,y-10,20.5,20.5);
  if(Math.abs(col(id)-w.river[row(id)]-.5)>1)oval(x,y,6,1.3,'#7bc5b7');
 }
 g.lineJoin=g.lineCap='round';
 for(const [width,color] of [[44,'#125668'],[35,'#138ba0']]){
  g.lineWidth=width;g.strokeStyle=color;g.beginPath();
  w.river.forEach((x,y)=>g.lineTo(x*20+20,y*20+10));g.stroke();
 }
 for(let y=0;y<H;y++)oval(w.river[y]*20+8+rand()*24,y*20+10,6,1.6,'#abebdf');
 for(const y of w.bridges){
  const x=w.river[y]*20-10;
  g.fillStyle='#593c2a';g.fillRect(x,y*20-5,60,30);
  g.fillStyle='#ca8749';
  for(let i=0;i<6;i++)g.fillRect(x+i*10+1,y*20-2,8,24);
 }
 if(baseOnly)return;
 for(const field of w.fields)for(const f of field.patches){
  g.fillStyle="#cb8436";g.fillRect(f.x,f.y,f.w,f.h);
  stamp(8,f.x+f.w/2,f.y+f.h,f.w);
 }
 for(const p of w.props){
  if(p.story)drawStoryProp(g,p.story,X(p.id),Y(p.id)+10,30);
  else stamp(p.sprite,X(p.id),Y(p.id)+10,p.size*20);
 }
 for(const s of w.stashes){
  oval(X(s.id),Y(s.id),7,5,'#4e3826');oval(X(s.id),Y(s.id),5,3,'#e0bd76');
 }
 for(const s of w.cottages){
  const x=X(s.id),y=Y(s.id);
  stamp(s.sprite,x,y,42);
  oval(x,y,9,5,'#503527');oval(x,y,7,3,'#ffce54');
 }
 for(const s of w.sites){
  const x=X(s.id),y=Y(s.id);
  if(s.kind==='ruin'){drawRuin(g,x,y,62);continue;}
  oval(x,y,36,13,'#503527');oval(x,y,32,10,s.kind==='exit'?'#33c2b2':s.kind==='start'?'#7cb2e8':'#ffce54');
  const post=s.kind==='start';
  stamp(s.sprite,x,y,post?96:80);
  if(joining&&!post)continue;
  g.font=post?'bold 35px system-ui':'bold 27px Georgia,serif';g.textAlign='center';g.fillStyle='#fff4cf';g.strokeStyle='#352317';g.lineWidth=7;
  const tx=Math.max(110,Math.min(mapWidth-110,x));
  g.save();g.translate(tx,y+30);g.scale(sx,sy);
  g.strokeText(s.name,0,0,212);g.fillText(s.name,0,0,212);g.restore();
 }
}
