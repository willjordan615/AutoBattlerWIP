// Fullscreen is optional and requested only within a user gesture.
const KEY='ab-fullscreen-on-start-v1';
export function createFullscreen({doc=document,storage=()=>globalThis.localStorage}={}){
 const root=doc.documentElement,toggle=doc.getElementById('fullscreenToggle'),pref=doc.getElementById('fullscreenOnStart'),status=doc.getElementById('fullscreenStatus');
 const supported=()=>typeof root?.requestFullscreen==='function'&&typeof doc.exitFullscreen==='function'&&doc.fullscreenEnabled!==false;
 const active=()=>!!doc.fullscreenElement;
 let pending=false;
 try{pref.checked=storage().getItem(KEY)==='yes';}catch{pref.checked=false;}
 function sync(){
  const available=supported(),on=active(),label=on?'Exit fullscreen':'Enter fullscreen';
  toggle.hidden=!available&&!on;toggle.disabled=pending;toggle.textContent=on?'Exit full':'Full screen';toggle.title=label;toggle.setAttribute('aria-label',label);toggle.setAttribute('aria-pressed',String(on));
  pref.disabled=!available;
  if(!available&&!on)status.textContent='Fullscreen is not supported in this browser.';
 }
 function request(exit=false){
  if(pending||(!exit&&!supported())||(!exit&&active())||(exit&&!active()))return;
  pending=true;status.textContent='';sync();
  const finish=()=>{pending=false;sync();};
  const fail=()=>{status.textContent='Fullscreen was unavailable. You can keep playing normally.';finish();};
  try{Promise.resolve(exit?doc.exitFullscreen():root.requestFullscreen()).then(finish,fail);}catch{fail();}
 }
 toggle.addEventListener('click',()=>request(active()));
 pref.addEventListener('change',()=>{try{storage().setItem(KEY,pref.checked?'yes':'no');}catch{status.textContent='This browser could not save the preference.';}});
 doc.addEventListener?.('fullscreenchange',sync);
 doc.addEventListener?.('fullscreenerror',()=>{pending=false;status.textContent='Fullscreen was unavailable. You can keep playing normally.';sync();});
 sync();
 return {requestOnStart:()=>{if(pref.checked)request();}};
}
