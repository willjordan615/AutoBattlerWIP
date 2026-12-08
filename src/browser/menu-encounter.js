// Presentation-only encounter: no match object, authoritative RNG, draft or scoring.
import {ARENAS,CHASSIS,STEP,spawn,tick,makeChassis,rng,bound,radiusOf} from '../simulation.js?v=engine-360-r16';

const KEY='ab-menu-squad-v1';
const TYPES=Object.keys(CHASSIS);
export const MENU_ENEMY_CAP=5;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const copy=v=>JSON.parse(JSON.stringify(v));
const fallback=()=>TYPES.map(makeChassis);
export function menuSquad(squad){
 if(!Array.isArray(squad)||!squad.length||squad.length>3)return fallback();
 try{return squad.map(c=>{
  if(!Object.hasOwn(CHASSIS,c?.type))throw Error('chassis');
  const base=makeChassis(c.type);
  for(const key of ['mods','weights']){
   if(!c[key]||typeof c[key]!=='object'||Array.isArray(c[key]))throw Error(key);
   for(const [k,v] of Object.entries(c[key])){
    if(!Number.isFinite(v)||Math.abs(v)>100||!Object.hasOwn(base[key],k))throw Error(key);
    base[key][k]=v;
   }
  }
  if(!Array.isArray(c.passives)||!Array.isArray(c.modules))throw Error('loadout');
  return {...base,passives:copy(c.passives),modules:copy(c.modules),
   ...(c.tactics?{tactics:copy(c.tactics)}:{}),...(c.tacticsProfile?{tacticsProfile:copy(c.tacticsProfile)}:{})};
 });}catch{return fallback();}
}
export function readMenuSquad(storage){try{return menuSquad(JSON.parse(storage.getItem(KEY)));}catch{return fallback();}}
export function saveMenuSquad(storage,squad){
 if(!Array.isArray(squad)||!squad.length||squad.length>3)return;
 try{storage.setItem(KEY,JSON.stringify(menuSquad(squad)));}catch{}
}
function mook(type){
 const c=makeChassis(type);
 // Weak sparring opponents only. Never change the actual chassis catalog.
 c.mods.damage=(3-CHASSIS[type].damage)/2;
 return c;
}
export function createMenuEncounter(squad,seed=1){
 const random=rng(seed),heroes=menuSquad(squad);
 const players=[{name:'Your squad',hp:100,squad:heroes},{name:'Challengers',hp:100,squad:[mook('bruiser')]}];
 const battle=spawn(players,ARENAS[0],seed,1);
 battle.units=battle.units.filter(u=>u.owner===0);
 for(const [i,u] of battle.units.entries()){
  u.x=360+(i-(heroes.length-1)/2)*44;u.y=190;
  bound(u,battle.arena);
 }
 const retired=new Map();let nextSpawn=0;
 function addEnemy(opening=false){
  const slot=Array.from({length:MENU_ENEMY_CAP},(_,i)=>100+i).find(id=>
   !battle.units.some(u=>u.id===id)&&!(retired.get(id)>battle.time)&&
   !battle.projectiles.some(p=>p.source?.id===id||p.targetId===id));
  if(slot===undefined)return false;
  const type=!opening&&random()<.10?'ranged':random()<.55?'bruiser':'rogue',chassis=mook(type);
  // Reuse the ordinary unit initializer rather than duplicating engine fields.
  const enemy=spawn([{name:'You',hp:100,squad:[makeChassis('bruiser')]},
   {name:'Challengers',hp:100,squad:[chassis]}],battle.arena,Math.floor(random()*0x100000000),1).units[1];
  enemy.id=slot;enemy.hp=enemy.maxHp=22+Math.floor(random()*16);
  // Feed opponents into the current action, not an invisible arena edge.
  const allies=battle.units.filter(u=>u.owner===0&&u.hp>0);
  if(!allies.length)return false;
  const cx=allies.reduce((n,u)=>n+u.x,0)/allies.length,cy=allies.reduce((n,u)=>n+u.y,0)/allies.length;
  const anchor=allies.reduce((best,u)=>Math.hypot(u.x-cx,u.y-cy)<Math.hypot(best.x-cx,best.y-cy)?u:best);
  let placed=false;
  for(let attempt=0;attempt<12;attempt++){
   // Opening challengers arrive from the upper part of the visible scene.
   const angle=opening?-Math.PI/2+(slot===100?-.55:.55)+(random()-.5)*.2:random()*Math.PI*2;
   const distance=opening?50+random()*8:72+random()*35;
   enemy.x=anchor.x+Math.cos(angle)*distance;enemy.y=anchor.y+Math.sin(angle)*distance;
   bound(enemy,battle.arena);
   if(battle.units.some(u=>u.hp>0&&Math.hypot(u.x-enemy.x,u.y-enemy.y)<radiusOf(u)+radiusOf(enemy)+7))continue;
   enemy.facing=Math.atan2(anchor.y-enemy.y,anchor.x-enemy.x);placed=true;break;
  }
  if(!placed)return false;
  battle.units.push(enemy);return true;
 }
 addEnemy(true);addEnemy(true);nextSpawn=.65;
 function step({holdSpawns=false}={}){
  // The regular tick retains its ordinary fixed timestep. Its round result is
  // deliberately discarded; this state never enters match orchestration.
  if(!holdSpawns&&battle.time>=nextSpawn){
   addEnemy();nextSpawn=battle.time+.55+random()*.65;
  }
  tick(battle,STEP);
  for(const u of battle.units)if(u.owner===0){u.hp=u.maxHp;u.reported=false;}
  const defeated=battle.units.filter(u=>u.owner===1&&u.hp<=0);
  for(const u of defeated)retired.set(u.id,battle.time+1.2);
  battle.units=battle.units.filter(u=>u.hp>0);
  battle.visualEvents=battle.visualEvents.filter(e=>!(e.owner===0&&(e.kind==='damage'||e.kind==='dotDamage'))&&
   !(e.kind==='defeatCredit'&&e.targetId<100));
  battle.events.length=0;battle.eliminations.length=0;
  return defeated;
 }
 return {battle,step};
}
export function menuCamera({aspect,headroom=0,units,previous=null,staticView=false}){
 aspect=Number.isFinite(aspect)&&aspect>0?aspect:720/(520+headroom);
 const fullHeight=520+headroom,viewHeight=aspect<.9?Math.min(fullHeight,460):fullHeight,width=Math.min(720,viewHeight*aspect),height=Math.min(viewHeight,720/aspect);
 const squad=units.filter(u=>u.owner===0&&u.hp>0);
 const x=squad.length?squad.reduce((s,u)=>s+u.x,0)/squad.length:360;
 const y=squad.length?squad.reduce((s,u)=>s+u.y,0)/squad.length:260;
 const left=clamp(x-width*(aspect>1.2?.37:.5),0,720-width);
 const top=clamp(y-height*(aspect>1.2?.58:.36),-headroom,520-height);
 const smooth=(a,b)=>staticView||!Number.isFinite(a)?b:a+(b-a)*.09;
 return {width,height,zoom:1,left:clamp(smooth(previous?.left,left),0,720-width),
  top:clamp(smooth(previous?.top,top),-headroom,520-height)};
}
