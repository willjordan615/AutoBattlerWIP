// Dungeon progression is a mode rule, not a second combat model.
import {drawEquipment} from './dungeon-draft.js';
import {rng,stats} from './engine/stats.js?v=engine-360-r16';
export function dungeonDifficulty(depth){
 const t=Math.max(0,depth-1);
 return {hp:10+3*t+.18*t*t,damage:1+.45*t,speed:Math.min(32,24+.6*t),extraEnemies:Math.min(4,Math.floor(t/2))};
}
// Cumulative rewards grow logarithmically; each new reward requires more kills.
export const rewardCount=kills=>Math.floor(4*Math.log1p(Math.max(0,kills)/6)+1e-9);
export const nextRewardKills=earned=>Math.ceil(6*Math.expm1((earned+1)/4));
export function grantKillRewards(run){
 const b=run.battle;
 const defeated=b.units.filter(u=>u.owner!==0&&u.hp<=0).length;
 const added=Math.max(0,defeated-run.floorKills);
 run.floorKills=defeated;run.kills+=added;
 while(run.earned<rewardCount(run.kills)){
  const living=b.units.filter(u=>u.owner===0&&u.hp>0);
  if(!living.length)break;
  const random=rng((run.seed^Math.imul(run.earned+1,2654435761))>>>0);
  const party=b.units.filter(u=>u.owner===0),squad=party.map(u=>u.chassis);
  const choice=drawEquipment(squad,party.map((u,i)=>u.hp>0?i:-1).filter(i=>i>=0),random);
  if(!choice)break;
  const u=party[choice.index],oldMax=u.maxHp;
  u.maxHp=stats(u).hp;
  // Preserve missing absolute HP on a max-HP gain, clamp on a decrease.
  u.hp=Math.min(u.maxHp,u.hp+Math.max(0,u.maxHp-oldMax));
  run.earned++;
  run.rewards.push({kill:run.kills,depth:run.depth,fighter:u.id,type:u.type,key:choice.card.key,kind:choice.card.kind,name:choice.card.name,slot:choice.slot});
  run.health=party.map(a=>Math.max(0,a.hp)/a.maxHp);
 }
}
