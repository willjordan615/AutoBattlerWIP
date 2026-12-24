import {classifySpawn} from './extraction-spawning.js';
import {deploy} from '../src/expedition/travel.js';
import {distance} from '../src/simulation.js';

const vigil=['warden','candle','wreath','coffin','candle','oracle','wreath','candle'];
const ashes=['warden','banner','candle','urn','wreath','oracle','candle','banner'];
const guard=['warden','oracle','banner','shield','shield','banner'];
const posts=[[0,66],[0,-104],[-135,-50],[-94,116],[94,116],[135,-50]];

// Offset the outbound and return files so the head can pass the tail.
// Sample by arc length to preserve spacing through corners.
function circuit(route){
 const corners=[];
 for(let i=0;i<route.length;i++){
  const a=route.at(i-1),b=route[i],c=route[(i+1)%route.length];
  const left={x:(a.y-b.y)/8,y:(b.x-a.x)/8};
  const right={x:(b.y-c.y)/8,y:(c.x-b.x)/8};
  if(a===c||a.x===c.x&&a.y===c.y){
   corners.push({x:b.x+left.x,y:b.y+left.y},{x:b.x+right.x,y:b.y+right.y});
  }else{
   corners.push({x:b.x+(left.x||right.x),y:b.y+(left.y||right.y)});
  }
 }
 const points=[];
 for(let i=0;i<corners.length;i++){
  const a=corners[i],b=corners[(i+1)%corners.length],n=Math.round(distance(a,b)/50);
  for(let j=0;j<n;j++)points.push({x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n});
 }
 return points;
}

export function assemble(r,e,people,spawn){
 const home=deploy(e.site),moving=e.patrol.length>0;
 if(e.slot!==0||!people.some(u=>distance(u,home)<2200))return;
 if([...r.dynamic.actors.values()].some(a=>a.kind==='warden'||a.kind==='oracle'||a.formation))return;
 const roles=moving?(e.start<3000?vigil:ashes):guard;
 const occupied=r.state.units;
 if(occupied.filter(u=>u.owner===1&&u.chassis.aiPolicy==='shambler').length+roles.length-2>36)return;
 const partner=r.dynamic.plan.find(a=>a.encounter===e.encounter&&a.slot===1);
 const path=moving?circuit(e.patrol):posts.map(([x,y])=>({x:home.x+x,y:home.y+y}));
 // Admit a complete tableau out of sight or defer the whole group.
 for(let lead=moving?14:0;lead<path.length;lead+=moving?4:path.length){
  const slots=roles.map((role,i)=>moving?lead-2*i:i);
  if(!slots.every(j=>classifySpawn(r,path[j],people,occupied)))continue;
  const formation={path,moving,lead,wait:r.clock};
  roles.forEach((role,i)=>{
   const actor=role==='warden'?e:role==='oracle'?partner:
    {...e,kind:role,key:e.encounter+'/escort/'+i,slot:i+2,escort:true};
   spawn(r,{...actor,formation,rank:i},people,path[slots[i]]);
  });
  return;
 }
}

export function advanceFiles(r){
 const groups=new Map();
 for(const [id,e] of r.dynamic.actors){
  const f=e.formation;
  if(!f?.moving)continue;
  const u=r.state.units.find(a=>a.id===id);
  if(!u||u.hp<=0)continue;
  if(!groups.has(f))groups.set(f,[]);
  groups.get(f).push({u,e});
 }
 for(const [f,group] of groups){
  const ready=group.filter(({u,e})=>distance(u,station(e))<18).length;
  if(!ready||ready<group.length&&r.clock-f.wait<5)continue;
  f.lead=(f.lead+1)%f.path.length;f.wait=r.clock;
 }
}
export function station({formation:f,rank}){
 return f.path[f.moving?(f.lead-2*rank+f.path.length)%f.path.length:rank];
}
