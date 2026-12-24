import {takeCargo,canImprove} from './cargo.js?v=settlement1';
import {recordLoot} from './loot-events.js?v=rooms1';
import {physicalLineClear} from '../engine/navigation.js?v=engine-360-r16';
import {label} from './loot.js?v=land1';
import {scale} from './travel.js?v=land1';

// Process all casualties together before allowing a survivor to recover anything.
export function updateRelics(bag,battle,dead){
 if(bag.result)return;
 const {time}=battle.state;
 let message;
 for(const u of dead){
  if(!battle.team.includes(u))continue;
  const items=bag.items.filter(i=>i.looterId===u.id&&(i.kind==='relic'||i.kind==='treasure'));
  if(!items.length)continue;
  const value=items.reduce((n,i)=>n+i.value,0);
  bag.items=bag.items.filter(i=>!items.includes(i));
  bag.value-=value;
  if(battle.risk)battle.risk.dropped+=value;
  bag.drops.push({x:u.x,y:u.y,items,value,owner:battle.runId,ready:time+1});
  message=label(battle.team,u)+' dropped relics worth '+value+' Crowns.';
 }
 for(let i=bag.drops.length-1;i>=0;i--){
  const drop=bag.drops[i];
  if(drop.expires!=null&&time>=drop.expires){bag.drops.splice(i,1);continue;}
  if(time<drop.ready)continue;
  const range=u=>Math.hypot(u.x-drop.x,u.y-drop.y);
  const survivor=battle.team.filter(u=>u.hp>0&&!(u.stasisUntil>time)&&range(u)<=65&&
   physicalLineClear(u,drop,battle.arena,1)&&(!bag.carryLimit||drop.items.some(item=>canImprove(bag,battle,item,u)))).sort((a,b)=>range(a)-range(b)||a.id-b.id)[0];
  if(!survivor)continue;
  const name=label(battle.team,survivor);
  const {accepted,rejected}=takeCargo(bag,battle,survivor,drop.items,drop,{floor:true});
  if(!accepted.length)continue;
  const value=accepted.reduce((n,item)=>n+item.value,0);
  if(battle.risk){
   battle.risk.recovered+=value;
   if(drop.owner===battle.runId)battle.risk.dropped=Math.max(0,battle.risk.dropped-value);
  }
  for(const recipient of battle.team)recordLoot(bag,battle,drop,recipient,accepted.filter(i=>i.looterId===recipient.id));
  const index=bag.drops.indexOf(drop);
  if(!rejected.length){if(index>=0)bag.drops.splice(index,1);}
  else{drop.items=rejected;drop.value=rejected.reduce((n,item)=>n+item.value,0);}
  message=name+' recovered '+value+' Crowns in relics.';
 }
 return message;
}

export function drawRelics(g,drops,size){
 for(const d of drops){
  g.save();g.translate(d.x/scale,d.y/scale);g.scale(size,size);
  g.rotate(Math.PI/4);
  g.fillStyle='#311041';g.fillRect(-.82,-.82,1.64,1.64);
  g.fillStyle='#fff0ad';g.fillRect(-.69,-.69,1.38,1.38);
  g.fillStyle='#a635ee';g.fillRect(-.53,-.53,1.06,1.06);
  g.fillStyle='#facaff';g.fillRect(-.42,-.42,.48,.48);
  g.restore();
 }
}

