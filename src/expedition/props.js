import {furnishing} from './architecture-art.js?v=paint1';
import {scale} from './travel.js?v=navmesh1';
import {containers} from './furniture.js?v=land1';

export function drawContainers(g,main,time,drawChest,image){
 for(const c of containers(main)){
  const empty=c.refillAt!=null;
  const progress=c.search?Math.max(0,Math.min(1,(time-c.search.start)/3)):0;
  const x=c.center.x/scale,y=c.center.y/scale;
  g.save();g.translate(x,y);
  if(!empty&&c.items.some(item=>item.value>=50)){
   const aura=g.createRadialGradient(0,-1,.4,0,-1,3.2);
   aura.addColorStop(0,'#fff6a899');aura.addColorStop(.5,'#ffbc3755');aura.addColorStop(1,'#ffaf0c00');
   g.fillStyle=aura;g.fillRect(-3.3,-4.3,6.6,6.6);
   g.fillStyle='#fff5aa';
   for(const dx of [-1.3,.2,1.25]){
    const dy=-2.5-Math.abs(dx-.1)*.4;
    g.fillRect(dx-.06,dy-.29,.12,.58);g.fillRect(dx-.21,dy-.05,.42,.1);
   }
  }
  if(image){furnishing(g,c,progress,image);g.restore();continue;}
  if(!c.slot){g.restore();drawChest(g,c,progress);continue;}
  const box=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
  const wood=empty?'#634837':'#ad632f',edge=empty?'#907459':'#efac53';
  const h=c.type==='Crate'?2:3;
  box(-1.8,-h,3.6,h+.2,'#2b160e');
  box(-1.62,-h+.18,3.24,h-.15,wood);
  if(c.type==='Crate'){
   box(-1.48,-1.7,2.96,1.55,empty?'#291913':'#864321');
   if(!empty)for(const sign of [-1,1]){
    g.save();g.translate(0,-.95);g.rotate(sign*.48);box(-1.6,-.13,3.2,.26,edge);g.restore();
   }
  }else{
   box(-1.4,-2.55,2.8,2.34,'#391e16');
   if(!empty&&c.type==='Cupboard'){
    for(const dx of [-1.33,.07])box(dx,-2.5,1.26,2.27,wood);
    box(-.3,-1.4,.6,.25,'#ffdc71');
   }else{
    box(-1.5,-1.45,3,.2,edge);
    if(!empty)for(let i=0;i<5;i++)box(-1.16+i*.47,-2.18+i%2,.35,.69,['#a2c7a3','#db854d','#e9be74'][i%3]);
   }
  }
  box(-1.8,-h,3.6,.22,edge);
  if(progress){box(-2,.4,4,.5,'#271409');box(-1.9,.48,3.8*progress,.32,'#ffda76');}
  g.restore();
 }
}

