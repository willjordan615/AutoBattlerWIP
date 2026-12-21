import {X,Y,paint} from './map.js?v=harvest1';
import {W,H,randomStream,open} from './world.js?v=harvest1';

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
 return {base,patches,scenery,fields:w.fields};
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
  g.strokeStyle='#43582465';g.lineWidth=.28;g.beginPath();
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
 for(const f of country.fields){
  if(f.x>left+width||f.x+f.w<left||f.y>top+height+8||f.y+f.h<top)continue;
  g.fillStyle='#c48a39';g.fillRect(f.x,f.y,f.w,f.h);
  for(let j=0;j<10;j++)for(let i=0;i<6;i++){
   const x=f.x+5+i*10+Math.sin(7*i+2*j)*.55,y=f.y+4+j*4+Math.cos(i*5+j*3)*.6;
   if(visible({x,y},12))layers.push({x,y,wheat:true,variant:(i+j)%2});
  }
 }
 for(const p of layers.sort((a,b)=>a.y-b.y)){
  const {x,y,size,sprite}=p;
  g.save();g.translate(x,y);
  if(p.wheat){
   if(actors.some(a=>y>=a.y&&y-a.y<12&&Math.abs(x-a.x)<9))g.globalAlpha=.08;
   if(p.variant)g.scale(-1,1);
   g.drawImage(country.harvest,384*p.variant,38,384,300,-5.7,-7.6,11.4,8);
   g.restore();continue;
  }
  const r=size*.35;
  g.fillStyle='#30201152';g.beginPath();g.ellipse(0,0,r,r*.26,0,0,7);g.fill();

   if(actors.some(a=>a.y<y&&y-a.y<size&&Math.abs(a.x-x)<size*.47))g.globalAlpha=.42;
   g.drawImage(art,sprite%4*264,Math.floor(sprite/4)*235,264,235,-size/2,-size*.89,size,size*.89);
  g.restore();
 }
 g.restore();g.restore();
}
