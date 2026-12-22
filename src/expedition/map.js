import {drawBuilding} from './building-art.js?v=paint1';
import {drawRuin} from './ruins.js?v=rooms1';
import {paintTerrain} from './terrain-art.js?v=settlement1';
import {col,row,W,H,mapWidth,mapHeight} from './world.js?v=settlement1';
import {drawStoryProp} from "./story-visual.js?v=travel1";
export const X=i=>20*col(i)+10,Y=i=>20*row(i)+10;
// Include the flag, name and occupied badge in one phone-sized target.
export function watchPostAt(w,x,y,unitsPerPixel){
 const pad=Math.max(65,22*unitsPerPixel);
 return w.sites.find(s=>s.kind==='start'&&Math.abs(x-X(s.id))<=Math.max(112,pad)&&
  y>=Y(s.id)-Math.max(93,pad)&&y<=Y(s.id)+Math.max(90,pad));
}
export function paint(g,w,art,baseOnly=false,joining=false,architecture){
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
 paintTerrain(g,w,{detail:baseOnly});
 if(baseOnly)return;
 for(const field of w.fields)for(const f of field.patches){
  stamp(8,f.x+f.w/2,f.y+f.h,f.w);
 }
 for(const p of w.props){
  if(p.story)drawStoryProp(g,p.story,X(p.id),Y(p.id)+10,30);
  else if(!p.settlement||p.settlement==='orchard')stamp(p.settlement==='orchard'?0:p.sprite,X(p.id),Y(p.id)+10,p.size*20);
 }
 for(const s of w.stashes){
  oval(X(s.id),Y(s.id),7,5,'#4e3826');oval(X(s.id),Y(s.id),5,3,'#e0bd76');
 }
 for(const s of w.rooms){
  const size=s.kind==='house'?34:52;
  g.save();g.translate(X(s.plan.lot),Y(s.plan.lot));
  g.scale(size*sx/400,size*sy/400);drawBuilding(g,s.plan,false,architecture);g.restore();
 }
 for(const s of w.sites){
  const x=X(s.id),y=Y(s.id);
  if(s.kind==='ruin'){drawRuin(g,x,y,62);continue;}
  if(!s.plan){
  oval(x,y,36,13,'#503527');oval(x,y,32,10,s.kind==='exit'?'#33c2b2':s.kind==='start'?'#7cb2e8':'#ffce54');
  }
  const post=s.kind==='start';
  if(!s.plan)stamp(s.sprite,x,y,post?96:80);
  if(joining&&!post)continue;
  g.font=post?'bold 35px system-ui':'bold 27px Georgia,serif';g.textAlign='center';g.fillStyle='#fff4cf';g.strokeStyle='#352317';g.lineWidth=7;
  const tx=Math.max(110,Math.min(mapWidth-110,x));
  g.save();g.translate(tx,y+30);g.scale(sx,sy);
  g.strokeText(s.name,0,0,212);g.fillText(s.name,0,0,212);g.restore();
 }
}
