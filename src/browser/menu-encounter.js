// Isolated survival encounter: no match object, authoritative RNG, draft or scoring.
import {ARENAS,CHASSIS,STEP,spawn,tick,makeChassis,rng,bound,radiusOf,ATTACK_TIMING,attackTimeScale,attackWindup} from '../simulation.js?v=engine-360-r16';

import {validateSeatOutfits,outfitForChassis} from '../armory-outfit.js?v=2026-12-20-population-rate-6122';

import {createMenuTerrain} from './menu-terrain.js?v=2026-12-20-population-rate-6122';

const KEY='ab-menu-squad-v1';
const TYPES=Object.keys(CHASSIS);
export const MENU_ENEMY_CAP=30;
export const MENU_OPENING_ENEMIES=6;
export const MENU_FADE_SECONDS=.55;
export function menuSpawnOpacity(u,time){
 if(u.owner!==1||!Number.isFinite(u.menuSpawnTime))return 1;
 const t=Math.max(0,Math.min(1,(time-u.menuSpawnTime)/MENU_FADE_SECONDS));
 return t*t*(3-2*t);
}
export const MENU_ENEMY_BODY='withered';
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
const emptyRecord=()=>({seconds:0,kills:0});
export function readMenuRun(storage){
 try{
  const raw=JSON.parse(storage.getItem(KEY));
  if(Array.isArray(raw))return {squad:menuSquad(raw),outfit:null,record:emptyRecord()};
  const record=raw?.record;
  const safeInt=n=>Number.isSafeInteger(n)&&n>=0?n:0;
  return {squad:menuSquad(raw?.squad),outfit:validateSeatOutfits(raw?.outfit),record:{seconds:safeInt(record?.seconds),kills:safeInt(record?.kills)}};
 }catch{return {squad:fallback(),outfit:null,record:emptyRecord()};}
}
export function readMenuSquad(storage){return readMenuRun(storage).squad;}
const buildKey=run=>JSON.stringify([run.squad,run.outfit]);
export function saveMenuSquad(storage,squad,outfit=null){
 if(!Array.isArray(squad)||!squad.length||squad.length>3)return;
 try{
  const prior=readMenuRun(storage),run={squad:menuSquad(squad),outfit:validateSeatOutfits(outfit),record:emptyRecord()};
  if(buildKey(prior)===buildKey(run))run.record=prior.record;
  storage.setItem(KEY,JSON.stringify(run));
 }catch{}
}
export function recordMenuSurvival(storage,run,seconds,kills){
 try{
  const current=readMenuRun(storage);
  if(buildKey(current)!==buildKey(run))return;
  const record={seconds:Math.max(current.record.seconds,Math.floor(seconds)),kills:Math.max(current.record.kills,kills)};
  if(record.seconds!==current.record.seconds||record.kills!==current.record.kills)storage.setItem(KEY,JSON.stringify({...current,record}));
 }catch{}
}
// No enemy stat changes outside this isolated mode. Soft start, then a smooth
// ramp over several minutes; bound simultaneous actors and keep shambling speed.
export function menuDifficulty(seconds){
 const t=Math.max(0,seconds-20);
 return {hp:Math.min(280,10+.14*t+.0003*t*t),damage:Math.min(34,1+.025*t),
  speed:Math.min(32,24+.014*t),cap:Math.min(MENU_ENEMY_CAP,12+Math.floor(t/12)),
  interval:Math.max(.30,.60-t*.0015),batch:Math.min(4,2+Math.floor(t/60)),wave:1+Math.floor(Math.max(0,seconds)/30)};
}
function mook(type,d=menuDifficulty(0)){
 const c=makeChassis(type),base=CHASSIS[type];
 c.aiPolicy='shambler';
 c.mods.damage=(d.damage-base.damage)/2;
 c.mods.hp=(d.hp-base.hp)/20;
 c.mods.speed=(d.speed-base.speed)/18;
 c.mods.rate=-2;
 if(type==='ranged')c.mods.range=-5;
 return c;
}
export function createMenuEncounter(squad,seed=1,outfit=null,world=null,stablePreview=false){
 const random=rng(seed),heroes=stablePreview&&squad.length>3?structuredClone(squad):menuSquad(squad);
 const players=[{name:'Your squad',hp:100,squad:heroes},{name:'Challengers',hp:100,squad:[mook('bruiser')]}];
 const battle=spawn(players,ARENAS[0],seed,1),terrain=world?null:createMenuTerrain(battle);
 if(world)battle.arena=world.arena;
 battle.units=battle.units.filter(u=>u.owner===0);
 for(const [i,u] of battle.units.entries()){
  if(heroes.length<=3){u.x=360+(i-(heroes.length-1)/2)*64;u.y=270;}
  if(world)Object.assign(u,world.starts[i]);
  bound(u,battle.arena);
  const fit=outfitForChassis(outfit,u.type);if(fit)u.menuOutfitOverride=fit;
 }
 const retired=new Map();let nextSpawn=0,finishedAt=null,kills=0;
 function addEnemy(openingIndex=null,point=null){
  const opening=openingIndex!==null;
  const difficulty=menuDifficulty(battle.time);
  if(battle.units.filter(u=>u.owner===1&&u.hp>0).length>=difficulty.cap)return false;
  const slot=Array.from({length:MENU_ENEMY_CAP},(_,i)=>Math.max(100,heroes.length)+i).find(id=>
   !battle.units.some(u=>u.id===id)&&!(retired.get(id)>battle.time)&&
   !battle.projectiles.some(p=>p.source?.id===id||p.targetId===id));
  if(slot===undefined)return false;
  const type=point?.type??(!opening&&random()<(battle.time<60?.08:.22)?'ranged':random()<.55?'bruiser':'rogue'),chassis=mook(type,difficulty);
  // Reuse the ordinary unit initializer rather than duplicating engine fields.
  const enemy=spawn([{name:'You',hp:100,squad:[makeChassis('bruiser')]},
   {name:'Challengers',hp:100,squad:[chassis]}],world?ARENAS[0]:battle.arena,Math.floor(random()*0x100000000),1).units[1];
  enemy.id=slot;enemy.bodyModOverride=MENU_ENEMY_BODY;
  if(world){
   if(!point)return false;
   enemy.x=point.x;enemy.y=point.y;bound(enemy,battle.arena);
   if(Math.hypot(enemy.x-point.x,enemy.y-point.y)>.01)return false;
   enemy.bodyModOverride=point.bodyMod||MENU_ENEMY_BODY;
   enemy.menuSpawnTime=battle.time;
   battle.units.push(enemy);
   return enemy;
  }
  // Leave visible approach space around every hero, including after boundary clamping.
  const allies=battle.units.filter(u=>u.owner===0&&u.hp>0);
  if(!allies.length)return false;
  const cx=allies.reduce((n,u)=>n+u.x,0)/allies.length,cy=allies.reduce((n,u)=>n+u.y,0)/allies.length;
  const anchor=allies.reduce((best,u)=>Math.hypot(u.x-cx,u.y-cy)<Math.hypot(best.x-cx,best.y-cy)?u:best);
  let placed=false;
  for(let attempt=0;attempt<36;attempt++){
   // Legal perimeter only, never in the arena interior.
   const edge=opening&&attempt===0?openingIndex%4:Math.floor(random()*4);
   const r=radiusOf(enemy)+3,left=20+r,right=700-r,top=20+r,bottom=500-r;
   const along=.06+random()*.88;
   enemy.x=edge===0?left:edge===1?right:left+(right-left)*along;
   enemy.y=edge===2?top:edge===3?bottom:top+(bottom-top)*along;
   bound(enemy,battle.arena);
   if(Math.min(enemy.x-left,right-enemy.x,enemy.y-top,bottom-enemy.y)>.05)continue;
   if(battle.units.some(u=>u.hp>0&&Math.hypot(u.x-enemy.x,u.y-enemy.y)<(u.owner===0?Math.max(128,radiusOf(u)+radiusOf(enemy)+12):radiusOf(u)+radiusOf(enemy)+12)))continue;
   enemy.facing=Math.atan2(anchor.y-enemy.y,anchor.x-enemy.x);placed=true;break;
  }
  if(!placed)return false;
  enemy.menuSpawnTime=battle.time;
  battle.units.push(enemy);return true;
 }
 if(!world)for(let i=0;i<MENU_OPENING_ENEMIES;i++)addEnemy(i);
 nextSpawn=menuDifficulty(0).interval;
 function step({holdSpawns=false}={}){
  if(finishedAt!==null){battle.time+=STEP;battle.tick++;battle.visualEvents=[];return [];}
  // The regular tick retains its ordinary fixed timestep. Its round result is
  // deliberately discarded; this state never enters match orchestration.
  if(!world&&!holdSpawns&&battle.time>=nextSpawn){
   const d=menuDifficulty(battle.time);
   for(let i=0;i<d.batch;i++)if(!addEnemy())break;
   nextSpawn=battle.time+d.interval+random()*.12;
  }
  const noOpponents=!battle.units.some(u=>u.owner===1&&u.hp>0);
  tick(battle,STEP);
  // Finish recovery when the ordinary engine has no remaining opponents.
  if(!battle.exploration&&noOpponents)for(const u of battle.units){
   if(u.owner!==0||!u.attack)continue;
   if(u.attack.phase!=='recovery'){u.attack=null;continue;}
   const p=ATTACK_TIMING[u.type],duration=(p.windup+p.recovery)*attackTimeScale(u)-attackWindup(u);
   u.attack.elapsed+=STEP;if(u.attack.elapsed+1e-8>=duration)u.attack=null;
  }
  const defeated=battle.units.filter(u=>u.hp<=0);
  for(const u of defeated)if(u.owner===1){retired.set(u.id,battle.time+1.2);kills++;}
  battle.units=battle.units.filter(u=>u.hp>0);terrain?.update(kills);
  if(!battle.units.some(u=>u.owner===0&&u.hp>0)){
   finishedAt=battle.time;battle.projectiles=[];battle.zones=[];
   for(const u of battle.units){u.attack=null;u.intent={x:0,y:0};u.moveDecision={x:0,y:0};}
  }
  battle.events.length=0;battle.eliminations.length=0;
  return defeated;
 }
 return {battle,step,terrain,...(world?{spawnAt:point=>addEnemy(null,point)}:{}),get kills(){return kills;},get survivalSeconds(){return finishedAt??battle.time;},get finished(){return finishedAt!==null;},get restartReady(){return finishedAt!==null&&battle.time-finishedAt>=2.5;}};
}

