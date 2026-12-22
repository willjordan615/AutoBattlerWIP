import {sources,heatAt} from './heat.js?v=expansion1';
// The menu owns the roster, spawning, combat tick, deaths and difficulty.
// Supply only world positions and the engine's existing exploration goals.
import {createMenuEncounter,readMenuRun,menuDifficulty} from '../browser/menu-encounter.js?v=2026-12-20-population-rate-6122';
import {rng,distance} from '../simulation.js?v=engine-360-r16';
import {physicalLineClear} from '../engine/navigation.js?v=engine-360-r16';
import {visible,sightRadius} from './cover.js?v=brush1';
import {deploy} from './travel.js?v=expansion1';

export function encounter(arena,origin,seed,storage,cycle){
 const saved=readMenuRun(storage);
 const starts=saved.squad.map((_,i)=>({x:origin.x+(i-(saved.squad.length-1)/2)*64,y:origin.y}));
 const live=createMenuEncounter(saved.squad,seed,saved.outfit,{arena,starts});
 const state=live.battle,team=state.units.slice();
 state.exploration={partyOwner:0,awarenessDistance:sightRadius,goals:{},patrols:{}};
 const b={stance:"Normal",cycle,live,state,team,arena,seed,random:rng(seed^1783),nextGroup:0,engaged:false};
 return b;
}
export function assignPoint(b,id){
 const goals=b.state.exploration.goals={};
 const party=b.team.filter(u=>u.hp>0);
 const p=id==null?null:deploy(id);
 b.state.exploration.march=['Extract','Flee'].includes(b.directive)?null:p;
 if(!p)return;
 for(const [i,u] of party.entries()){
  goals[u.id]={x:p.x+(i-(party.length-1)/2)*56,y:p.y};
 }
}
// Local expedition has a single squad. Keep full strength at three survivors.
export function packPressure(survivors){
 return survivors>0?Math.min(1,(survivors+1)/4):0;
}
function roam(b){
 const {state,random,arena,team,live}=b;
 const heroes=team.filter(u=>u.hp>0);
 if(!heroes.length)return;
 const patrols=state.exploration.patrols;
 const legal=p=>p.x>50&&p.y>50&&p.x<arena.bounds.right-30&&p.y<arena.bounds.bottom-30&&physicalLineClear(p,p,arena,22);
 const offset=(p,a,d)=>({x:p.x+Math.cos(a)*d,y:p.y+Math.sin(a)*d});
 if(state.time>=b.nextGroup){
  const anchor=heroes[Math.floor(random()*heroes.length)];
  const active=b.cycle?sources(b.cycle,state.time):null;
  const heat=active?heatAt(active,anchor):0;
  // Roll cadence before placement so obstacle retries and pack size cannot alter it.
  b.nextGroup=state.time+(active?9-5*heat:5)+random()*4;
  const pressure=packPressure(heroes.length);
  const base=active?3+Math.round(heat*2)+Math.floor(random()*2):4+Math.floor(random()*3);
  const limit=Math.ceil(menuDifficulty(state.time).cap*pressure);
  const count=Math.round(base*pressure);
  // Retire distant, unengaged patrols only when space for another pack is needed.
  let excess=state.units.filter(u=>u.owner===1).length+count-limit;
  if(excess>0)state.units=state.units.filter(u=>{
   if(excess<=0||u.owner!==1||u.attack||u.focus!=null||heroes.some(h=>distance(u,h)<1600))return true;
   delete patrols[u.id];excess--;return false;
  });
  const available=Math.min(count,limit-state.units.filter(u=>u.owner===1&&u.hp>0).length);
  // Prefer the hot side of the unseen perimeter. Keep the same bounded
  // placement attempts and fall back to cooler ground around obstacles.
  const candidates=[];
  for(let attempt=0;available>0&&attempt<32;attempt++){
   const a=random()*Math.PI*2;
   const start=offset(anchor,a,sightRadius+110+random()*340);
   candidates.push({a,start,weight:active?heatAt(active,start)+random()*.22:0});
  }
  if(active)candidates.sort((a,b)=>b.weight-a.weight);
  for(const {a,start} of candidates){
   const points=Array.from({length:available},(_,i)=>offset(start,a+Math.PI/2,58*(i-(available-1)/2)));
   if(points.some(p=>!legal(p)||state.units.some(u=>distance(p,u)<(u.owner===0?sightRadius+25:65))))continue;
   const bearing=a+Math.PI+(random()-.5)*1.35;
   for(const p of points){
    const u=live.spawnAt({...p,bodyMod:random()<.5?'skeletal':'withered'});
    if(!u)break;
    const dest=offset(p,bearing,620);
    patrols[u.id]=legal(dest)&&physicalLineClear(p,dest,arena,22)?dest:null;
   }
   break;
  }
 }
 for(const u of state.units){
  if(u.owner!==1)continue;
  if(u.lastSeen){
   if(state.time<u.lastSeen.until&&distance(u,u.lastSeen)>8){
    patrols[u.id]=u.lastSeen;continue;
   }
   delete patrols[u.id];delete u.lastSeen;
  }
  if(u.focus!=null){delete patrols[u.id];continue;}
  if(patrols[u.id]&&distance(u,patrols[u.id])>5)continue;
  for(let i=0;i<10;i++){
   const p=offset(u,random()*Math.PI*2,180+random()*480);
   if(legal(p)&&physicalLineClear(u,p,arena,22)){patrols[u.id]=p;break;}
  }
 }
}
// Arrivals leave the active simulation independently, without a death event.
export function evacuate(b){
 if(b.directive!=='Extract')return 0;
 const {goals}=b.state.exploration;
 const out=b.team.filter(u=>u.hp>0&&goals[u.id]&&distance(u,goals[u.id])<45);
 if(!out.length)return 0;
 for(const u of out)delete goals[u.id];
 b.state.units=b.state.units.filter(u=>!out.includes(u));
 b.team=b.team.filter(u=>!out.includes(u));
 b.escaped=(b.escaped||0)+out.length;
 return out.length;
}
export function stepBattle(b){
 roam(b);
 const dead=b.live.step();
 for(const u of b.state.units){
  if(u.owner!==1||u.focus==null)continue;
  const target=b.team.find(a=>a.id===u.focus&&a.hp>0);
  if(target&&visible(b.arena,u,target)){
   u.lastSeen={x:target.x,y:target.y,until:b.state.time+5};
  }
 }
 for(const u of dead)delete b.state.exploration.patrols[u.id];
 b.engaged=b.state.units.some(u=>u.focus!=null||u.attack)||b.state.projectiles.length>0;
 return dead;
}
