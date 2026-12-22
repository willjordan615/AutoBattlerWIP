import {recordLoot} from './loot-events.js?v=rooms1';
import {physicalLineClear} from '../engine/navigation.js?v=engine-360-r16';
import {label} from './loot.js?v=discoveries1';
import {scale} from './travel.js?v=discoveries1';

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
  if(time<drop.ready)continue;
  const range=u=>Math.hypot(u.x-drop.x,u.y-drop.y);
  const survivor=battle.team.filter(u=>u.hp>0&&!(u.stasisUntil>time)&&range(u)<=65&&
   physicalLineClear(u,drop,battle.arena,1)).sort((a,b)=>range(a)-range(b)||a.id-b.id)[0];
  if(!survivor)continue;
  const name=label(battle.team,survivor);
  for(const item of drop.items){
   item.looter=name;item.looterId=survivor.id;bag.items.push(item);
  }
  bag.value+=drop.value;
  if(battle.risk){
   battle.risk.recovered+=drop.value;
   if(drop.owner===battle.runId)battle.risk.dropped-=drop.value;
  }
  recordLoot(bag,battle,drop,survivor,drop.items);
  bag.drops.splice(i,1);
  message=name+' recovered '+drop.value+' Crowns in relics.';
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
