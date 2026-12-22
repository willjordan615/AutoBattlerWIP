import {balance} from './loot.js?v=expansion1';
const byId=id=>document.getElementById(id);
export function showLoot(bag,time){
 const dialog=byId('inventory'),result=bag.result;
 byId('lootTitle').textContent=!result?'Squad pack':result.extracted?'Extracted · +'+result.earned+' Crowns':'Squad lost · 0 Crowns';
 const dropped=bag.droppedValue??bag.drops.reduce((n,d)=>n+d.value,0);
 const total=result?result.total:balance();
 byId('bank').textContent=total===null?'Device saving unavailable':'Banked on this device · '+total+' Crowns';
 byId('rules').textContent=result?(result.extracted?'Banked carried loot and used potions.':'Lost haul · '+(bag.value+dropped)+' Crowns'):
  'Idle fighters search nearby containers for 3 uninterrupted seconds. Gold light marks valuables. Hold or right-click the field for orders. Only the opener equips gear. Red draws the most undead and adds 150 Crowns. Gold adds 50 and becomes red every 10 minutes. Unclaimed bonuses move with the heat. Fallen fighters drop relics. Tap purple markers on the map to recover them before extracting at Crown Gate. Defeat or reset loses the haul.';
 const rows=byId('finds');rows.replaceChildren();
 function row(name,value){
  const line=document.createElement('li'),amount=document.createElement('b');
  amount.textContent=value;line.append(name,amount);rows.append(line);
 }
 for(const item of bag.items)row(item.name+' · '+item.looter,item.value);
 row('Haul',bag.value+' Crowns');
 if(dropped&&(!result||result.extracted))row('Left on the ground',dropped+' Crowns');
 const effects=[];
 if(!result){
  for(const item of bag.items){
   if(item.kind==='damage')effects.push(item.looter+' · +2 base damage');
   if(item.kind==='speed')effects.push(item.looter+' · +18 base speed');
  }
  if(bag.patient?.hp>0&&time<bag.until)effects.push(bag.patientName+' · Regen · '+Math.ceil(bag.until-time)+'s left');
  if(bag.potions)effects.push(bag.potions+' potion(s) · 10s Regen at 80% HP or less, lowest HP percentage first');
 }
 byId('effects').textContent=effects.join('\n');
 byId('closePack').textContent=result?'Close':'Back';
 dialog.showModal();
}
