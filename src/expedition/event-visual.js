import {doodadCatalog} from "./doodad-catalog.js?v=story-scenes1";
import {X,Y} from './map.js?v=story-scenes1';
import {scale} from './travel.js?v=land1';
export const encounterNames={warden:'Iron Warden',oracle:'Mire Oracle',carrier:'Treasure bearer',bell:'Settlement bell',cache:'Rare cache'};
const eventColors={warden:'#ffb775',oracle:'#c3afff',carrier:'#f8d25c',bell:'#a5e6ec',cache:'#f8d25c'};
let image;
const kinds=Object.keys(encounterNames);
function atlas(){
 if(!image&&typeof Image==='function'){image=new Image();image.src=new URL('../../assets/art/arena-skins/expedition/events.webp?v=risk1',import.meta.url).href;}
 return image;
}
export function prepareEventArt(){
 const a=atlas();
 return a?.decode?.().catch(()=>{});
}
function emblem(g,kind,x,y,size){
 const a=atlas(),i=kinds.indexOf(kind);
 if(a?.complete&&a.naturalWidth&&i>=0){g.drawImage(a,i*64,0,64,64,x-size/2,y-size/2,size,size);return;}
 g.fillStyle=eventColors[kind];g.strokeStyle='#392519';g.lineWidth=Math.max(1,size*.09);
 g.beginPath();g.arc(x,y,size*.36,0,7);g.fill();g.stroke();
 const mark={warden:'W',oracle:'O',carrier:'$',bell:'!',cache:'+'}[kind];
 g.font='bold '+size*.5+'px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#392519';g.fillText(mark,x,y);
}
// Landmarks are public rumors, not live positions of concealed enemies.
export function eventMap(g,events,frame){
 if(!events.length)return;
 g.save();g.translate(frame.x,frame.y);g.scale(frame.zoom,frame.zoom);
 for(const e of events){
  const x=X(e.site),y=Y(e.site);
  g.strokeStyle=eventColors[e.kind];g.lineWidth=4;g.beginPath();g.arc(x,y,23,0,7);g.stroke();
  if(e.title){
   g.strokeStyle='#ff6147';g.lineWidth=5;g.beginPath();g.arc(x,y,31,0,7);g.stroke();
   g.font='bold 15px system-ui';g.textAlign='center';g.strokeStyle='#281817';g.fillStyle='#ffdb96';
   g.strokeText(e.title,x,y-54);g.fillText(e.title,x,y-54);
  }
  emblem(g,e.kind,x,y-24,46);
 }
 g.restore();
}
export function eventAt(events,p){
 return events.find(e=>Math.hypot(p.x-X(e.site),p.y-(Y(e.site)-24))<30);
}
export function eventContacts(g,view,units){
 const {left,top,z,width,height}=view;
 g.save();g.setTransform(1,0,0,1,0,0);
 const size=Math.max(19,Math.min(30,z*3.5));
 for(const u of units){
  if(!Object.hasOwn(encounterNames,u.eventKind)||u.hp<=0)continue;
  const x=(u.x/scale-left)*z,y=(u.y/scale-top)*z-40;
  if(x<0||x>width||y<-20||y>height)continue;
  const fraction=Math.max(0,Math.min(1,u.hp/u.maxHp)),bar=44;
  emblem(g,u.eventKind,x-size*.5-25,y,size);
  g.textAlign='center';g.textBaseline='middle';g.font='bold 17px system-ui';
  g.lineWidth=4;g.strokeStyle='#281809';g.fillStyle=eventColors[u.eventKind];
  const name=encounterNames[u.eventKind];g.strokeText(name,x+5,y);g.fillText(name,x+5,y);
  g.fillStyle='#35211b';g.fillRect(x-bar/2,y+11,bar,5);
  g.fillStyle=eventColors[u.eventKind];g.fillRect(x-bar/2+1,y+12,(bar-2)*fraction,3);
 }
 g.restore();
}

// Reuse the landscape atlases and calibrated crop bounds. Only the visible
// standees supplied by live-view can contribute equipment to the depth sort.
const carried={
 candle:['memorial','candle-cluster',30],wreath:['memorial','wilted-wreath',36],
 coffin:['memorial','coffin',69],urn:['memorial','urn',42],
 banner:['garrison','banner',76],shield:['garrison','cracked-shield',40]
};
const sheets=new Map();
export function escortProps(ctx,units){
 const items=[];
 for(const u of units){
  if(u.hp<=0||!Object.hasOwn(carried,u.eventKind))continue;
  const [kit,name,size]=carried[u.eventKind];
  if(!sheets.has(kit)){
   const sheet=new Image();
   sheet.src='./assets/art/arena-skins/expedition/doodads-'+kit+'.webp?v=story-scenes1';
   sheets.set(kit,sheet);
  }
  const sheet=sheets.get(kit);
  if(!sheet.complete||!sheet.naturalWidth)continue;
  const [sx,sy,w,h]=doodadCatalog[kit].find(a=>a.id===kit+'-'+name).rect;
  const s=size/Math.max(w,h),behind=u.eventKind==='banner';
  const x=u.x+(behind?-16:16),y=u.y-(behind?4:2);
  items.push({y:u.y+(behind?-1:1),order:1,id:u.id,draw(){
   ctx.save();ctx.globalAlpha*=u.menuOpacity??1;
   ctx.drawImage(sheet,sx,sy,w,h,x-w*s/2,y-h*s,w*s,h*s);
   ctx.restore();
  }});
 }
 return items;
}
