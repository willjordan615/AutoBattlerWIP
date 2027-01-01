import {drawStoryScene} from './doodad-renderer.js?v=story-scenes1';
import {advertised} from './story-sites.js?v=land1';
import {drawBuilding} from './building-art.js?v=architecture7';
import {drawRuin} from './ruins.js?v=architecture6';
import {paintTerrain} from './terrain-art.js?v=polish16i';
import {col,row,W,H,mapWidth,mapHeight} from './world.js?v=land1';
import {storyArtwork} from './story-art.js?v=story-scenes1';
import {drawStoryProp} from "./story-visual.js?v=mobile15d";
export {prepareStoryArt} from "./story-visual.js?v=mobile15d";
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
 const artwork=storyArtwork(w).props;
 for(const p of w.props){
  const story=artwork.get(p.id);
  if(story&&(drawStoryScene(g,story.scene,X(p.id),Y(p.id)+10,30)||drawStoryProp(g,story.kind,X(p.id),Y(p.id)+10,30,story.art)))continue;
  if(!p.settlement||p.settlement==='orchard')stamp(p.settlement==='orchard'?0:p.sprite,X(p.id),Y(p.id)+10,p.size*20);
 }
 for(const s of w.stashes.filter(advertised)){
  oval(X(s.id),Y(s.id),7,5,'#4e3826');oval(X(s.id),Y(s.id),5,3,'#e0bd76');
 }
 for(const s of w.rooms){
  const size=s.kind==='house'?34:52;
  g.save();g.translate(X(s.plan.lot),Y(s.plan.lot));
  g.scale(size*sx/400,size*sy/400);drawBuilding(g,s.plan,false,architecture,{close:false});g.restore();
 }
 for(const s of w.sites){
  const x=X(s.id),y=Y(s.id);
  if(s.kind==='ruin'){drawRuin(g,x,y,62);continue;}
  if(!s.plan){
  oval(x,y,36,13,'#503527');oval(x,y,32,10,s.kind==='exit'?'#33c2b2':s.kind==='start'?'#7cb2e8':'#ffce54');
  }
  const post=s.kind==='start';
  if(!s.plan)stamp(s.sprite,x,y,post?82:72);
  if(joining&&!post)continue;
  g.font=post?'bold 36px system-ui,sans-serif':'bold 30px system-ui,sans-serif';g.textAlign='center';g.fillStyle='#fff4cf';g.strokeStyle='#352317';g.lineWidth=6;g.lineJoin='round';
  const tx=Math.max(110,Math.min(mapWidth-110,x));
  g.save();g.translate(tx,y+30);g.scale(sx,sy);
  g.strokeText(s.name,0,0,212);g.fillText(s.name,0,0,212);g.restore();
 }
}

// The cached tactical background shows landmarks, not live stock. Overlay only
// the current sight-filtered server cache frame, including hidden discoveries.
export function markSearches(g,caches){
 for(const c of caches){
  const x=X(c.center.id),y=Y(c.center.id);
  g.beginPath();g.ellipse(x,y,8,6,0,0,7);
  g.fillStyle=c.refillAt!=null?'#776e59':'#e0bd76';g.fill();
  g.strokeStyle='#4e3826';g.lineWidth=2;g.stroke();
 }
}

export function fillPlaces(select,world){
 select.replaceChildren(new Option('Landmark',''));
 for(const s of [...world.sites,...world.cottages])select.add(new Option(s.name+' · '+(world.rooms.includes(s)?'enterable':s.kind),String(s.id)));
 for(const s of world.stashes.filter(advertised))select.add(new Option(s.name+' · scavenging',String(s.id)));
 world.fields.forEach((f,i)=>select.add(new Option('Wheat field '+(i+1),String(f.id))));
}


export function markOccupied(g,sheet,ground,occupied){
 g.save();
 g.translate(sheet.x,sheet.y);
 g.scale(ground.width/mapWidth,ground.height/mapHeight);
 g.textAlign='center';g.font='bold 32px sans-serif';
 for(const id of occupied){
  const x=X(id),y=Y(id),tx=Math.max(110,Math.min(mapWidth-110,x));
  g.beginPath();g.roundRect(x-43,y-75,86,89,15);
  g.strokeStyle='#400e10';g.lineWidth=9;g.stroke();
  g.strokeStyle='#ff443e';g.lineWidth=5;g.stroke();
  g.fillStyle='#921c21';g.fillRect(tx-97,y+46,194,42);
  g.fillStyle='#fff';g.fillText('Occupied',tx,y+78);
 }
 g.restore();
}

export function drawMapSheet(g,sheet,ground,canvas){
 g.fillStyle='#211810';
 g.fillRect(0,0,canvas.width,canvas.height);
 // A restrained map-sheet edge frames the fitted geography without changing projection.
 g.fillStyle='#493826';g.fillRect(sheet.x-2,sheet.y-2,ground.width+4,ground.height+4);
 g.drawImage(ground,sheet.x,sheet.y,ground.width,ground.height);
}
