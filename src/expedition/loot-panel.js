import {balance} from './loot.js?v=tiers1';
const byId=id=>document.getElementById(id);
export function showLoot(bag,time){
 const dialog=byId('inventory'),result=bag.result;
 byId('lootTitle').textContent=!result?'Squad pack':result.extracted?'Extracted · +'+result.earned+' Crowns':'Squad lost · 0 Crowns';
 const total=result?result.total:balance();
 byId('bank').textContent=total===null?'Device saving unavailable':'Banked on this device · '+total+' Crowns';
 byId('rules').textContent=result?(result.extracted?'All finds counted, including used potions.':'Lost haul · '+bag.value+' Crowns'):
  'A nearby fighter needs 3 uninterrupted seconds to open a chest. Only the opener equips gear. Red draws the most undead and adds 150 Crowns. Gold adds 50 and becomes red every 10 minutes. Unclaimed bonuses move with the heat. Extract at Crown Gate to bank all loot, even used potions. Defeat or reset loses the haul.';
 const rows=byId('finds');rows.replaceChildren();
 function row(name,value){
  const line=document.createElement('li'),amount=document.createElement('b');
  amount.textContent=value;line.append(name,amount);rows.append(line);
 }
 for(const item of bag.items)row(item.name+' · '+item.looter,item.value);
 row('Haul',bag.value+' Crowns');
 const effects=[];
 if(!result){
  for(const item of bag.items){
   if(item.kind==='damage')effects.push(item.looter+' · +2 base damage');
   if(item.kind==='speed')effects.push(item.looter+' · +18 base speed');
  }
  if(time<bag.until)effects.push('Regen · '+Math.ceil(bag.until-time)+'s left');
  if(bag.potions)effects.push(bag.potions+' potion(s) · automatic squad Regen for 10s at 80% HP');
 }
 byId('effects').textContent=effects.join('\n');
 byId('closePack').textContent=result?'Close':'Back';
 dialog.showModal();
}
