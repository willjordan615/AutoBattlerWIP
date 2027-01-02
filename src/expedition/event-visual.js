import {doodadCatalog} from "./doodad-catalog.js?v=story-scenes1";
import {X,Y} from './map.js?v=extraction-broadcast-637';
import {scale} from './travel.js?v=navmesh1';
export const encounterNames={warden:'Iron Warden',oracle:'Mire Oracle',carrier:'Treasure bearer',bell:'Settlement bell',cache:'Rare cache',ringer:'Bell-ringer'};
const eventColors={warden:'#ffb775',oracle:'#c3afff',carrier:'#f8d25c',bell:'#a5e6ec',cache:'#f8d25c',ringer:'#a5e6ec'};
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
 if(kind==='ringer')kind='bell';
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
  emblem(g,e.title==='Bell Tower'?'bell':e.kind,x,y-24,46);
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
  const name=u.eventLabel??encounterNames[u.eventKind];g.strokeText(name,x+5,y);g.fillText(name,x+5,y);
  g.fillStyle='#35211b';g.fillRect(x-bar/2,y+11,bar,5);
  g.fillStyle=eventColors[u.eventKind];g.fillRect(x-bar/2+1,y+12,(bar-2)*fraction,3);
 }
 g.restore();
}

// Reuse the landscape atlases and calibrated crop bounds. Only the visible
// standees supplied by live-view can contribute equipment to the depth sort.
const carried={
 lantern:['camp','lantern',36],sack:['caravan','grain-sack',42],wagon:['caravan','hay-handcart',85],
 barrel:['trade','barrel',42],bow:['woodland','hunting-bow',48],spade:['memorial','spade',52],
 barricade:['garrison','broken-barrier',80],arrows:['garrison','arrows',38],
 scales:['trade','balance-scale',48],chest:['caravan','damaged-chest',54],
 brazier:['siege','extinguished-brazier',56],chain:['siege','chain-coil',37],pick:['harvest','scythe',56],
 candle:['memorial','candle-cluster',30],wreath:['memorial','wilted-wreath',36],
 coffin:['memorial','coffin',69],urn:['memorial','urn',42],
 banner:['garrison','banner',76],shield:['garrison','cracked-shield',40]
};
const sheets=new Map();
export function escortProps(ctx,units){
 const items=[];
 for(const u of units){
  if(u.hp<=0)continue;
  const anchor=u.propSite??u;
  if(u.eventKind==='ringer'){
   items.push({y:anchor.y-1,order:1,id:u.id,draw(){
    ctx.save();ctx.globalAlpha*=u.menuOpacity??1;ctx.translate(anchor.x,anchor.y);
    ctx.strokeStyle='#372328';ctx.lineWidth=4;ctx.fillStyle='#915334';
    for(const x of [-40,30]){ctx.fillRect(x,-106,10,106);ctx.strokeRect(x,-106,10,106);}
    ctx.fillRect(-49,-109,98,14);ctx.strokeRect(-49,-109,98,14);
    ctx.fillStyle='#ffca60';ctx.beginPath();ctx.arc(0,-52,6,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(-25,-55);ctx.bezierCurveTo(-10,-70,-25,-93,0,-93);
    ctx.bezierCurveTo(25,-93,10,-70,25,-55);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.strokeStyle='#fff2ab';ctx.beginPath();ctx.moveTo(-12,-65);ctx.lineTo(-9,-80);ctx.stroke();
    ctx.restore();
   }});
   continue;
  }
  if(!Object.hasOwn(carried,u.eventKind))continue;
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
  const x=anchor.x+(behind?-16:16),y=anchor.y-(behind?4:2);
  items.push({y:anchor.y+(behind?-1:1),order:1,id:u.id,draw(){
   ctx.save();ctx.globalAlpha*=u.menuOpacity??1;
   ctx.drawImage(sheet,sx,sy,w,h,x-w*s/2,y-h*s,w*s,h*s);
   ctx.restore();
  }});
 }
 return items;
}
