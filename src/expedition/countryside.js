import {createArmoryRenderer,normalizeOutfit} from '../armory-renderer.js?v=2026-12-20-population-rate-6122';
import {sampleArmoryClip} from '../character-motion.js?v=2026-12-20-population-rate-6122';
import {formation,scale} from './travel.js?v=walk1';
import {X,Y,paint} from './map.js?v=walk1';
import {W,H,randomStream,open} from './world.js?v=walk1';

const gear={bruiser:['head-01','armor-01'],rogue:['head-02','armor-02'],ranged:['head-06','armor-03']};
export function makeParty(renderer=createArmoryRenderer()){
 return {prepare:()=>renderer.prepare(),members:formation.map(({type,dx,dy},index)=>{
  const [head,armor]=gear[type],outfit=normalizeOutfit({head,armor,outer:''});
  return {dx,dy,frame:(s,walking)=>{
   const phase=(Math.floor(s.distance/6)+index*4)%12;
   const pose=sampleArmoryClip(type+(walking?'Walk':'Idle'),walking?phase/12:0);
   return renderer.frame(outfit,'#277ca5',pose,type);
  }};
 })};
}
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
  scenery.push({x:X(s.id),y:Y(s.id)-(lot?13:9),sprite:s.sprite,size:s.kind==='start'?15:28});
 }
 return {base,patches,scenery};
}
export function renderCountry(g,view,country,art,party,s,walking,goal){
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
 const layers=country.scenery.filter(p=>visible(p,36));
 for(const member of party.members)layers.push({x:s.x/scale+member.dx,y:s.y/scale+member.dy,member});
 for(const p of layers.sort((a,b)=>a.y-b.y)){
  const {x,y,size,sprite,member}=p;
  g.save();g.translate(x,y);
  const r=member?2.8:size*.35;
  g.fillStyle='#30201152';g.beginPath();g.ellipse(0,0,r,r*.26,0,0,7);g.fill();
  if(member){
   g.scale(s.facing,1);
   g.fillStyle='#2782b6';g.strokeStyle='#291c1a';g.lineWidth=.25;
   g.beginPath();g.ellipse(0,0,2.55,.8,0,0,7);g.fill();g.stroke();
   g.drawImage(member.frame(s,walking),-4,-7,8,9);
  }else{
   if(layers.some(a=>a.member&&a.y<y&&y-a.y<size&&Math.abs(a.x-x)<size*.47))g.globalAlpha=.42;
   g.drawImage(art,sprite%4*264,Math.floor(sprite/4)*235,264,235,-size/2,-size*.89,size,size*.89);
  }
  g.restore();
 }
 g.restore();
}
