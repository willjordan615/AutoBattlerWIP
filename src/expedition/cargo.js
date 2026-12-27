// Shared extraction rules, enabled by the authoritative party pack.
// Equipped equipment and spent potion receipts do not occupy cargo space.
import {physicalLineClear} from '../engine/navigation.js?v=engine-360-r16';
export const carryLimit=24;
const bulky=new Set(['Tin cup','Clay idol','Ivory rook','Silver astrolabe','Moon dial','Jade fox']);
const light=new Set(['Amber bead','Silver pin','Quartz chip','Brass key','Royal signet','Gilded locket','Amber scarab','Ruby']);
export function itemWeight(i){
 if(i.consumed||i.kind==='damage'||i.kind==='speed')return 0;
 if(i.kind==='potion')return 2;
 if(i.kind==='treasure')return 4;
 if(Number.isInteger(i.weight)&&i.weight>0)return i.weight;
 return bulky.has(i.name)?5:light.has(i.name)?1:3;
}
export function loadOf(bag,id){
 return bag.items.reduce((n,i)=>n+(i.looterId===id?itemWeight(i):0),0);
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const equipped=(bag,u,i)=>bag.items.some(x=>x.looterId===u.id&&x.kind===i.kind);
const gear=i=>i.kind==='damage'||i.kind==='speed';
function utility(bag,b,i){
 // Protect a modest medical reserve, not an unlimited stockpile.
 return i.value+(i.kind==='potion'&&(bag.potions<b.team.length||b.team.some(u=>u.hp>0&&u.hp<u.maxHp*.8))?28:0);
}
function candidate(bag,b,u,item){
 if(gear(item))return equipped(bag,u,item)?null:{u,remove:[],gain:item.value};
 const weight=itemWeight(item);
 let deficit=loadOf(bag,u.id)+weight-bag.carryLimit;
 if(deficit<=0)return {u,remove:[],gain:utility(bag,b,item)};
 const owned=bag.items.filter(i=>i.looterId===u.id&&itemWeight(i)>0);
 // Bounded subset search, exact minimum sacrificed utility for each weight.
 // All cargo weights and capacities are small integers (24).
 const choices=Array(bag.carryLimit+1).fill(null);choices[0]={cost:0,items:[]};
 for(const old of owned){
  const w=itemWeight(old),cost=utility(bag,b,old);
  for(let j=bag.carryLimit-w;j>=0;j--){
   const prev=choices[j];if(!prev)continue;
   const next=j+w,price=prev.cost+cost;
   if(!choices[next]||price<choices[next].cost)choices[next]={cost:price,items:[...prev.items,old]};
  }
 }
 const best=choices.slice(deficit).filter(Boolean).sort((a,b)=>a.cost-b.cost||a.items.length-b.items.length)[0];
 if(!best||utility(bag,b,item)<=best.cost)return null;
 return {u,remove:best.items,gain:utility(bag,b,item)-best.cost};
}
function nearby(b,opener){
 return b.team.filter(u=>u.hp>0&&(u===opener||(!u.attack&&!u.cast&&u.focus==null&&distance(u,opener)<=220&&physicalLineClear(opener,u,b.arena,1))));
}
export function canImprove(bag,b,item,opener){
 if(!bag.carryLimit)return true;
 return nearby(b,opener).some(u=>candidate(bag,b,u,item));
}
function addDrop(bag,b,source,items,owner=b.runId,exclude=null){
 if(!items.length)return;
 const value=items.reduce((n,i)=>n+i.value,0);
 // Group discards at the physical source, preserve item identities and owner.
 const same=bag.drops.find(d=>d!==exclude&&d.discarded&&d.owner===owner&&distance(d,source)<30);
 if(same){same.items.push(...items);same.value+=value;same.expires=b.state.time+180;}
 else bag.drops.push({x:source.x,y:source.y,items,value,owner,ready:b.state.time+2,expires:b.state.time+180,discarded:true});
}
export function takeCargo(bag,b,opener,items,source,{floor=false}={}){
 const accepted=[],rejected=[];
 const people=bag.carryLimit?nearby(b,opener):[opener];
 const ordered=bag.carryLimit?[...items].sort((a,c)=>utility(bag,b,c)/Math.max(1,itemWeight(c))-utility(bag,b,a)/Math.max(1,itemWeight(a))):items;
 for(const item of ordered){
  const plan=bag.carryLimit?people.map(u=>candidate(bag,b,u,item)).filter(Boolean).sort((a,c)=>c.gain-a.gain||a.remove.length-c.remove.length||Number(c.u===opener)-Number(a.u===opener)||a.u.id-c.u.id)[0]:{u:opener,remove:[]};
  if(!plan){rejected.push(item);continue;}
  const {u,remove}=plan;
  for(const old of remove){
   bag.items.splice(bag.items.indexOf(old),1);bag.value-=old.value;
   if(old.kind==='potion'&&!old.consumed)bag.potions--;
  }
  if(remove.length){
   bag.lastSwap=b.state.time;
   if(b.risk)b.risk.dropped+=remove.reduce((n,i)=>n+i.value,0);
   addDrop(bag,b,u,remove,b.runId,floor?source:null);
  }
  item.looter=b.team.some(v=>v!==u&&v.type===u.type)?u.type+' '+(b.team.indexOf(u)+1):u.type;
  item.looterId=u.id;
  bag.items.push(item);bag.value+=item.value;
  if(item.kind==='potion')bag.potions++;
  if(gear(item)){const mods={...u.chassis.mods};mods[item.kind]++;u.chassis={...u.chassis,mods};}
  accepted.push(item);
 }
 // Unclaimed chest items become public floor finds, not magically destroyed.
 // A rejected floor item stays in its original drop (no duplicated value).
 if(!floor&&rejected.length)addDrop(bag,b,source,rejected,null);
 return {accepted:items.filter(i=>accepted.includes(i)&&bag.items.includes(i)),rejected};
}
export function cargoFrame(bag,team){
 return team.map(u=>({id:u.id,type:u.type,used:loadOf(bag,u.id),limit:bag.carryLimit||carryLimit}));
}

// Shared recommendation used by the authoritative idle order and pack UI.
export function extractionSuggested(bag,cargo){
 return bag.value>=150&&cargo.length>0&&cargo.reduce((n,c)=>n+c.used,0)>=.8*cargo.reduce((n,c)=>n+c.limit,0);
}
