// Temporary local opportunities. Separate seed stream, no change to the
// guardian schedule or the ordinary loot tables. The shared cache is the
// only source of event rewards, and all danger uses normal undead policy.
import {rng,distance} from '../src/simulation.js';
import {deploy} from '../src/expedition/travel.js';
import {containers} from '../src/expedition/furniture.js';
import {spotted} from '../src/expedition/cover.js';
import {sound} from './extraction-presence.js';

const types={
 fire:{title:'Burning cottage',items:[{name:'Silver pin',kind:'relic',value:22}],danger:true},
 wreck:{title:'Wrecked caravan',items:[{name:'Caravan manifest',kind:'relic',value:26,weight:2},{name:'Health potion',kind:'potion',value:15}]},
 grave:{title:'Grave awakening',items:[{name:'Funerary medallion',kind:'relic',value:35,weight:1}],danger:true},
 distress:{title:'Distressed settlement',items:[{name:'Health potion',kind:'potion',value:15},{name:'Brass key',kind:'relic',value:12}],danger:true}
};
const kinds=Object.keys(types),window=150;
export function environmentPlan(seed,world){
 const random=rng(seed^0x719bdca5),plan=[];
 const homes=world.rooms.filter(s=>s.secondary&&s.settlement!=null);
 const candidates={
  fire:homes.filter(s=>['Farmhouse','Abandoned home','Workshop'].includes(s.role)),
  distress:homes.filter(s=>['Inn','Market','Infirmary'].includes(s.role)),
  wreck:world.stashes.filter(s=>['cart','expedition'].includes(s.kind)),
  grave:[...world.stashes.filter(s=>s.kind==='grave'),...homes.filter(s=>s.role==='Shrine')]
 };
 for(let base=0;base<5400;base+=window){
  // Three geographically distinct opportunities; rotate the omitted type.
  const offset=Math.floor(random()*kinds.length);
  const chosen=[];
  for(let i=0;i<3;i++){
   const kind=kinds[(i+offset)%kinds.length];
   const sites=candidates[kind].filter(s=>chosen.every(p=>distance(deploy(s.id),deploy(p))>1600));
   if(!sites.length)continue;
   const recent=plan.filter(e=>e.start>=base-window).map(e=>e.site);
   const fresh=sites.filter(s=>!recent.includes(s.id)),pool=fresh.length?fresh:sites;
   const s=pool[Math.floor(random()*pool.length)];
   const start=base+8+Math.floor(random()*20);
   plan.push({key:'env-'+base+'-'+kind,kind,title:types[kind].title,site:s.id,lot:s.plan?.lot??s.lot,start,end:Math.min(base+window-8,start+110)});
   chosen.push(s.id);
  }
 }
 return plan;
}
export function createEnvironment(seed,world){
 return {plan:environmentPlan(seed,world),active:[],grants:new Map()};
}
export function updateEnvironment(r){
 const env=r.environment,now=r.clock;
 if(!env)return;
 // Expire only unused event stock. Previously claimed loot is ordinary cargo.
 for(const [key,{cache,end}] of env.grants)if(now>=end){
  cache.items=cache.items.filter(i=>i.eventKey!==key);env.grants.delete(key);
 }
 env.active=env.plan.filter(e=>e.start<=now&&now<e.end);
 const people=r.state.units.filter(u=>u.owner!==1&&u.hp>0);
 for(const e of env.active){
  const point=deploy(e.site);
  if(!people.some(u=>distance(u,point)<1800))continue;
  if(!env.grants.has(e.key)){
   const main=r.stock.caches.get(e.site);
   const cache=main&&containers(main).find(c=>c.refillAt==null);
   if(cache){
    cache.items.push(...types[e.kind].items.map(i=>({...i,eventKey:e.key})));
    env.grants.set(e.key,{cache,end:e.end});
   }
  }
  // A distant disturbance can pull existing idle undead. No new noise
  // stream, no separate pathfinding, no extra actor budget.
  if(types[e.kind].danger&&Math.floor(now)%10===0)sound(r,point,e.kind);
 }
}
export function environmentPressure(r,anchor){
 return r.environment?.active.find(e=>types[e.kind].danger&&distance(anchor,deploy(e.site))<900);
}
export function environmentFrame(r,team){
 return (r.environment?.active??[]).flatMap(e=>{
  const point=deploy(e.site);
  // Public landmarks only; actual local effects require normal sight.
  // Smoke and distant commotion may reveal a coarse landmark, not units.
  const seen=!!spotted(r.arena,team,point);
  const heard=types[e.kind].danger&&team.some(u=>u.hp>0&&distance(u,point)<1300);
  if(!seen&&!heard)return [];
  const cache=r.environment.grants.get(e.key)?.cache;
  return [{key:e.key,kind:e.kind,title:e.title,site:e.site,lot:e.lot,end:e.end,seen,...(seen&&cache?{available:cache.items.some(i=>i.eventKey===e.key)}:{})}];
 });
}
