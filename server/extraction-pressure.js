import {distance} from '../src/simulation.js';
import {physicalLineClear} from '../src/engine/navigation.js';
import {sightRadius,visible} from '../src/expedition/cover.js';
import {heatAt,sources} from '../src/expedition/heat.js';

// Four map tiles per side. A squad contributes once, even across a border.
// Existing nearby patrols count against both budgets at a seam.
export const chunkOf=u=>Math.floor(u.x/1600)+9*Math.floor(u.y/1600);
export function occupancy(parties){
 const cells=new Map();
 for(const p of parties){
  const alive=p.team.filter(u=>u.hp>0);
  if(!alive.length||p.done)continue;
  const anchor=alive[Math.floor(alive.length/2)],key=chunkOf(anchor);
  if(!cells.has(key))cells.set(key,[]);
  cells.get(key).push(anchor);
 }
 return cells;
}
export function wave(n,time,heat=0){
 if(!n)return null;
 // A common clock prevents crossing a border from rerolling the quiet window.
 const phase=time%90;
 if(phase<(n===1?15:5)||phase>=(n===1?55:78))return null;
 return {interval:Math.max(5,16-3*(n-1)-4*heat),size:Math.min(6,n+1+Math.round(heat*2)),cap:Math.min(24,5*n+2)};
}
const offset=(p,a,d)=>({x:p.x+Math.cos(a)*d,y:p.y+Math.sin(a)*d});
export function patrols(run){
 const {state,arena,random,factory,clock,cooldown}=run;
 const heroes=state.units.filter(u=>u.owner!==1&&u.hp>0);
 const legal=p=>p.x>32&&p.y>32&&p.x<arena.bounds.right-32&&p.y<arena.bounds.bottom-32&&physicalLineClear(p,p,arena,22);
 const paths=state.exploration.patrols;
 const zombies=[];
 state.units=state.units.filter(u=>{
  if(u.owner!==1)return true;
  if(!u.attack&&!heroes.some(h=>distance(u,h)<2100)){delete paths[u.id];return false;}
  zombies.push(u);
  const target=heroes.find(h=>h.id===u.focus);
  if(target&&visible(arena,u,target)){
   u.lastSeen={x:target.x,y:target.y,until:state.time+5};delete paths[u.id];
  }else if(u.lastSeen?.until>state.time&&distance(u,u.lastSeen)>10)paths[u.id]=u.lastSeen;
  else if(!paths[u.id]||distance(u,paths[u.id])<10){
   const dest=offset(u,random()*Math.PI*2,200+400*random());
   if(legal(dest)&&physicalLineClear(u,dest,arena,22))paths[u.id]=dest;
  }
  return true;
 });
 const hot=sources(run.stock.cycle,clock);
 for(const [key,group] of occupancy(run.parties.values())){
  if(zombies.length>=36||clock<(cooldown.get(key)??0))continue;
  const anchor=group[Math.floor(random()*group.length)];
  const w=wave(group.length,clock,heatAt(hot,anchor));
  if(!w||group.every(u=>u.nextPack>clock))continue;
  const nearby=zombies.filter(u=>distance(u,anchor)<1500).length;
  const count=Math.min(w.size,w.cap-nearby,36-zombies.length);
  if(count<=0)continue;
  const candidates=[];
  for(let i=0;i<24;i++){
   const a=random()*Math.PI*2,p=offset(anchor,a,sightRadius+100+random()*220);
   if(!legal(p)||heroes.some(h=>distance(h,p)<sightRadius+32))continue;
   candidates.push({a,p,weight:heatAt(hot,p)+random()*.25});
  }
  const best=candidates.sort((a,b)=>b.weight-a.weight)[0];
  if(!best)continue;
  const {p,a}=best;
  let added=0;
  for(let i=0;i<count;i++){
   const pos=offset(p,a+Math.PI/2,58*(i-(count-1)/2));
   if(!legal(pos)||heroes.some(h=>distance(h,pos)<sightRadius+20))continue;
   // The template supplies the same shamblers as the menu, with bounded
   // difficulty for newcomers late in a map.
   factory.state.time=Math.min(95,clock%600);
   const u=factory.live.spawnAt({...pos,bodyMod:random()<.5?'skeletal':'withered'});
   if(!u)continue;
   factory.state.units.pop();
   u.id=run.nextId++;u.menuSpawnTime=state.time;
   state.units.push(u);zombies.push(u);added++;
   paths[u.id]={x:anchor.x,y:anchor.y};
  }
  if(added){
   cooldown.set(key,clock+w.interval);
   for(const u of group)u.nextPack=clock+w.interval;
  }
 }
}
