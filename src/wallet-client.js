import {loadGuest} from './guest-client.js?v=2026-12-20-population-rate-6122';
import {armoryItem,saveArmoryProfile,defaultArmoryProfile} from './armory-outfit.js?v=2026-12-20-population-rate-6122';

export const amount=n=>n.toLocaleString('en-US');
let generation=0;
export async function walletRequest(order){
 const seq=generation;
 await loadGuest();
 const r=await fetch('./api/wallet',{method:order?'POST':'GET',cache:'no-store',credentials:'same-origin',
  ...(order?{headers:{'Content-Type':'application/json'},body:JSON.stringify(order)}:{}),signal:AbortSignal.timeout(10000)});
 const data=await r.json();
 if(seq!==generation)throw Error('Profile changed. Reopen the Armory.');
 if(!r.ok)throw Error(data.error||'Wallet unavailable.');
 return data;
}
export function installWallet(game){
 const $=game.$,counter=$('crownBalance'),panel=$('walletDialog'),rows=$('walletEntries');
 if(!counter?.addEventListener||!panel?.showModal)return;
 let request=0;
 function cache(profile){
  if(!profile)return;
  game.localOutfit=profile;
  try{saveArmoryProfile(localStorage,profile);}catch{}
 }
 function show(data){
  counter.textContent='♛ '+amount(data.crowns);
  counter.setAttribute('aria-label',amount(data.crowns)+' banked Crowns. View wallet.');
  $('walletTotal').textContent=amount(data.crowns)+' Crowns';
  rows.replaceChildren();
  for(const row of data.history){
   const li=document.createElement('li'),label=document.createElement('span'),value=document.createElement('b'),detail=document.createElement('small');
   label.textContent=({draft:'Squad draft',armory:'Armory',extraction:'Extraction'})[row.kind];
   value.textContent=(row.delta>0?'+':'')+amount(row.delta);
   detail.textContent=new Date(row.at).toLocaleString()+' · '+amount(row.balance)+' left';
   if(row.kind==='armory')detail.textContent+=' · '+row.detail.split(', ').map(id=>armoryItem(id)?.name||id).join(', ');
   li.append(label,value,detail);rows.append(li);
  }
  if(!data.history.length)rows.textContent='New earnings and purchases will appear here.';
  cache(data.profile);
 }
 async function refresh(reset=false){
  const seq=++request;
  if(reset){generation++;cache(defaultArmoryProfile());rows.replaceChildren();counter.setAttribute('aria-label','Loading Crowns');counter.textContent='♛ …';$('walletTotal').textContent='Loading…';}
  try{const data=await walletRequest();if(seq===request)show(data);}
  catch{if(seq===request){counter.setAttribute('aria-label','Wallet unavailable. Tap to retry.');counter.textContent='♛ —';$('walletTotal').textContent='Wallet unavailable';rows.replaceChildren();}}
 }
 game.refreshWallet=refresh;
 counter.onclick=()=>{
  $('walletAccount').hidden=!['mode','options'].includes(game.view)||!!(game.armoryScene||game.championSceneActive||game.codexPlayer?.active);
  panel.showModal();refresh();
 };
 $('walletAccount').onclick=()=>{
  if(!['mode','options'].includes(game.view)||game.armoryScene||game.championSceneActive||game.codexPlayer?.active)return;
  panel.close();game.view='options';game.render();game.historyUI?.refreshLocal();
  $('accountPanel').open=true;$('accountPanel').scrollIntoView({block:'start'});
 };
 window.addEventListener('wallet-change',()=>refresh());
 window.addEventListener('pageshow',e=>{if(e.persisted)refresh();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&['mode','options'].includes(game.view))refresh();});
 refresh();
}
