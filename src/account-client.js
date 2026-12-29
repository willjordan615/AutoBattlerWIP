import {loadGuest,invalidateGuest} from './guest-client.js?v=2026-12-20-population-rate-6122';
async function accountRequest(action,data){
 const res=await fetch('./api/account/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(10000)});
 const value=await res.json();if(!res.ok)throw Error(typeof value.error==='string'?value.error:'Account request failed');return value;
}
export function setupAccounts({onIdentityChange,onNameChange,onBeforeChange,onBusy,canChange=()=>true}={}){
 const $=id=>document.getElementById(id);
 const panel=$('accountPanel'),status=$('accountStatus'),input=$('accountCode'),recovery=$('accountRecoveryCode');
 const create=$('createAccount'),signIn=$('signInAccount'),signOut=$('signOutAccount'),remove=$('deleteAccount'),copy=$('copyAccountCode'),dismiss=$('dismissAccountCode');
 const nameInput=$('displayNameInput'),rename=$('saveDisplayName');
 const replace=$('replaceCode'),activate=$('activateCode');
 let current=null,busy=false;
 const tell=text=>{status.textContent=text;};
 function render(){
  const signed=!!current?.account;
  $('accountGuestActions').hidden=signed;signIn.hidden=signed;$('accountSignedActions').hidden=!signed;
  $('accountCodeLabel').textContent=signed?'Recovery code (required to delete account)':'Recovery code';
  for(const button of [create,signOut,remove,replace,activate,dismiss])button.disabled=busy||!current;
  signIn.disabled=input.disabled=busy;
  rename.disabled=busy||!signed;nameInput.disabled=busy||!signed;
  $('displayNameCurrent').textContent=signed?current.name:'';
 }
 function hideRecovery(){activate.hidden=true;dismiss.textContent="I've saved it";recovery.value='';$('accountRecovery').hidden=true;}
 async function refresh(){if(busy)return;try{invalidateGuest();current=await loadGuest();tell(current.name+' · '+(current.account?'Account':'Device profile'));}catch{current=null;tell('New profile unavailable. You can still try a recovery code or play Solo.');}render();}
 async function change(action,data={}){
  if(busy||(!current&&action!=='sign-in')||!canChange())return;
  busy=true;onBusy?.(true);render();hideRecovery();input.value='';
  try{
   onBeforeChange?.();
   const result=await accountRequest(action,data);
   invalidateGuest();
   current=result.account?{account:true,name:result.name}:null;
   // Immediately discard counters and cached identity from the old profile.
   onIdentityChange?.(current,action);
   if(!current){try{current=await loadGuest();}catch{}}
   if(result.recoveryCode){recovery.value=result.recoveryCode;$('accountRecovery').hidden=false;tell('Profile upgraded. Save your recovery code before leaving this page.');}
   else tell(current?current.name+' · '+(current.account?'Account':'Device profile'):'Profile changed. Reload if unavailable.');
  }catch(e){tell(e.message||'Account request failed.');}
  finally{busy=false;onBusy?.(false);render();}
 }
 function code(){const value=input.value.trim();if(!/^ab1_[A-Za-z0-9_-]{43}$/.test(value)){tell('Enter the complete recovery code.');return null;}return value;}
 rename.onclick=async()=>{
  if(busy||!current?.account||!canChange())return;
  const name=nameInput.value.trim();
  if(!/^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(name)){tell('Use 3–16 characters, starting with a letter. Letters, digits and underscores only.');return;}
  busy=true;onBusy?.(true);render();
  try{
   const result=await accountRequest('rename',{name});
   invalidateGuest();current={account:true,name:result.name};nameInput.value='';
   onNameChange?.(current);tell('Display name saved: '+current.name);
  }catch(e){tell(e.message||'Name change failed.');}
  finally{busy=false;onBusy?.(false);render();}
 };
 create.onclick=()=>{if(globalThis.confirm('Upgrade this device profile? Your name, honors and any saved online history will stay with it. Save the private recovery code to sign in elsewhere.'))change('create');};
 signIn.onclick=()=>{const value=code();if(value)change('sign-in',{code:value});};
 signOut.onclick=()=>{if($('accountRecovery').hidden||confirm('Sign out now? You will need your active recovery code to get back in.'))change('sign-out');};
 async function rotate(save){
  if(busy||!current?.account||!canChange())return;
  if(save&&!confirm('Activate your saved code? Your old code stops working and other devices will be signed out.'))return;
  busy=true;onBusy?.(true);render();
  try{
   const result=await accountRequest('replace-code',save?{code:recovery.value}:{});
   if(save){hideRecovery();input.value='';tell('New code active. Other devices signed out.');}
   else{
    recovery.value=result.pendingCode;$('accountRecovery').hidden=false;activate.hidden=false;dismiss.textContent='Cancel';
    tell('Save the proposed code and activate it within 10 minutes. Your old code works until then.');
    recovery.scrollIntoView({block:'center'});
   }
  }catch(e){tell(e.message);}
  finally{busy=false;onBusy?.(false);render();}
 }
 replace.onclick=()=>rotate(false);
 activate.onclick=()=>rotate(true);
 remove.onclick=()=>{const value=code();if(value&&globalThis.confirm('Permanently delete this account, its Crowns, gear, online history, Champions squads and all signed-in sessions?'))change('delete',{code:value});};
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(recovery.value);tell('Recovery code copied. Keep it private.');}catch{recovery.select();tell('Select and copy the recovery code.');}};
 dismiss.onclick=()=>{const pending=!activate.hidden;hideRecovery();tell(pending?'Original code still active.':'Recovery code hidden. Keep your saved copy safe.');};
 panel.ontoggle=()=>{if(panel.open)refresh();};
 render();return {refresh};
}
