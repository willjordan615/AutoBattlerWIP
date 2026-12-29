import {prices,lockedGear} from './crown-catalog.js?v=wallet1';
import {walletRequest,amount} from './wallet-client.js?v=wallet1';
import {armoryItem} from './armory-outfit.js?v=2026-12-20-population-rate-6122';

export function createShop({$,getProfile,restore,commit,signal}){
 const button=$('equip'),status=$('status'),editor=$('armory-fighter-top');
 let wallet=null,busy=false,loading=true;
 const locked=()=>lockedGear(getProfile(),wallet?.owned||[]);
 const total=items=>items.reduce((n,id)=>n+prices[id],0);
 function price(id){return prices[id]&&!wallet?.owned.includes(id)?amount(prices[id])+' ♛ · ':'';}
 function update(){
  const items=locked(),cost=total(items);
  button.disabled=busy||loading;
  if(editor)editor.inert=busy||loading;
  for(const id of ['random','reset'])if($(id))$(id).disabled=busy||loading;
  button.textContent=loading?'Loading…':busy?'Saving…':cost?'Buy · '+amount(cost)+' ♛':'Use outfits';
  status.textContent=loading?'Checking wardrobe…':wallet?amount(wallet.crowns)+' Crowns · '+(cost?'Preview only · '+amount(cost)+' to unlock':'Use outfits to save changes'):'Offline · free pieces only';
 }
 async function open(){
  loading=true;update();
  try{wallet=await walletRequest();}catch{wallet=null;}
  if(signal.aborted)return;
  loading=false;restore(wallet?.profile);update();
 }
 button.onclick=async()=>{
  if(busy||loading)return;
  const items=locked(),cost=total(items),profile=structuredClone(getProfile());
  if(!wallet){
   if(cost){alert('Reconnect to check ownership and buy gear.');return open();}
   return commit(profile,false);
  }
  const lines=items.map(id=>armoryItem(id).name+' · '+amount(prices[id])).join('\n');
  if(cost>wallet.crowns){alert(lines+'\n\nYou need '+amount(cost-wallet.crowns)+' more Crowns. Bank loot in Extraction or select free pieces.');return;}
  if(cost&&!confirm('Unlock across all outfits?\n\n'+lines+'\n\nSpend '+amount(cost)+' Crowns? You’ll have '+amount(wallet.crowns-cost)+' left.'))return;
  busy=true;update();
  try{
   wallet=await walletRequest({profile,cost,revision:wallet.revision});
   window.dispatchEvent(new Event('wallet-change'));
   if(!signal.aborted)commit(wallet.profile,true);
  }catch(e){if(!signal.aborted)alert(e.message+' Check your wallet before trying again.');}
  finally{busy=false;if(!signal.aborted)update();}
 };
 return {open,price,update};
}
