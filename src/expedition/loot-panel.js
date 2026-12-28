import {itemWeight,extractionSuggested} from './cargo.js?v=settlement1';
import {balance} from './loot.js?v=land1';
import {outcomeTitle} from './exit-feedback.js?v=roster16';
const byId=id=>document.getElementById(id);
export function showLoot(bag,time){
 const dialog=byId('inventory'),result=bag.result;
 byId('lootTitle').textContent=result?outcomeTitle(result):'Squad pack';
 const dropped=bag.droppedValue??bag.drops.reduce((n,d)=>n+d.value,0);
 byId('bank').textContent=bag.bankTotal==null?'Bank confirmation pending':'Banked · '+bag.bankTotal+' Crowns';
 const legacy=balance();
 byId('rules').textContent=result?'Secured loot remains banked. Unsecured loot and fighters left behind are lost.':
  'Collect loot first. Each fighter needs 5 uninterrupted seconds at Crown Gate. The first group through must carry loot. Nearby enemies, damage, movement or stuns reset the timer. Cancel to resume combat. Recover fallen relics at purple markers.';
 const summary=byId('haulSummary');summary.hidden=!result;
 if(result){
  byId('securedHaul').textContent='+'+result.secured;
  byId('lostHaul').textContent=result.lost;
  byId('escapedHaul').textContent=result.escaped+'/'+result.initial;
 }
 const rows=byId('finds');rows.replaceChildren();
 function row(name,value){
  const line=document.createElement('li'),amount=document.createElement('b');
  amount.textContent=value;line.append(name,amount);rows.append(line);
 }
 if(result){
  row('Fallen',result.dead);row('Left behind',result.stranded);
  row('Time in world',Math.floor(result.seconds/60)+'m '+result.seconds%60+'s');
  row('Relics recovered',result.recovered+' Crowns');
  for(const [name,value] of result.items)row(name,value+' Crowns');
 }else{
  for(const c of bag.cargo??[])row(c.type+' pack',c.used+'/'+c.limit+' weight');
  for(const item of bag.items)row(item.name+' · '+item.looter,item.value+(itemWeight(item)?' · '+itemWeight(item)+' wt':''));
  row('Carried',bag.value+' Crowns');
  if(bag.autoExtract)row('Extraction advised','Auto after 5 minutes without input');
  else if(extractionSuggested(bag,bag.cargo??[]))row('Pack nearly full','Consider Crown Gate');
  if(dropped)row('On the ground',dropped+' Crowns');
  if(bag.risk?.secured)row('Already secured',bag.risk.secured+' Crowns');
 }
 const effects=[];
 if(!result){
  for(const item of bag.items){
   if(item.kind==='damage')effects.push(item.looter+' · +2 base damage');
   if(item.kind==='speed')effects.push(item.looter+' · +18 base speed');
  }
  if(bag.patient?.hp>0&&time<bag.until)effects.push(bag.patientName+' · Regen · '+Math.ceil(bag.until-time)+'s left');
  if(bag.potions)effects.push(bag.potions+' potion(s) · 10s Regen at 80% HP or less, lowest HP percentage first');
 }
 if(legacy>0)effects.push('Legacy device bank · '+legacy+' Crowns (separate)');
 byId('effects').textContent=effects.join('\n');
 byId('closePack').textContent=result?'Close':'Back';
 if(!dialog.open)dialog.showModal();
}

