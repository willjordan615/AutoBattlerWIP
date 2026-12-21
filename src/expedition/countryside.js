import {createArmoryRenderer,normalizeOutfit} from '../armory-renderer.js?v=2026-12-20-population-rate-6122';
import {armoryMotionPose} from '../character-motion.js?v=2026-12-20-population-rate-6122';
import {formation,scale} from './travel.js?v=engine1';
import {X,Y,paint} from './map.js?v=harvest1';
import {W,H,randomStream,open} from './world.js?v=harvest1';

import {ATTACK_TIMING} from '../engine/config.js?v=engine-360-r16';
import {alive,memberPosition} from './cover.js?v=engine1';
const gear={bruiser:['head-01','armor-01'],rogue:['head-02','armor-02'],ranged:['head-06','armor-03']};
export function makeParty(renderer=createArmoryRenderer()){
 return {prepare:async()=>{
   await renderer.prepare();
   const ready=await Promise.all(['skeletal','withered'].map(id=>renderer.prepareBody(id)));
   if(ready.includes(false))throw Error('Undead atlas unavailable');
  },
  enemy:u=>renderer.frame(normalizeOutfit({bodyMod:u.bodyMod,head:'',armor:'armor-02',outer:''}),
   '#ad4030',pose(u),u.type),
  members:formation.map(f=>{
   const [head,armor]=gear[f.type],outfit=normalizeOutfit({head,armor,outer:''});
   return {...f,frame:u=>renderer.frame(outfit,'#277ca5',pose(u),u.type)};
  })};
 function pose(u){
  const a=u.attack;
  return armoryMotionPose({type:u.type,attackPhase:a?.phase,poseElapsed:a?.elapsed,
   attackDuration:a?ATTACK_TIMING[u.type][a.phase]:0,motionBlend:u.walking?1:0,
   gaitPhase:Math.floor(u.stride/6||0)%12*Math.PI/6},0);
 }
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
  scenery.push({site:s.id,x:X(s.id),y:Y(s.id)-(lot?13:9),sprite:s.sprite,size:s.kind==='start'?15:28});
 }
 return {base,patches,scenery,fields:w.fields};
}
export function renderCountry(g,view,country,art,party,s,walking,goal,contacts=[],shots=[]){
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
 const layers=country.scenery.filter(p=>visible(p,36)&&!(s.room!=null&&p.site===s.room));
 if(s.room!=null){
  const stone=country.scenery.find(p=>p.site===s.room).sprite>=6;
  g.drawImage(country.harvest,stone?384:0,376,384,414,s.x/scale-13,s.y/scale-34,26,26);
 }
 for(const f of country.fields){
  if(f.x>left+width||f.x+f.w<left||f.y>top+height+8||f.y+f.h<top)continue;
  g.fillStyle='#c48a39';g.fillRect(f.x,f.y,f.w,f.h);
  for(let j=0;j<10;j++)for(let i=0;i<6;i++){
   const x=f.x+5+i*10+Math.sin(7*i+2*j)*.55,y=f.y+4+j*4+Math.cos(i*5+j*3)*.6;
   if(visible({x,y},12))layers.push({x,y,wheat:true,variant:(i+j)%2});
  }
 }
 for(const member of party.members){
  if(!alive(s,member))continue;
  const at=memberPosition(s,member);
  layers.push({x:at.x/scale,y:at.y/scale,member});
 }
 for(const enemy of contacts)layers.push({x:enemy.x/scale,y:enemy.y/scale,enemy});
 for(const p of layers.sort((a,b)=>a.y-b.y)){
  const {x,y,size,sprite,member}=p;
  g.save();g.translate(x,y);
  if(p.wheat){
   if(layers.some(a=>(a.member||a.enemy)&&y>=a.y&&y-a.y<12&&Math.abs(x-a.x)<9))g.globalAlpha=.08;
   if(p.variant)g.scale(-1,1);
   g.drawImage(country.harvest,384*p.variant,38,384,300,-5.7,-7.6,11.4,8);
   g.restore();continue;
  }
  const r=member||p.enemy?2.8:size*.35;
  g.fillStyle='#30201152';g.beginPath();g.ellipse(0,0,r,r*.26,0,0,7);g.fill();
  if(member||p.enemy){
   const actor=p.enemy||s.fighters[member.type];
   g.scale(Math.cos(actor.facing)<0?-1:1,1);
   g.fillStyle=p.enemy?'#bb4030':'#2782b6';g.strokeStyle='#291c1a';g.lineWidth=.25;
   g.beginPath();g.ellipse(0,0,2.55,.8,0,0,7);g.fill();g.stroke();
   g.drawImage(p.enemy?party.enemy(p.enemy):member.frame(actor),-4,-7,8,9);
   g.fillStyle='#2a1914';g.fillRect(-2.5,-7.6,5,.53);
   g.fillStyle=p.enemy?'#f55643':'#73dd87';g.fillRect(-2.5,-7.6,5*actor.hp/actor.maxHp,.53);
  }else{
   if(layers.some(a=>a.member&&a.y<y&&y-a.y<size&&Math.abs(a.x-x)<size*.47))g.globalAlpha=.42;
   g.drawImage(art,sprite%4*264,Math.floor(sprite/4)*235,264,235,-size/2,-size*.89,size,size*.89);
  }
  g.restore();
 }
 for(const shot of shots){
  const x=shot.x/scale,y=shot.y/scale-2;
  g.strokeStyle='#522818';g.lineWidth=.36;g.beginPath();g.moveTo(x,y);
  g.lineTo(x-1.8*shot.vx,y-1.8*shot.vy);g.stroke();
 }
 g.restore();
}
