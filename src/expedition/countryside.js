import {X,Y,paint} from './map.js?v=brush1';
import {W,H,randomStream,open} from './world.js?v=brush1';

export function prepareCountry(w,art,base){
 base.width=1440;base.height=1920;
 const g=base.getContext('2d');g.scale(2,2);paint(g,w,art,true);
 const rand=randomStream(w.seed^9861),patches=[];
 for(let id=0;id<W*H;id++){
  if(!open(w,id)||w.water.has(id))continue;
  for(let k=0;k<5;k++)patches.push({x:X(id)+rand()*19-9.5,y:Y(id)+rand()*19-9.5,flower:rand()<.09});
 }
 const scenery=w.props.map(p=>({x:X(p.id),y:Y(p.id)+6,sprite:p.sprite,size:p.size*12}));
 for(const s of w.sites){
  const lot=w.blocked.has(s.id-W);
  scenery.push({site:s.id,x:X(s.id),y:Y(s.id)-(lot?13:9),sprite:s.sprite,size:s.kind==='start'?15:28});
 }
 return {base,patches,scenery,fields:w.fields.flatMap(f=>f.patches),wheat:[],opacity:new Map()};
}
export function renderCountry(g,view,country,art,actors,room,goal){
 g.save();g.setTransform(1,0,0,1,0,0);
 const {left,top,z}=view,width=720/z,height=960/z;
 g.drawImage(country.base,left*2,top*2,width*2,height*2,0,0,720,960);
 const visible=(p,pad)=>p.x>left-pad&&p.x<left+width+pad&&p.y>top-pad&&p.y<top+height+pad;
 g.save();g.scale(z,z);g.translate(-left,-top);
 g.lineCap='round';
 for(const p of country.patches){
  if(!visible(p,2))continue;
  const {x,y}=p;
  g.strokeStyle='#18391699';g.lineWidth=.28;g.beginPath();
  g.moveTo(x-.7,y-.6);g.lineTo(x,y);g.lineTo(x+.45,y-.86);g.stroke();
  if(p.flower){g.fillStyle='#fff2ae';g.beginPath();g.arc(x,y-.85,.34,0,7);g.fill();}
 }
 if(goal!=null){
  g.strokeStyle='#fff1a7';g.lineWidth=.34;g.beginPath();g.arc(X(goal),Y(goal),5,0,7);g.stroke();
 }
 const layers=country.scenery.filter(p=>visible(p,36)&&!(room!=null&&p.site===room));
 if(room!=null){
  const stone=country.scenery.find(p=>p.site===room).sprite>=6;
  g.drawImage(country.harvest,stone?384:0,376,384,414,X(room)-13,Y(room)-34,26,26);
 }
 for(const p of layers.sort((a,b)=>a.y-b.y)){
  const {x,y,size,sprite}=p;
  g.save();g.translate(x,y);
  const r=size*.35;
  g.fillStyle='#30201152';g.beginPath();g.ellipse(0,0,r,r*.26,0,0,7);g.fill();

   if(actors.some(a=>a.y<y&&y-a.y<size&&Math.abs(a.x-x)<size*.47))g.globalAlpha=.42;
   g.drawImage(art,sprite%4*264,Math.floor(sprite/4)*235,264,235,-size/2,-size*.89,size,size*.89);
  g.restore();
 }
 g.restore();g.restore();
}

// Composite stalks once so overlapping rows fade as a single canopy.
function canopy(country,index){
 if(country.wheat[index])return country.wheat[index];
 const canvas=document.createElement('canvas');
 canvas.width=352;canvas.height=352;
 const g=canvas.getContext('2d'),rand=randomStream(1729+index);
 for(let j=0;j<6;j++)for(let i=0;i<4;i++){
  const x=52+i*82+rand()*14-7,y=112+j*44+rand()*24-12;
  g.save();g.translate(x,y);if(rand()<.5)g.scale(-1,1);
  g.drawImage(country.harvest,rand()<.5?0:384,38,384,300,-53,-95,106,98);
  g.restore();
 }
 return country.wheat[index]=canvas;
}
export function drawWheat(g,view,country,party,time){
 const {left,top,z}=view;
 const dt=Math.max(0,time-(country.lastTime??time));
 country.lastTime=time;
 g.save();g.setTransform(z,0,0,z,-left*z,-top*z);
 for(const f of country.fields){
  if(f.x>left+720/z||f.x+f.w<left||f.y>top+960/z+2||f.y+f.h<top)continue;
  const inside=party.some(a=>a.x>=f.x&&a.x<=f.x+f.w&&a.y>=f.y&&a.y<=f.y+f.h);
  const target=inside ? .26 : .96;
  const prev=country.opacity.get(f)??target;
  g.globalAlpha=target+(prev-target)*Math.exp(-dt*10);
  country.opacity.set(f,g.globalAlpha);
  g.drawImage(canopy(country,f.id%3),f.x,f.y-1.5,f.w,f.h+1.5);
 }
 g.restore();
}
