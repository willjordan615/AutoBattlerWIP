const HONORS={'well-played':'Well Played','clever-build':'Clever Build','worthy-rival':'Worthy Rival','looking-sharp':'Looking Sharp'};
export function highlightText(h){
 switch(h.kind){
  case 'victory':return h.name+' won a match in '+h.value+' rounds.';
  case 'close-victory':return h.name+' won with just 1 player HP remaining.';
  case 'round-streak':return h.name+' won '+h.value+' consecutive rounds.';
  default:return '';
 }
}
export function createRecognitionUI({doc=document,request=globalThis.fetch,prepare=async()=>{}}={}){
 const $=id=>doc.getElementById(id),root=$('recognitionMenu');
 if(!root)return null;
 const banner=$('recognitionBanner'),next=$('recognitionNext'),select=$('recognitionOpponent'),gg=$('recognitionGG'),more=$('recognitionMore'),profile=$('recognitionProfile'),dialog=$('recognitionDialog'),rows=$('recognitionHonors'),choices=$('recognitionChoices'),status=$('recognitionStatus'),enabled=$('recognitionEnabled'),publicHighlights=$('recognitionPublic'),prefs=$('recognitionPreferences'),privacyStatus=$('recognitionPrivacyStatus');
 let phase=null,data=null,feed=[],index=0,revision=0,busy=false,loading=false,refreshAt=0;
 const node=(tag,text)=>{const n=doc.createElement(tag);n.textContent=text;return n;};
 async function api(path,body){
  const res=await request('/api/recognition'+path,body===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(res.status===401)return null;
  if(!res.ok){const e=await res.json().catch(()=>({}));throw Error(e.error||'Recognition unavailable');}
  return res.json();
 }
 function drawBanner(){
  banner.textContent=feed.length?highlightText(feed[index%feed.length]):'The arena awaits its next tale.';
  next.hidden=feed.length<2;
 }
 function paint(){
  const prior=select.value;
  const eligible=data?.enabled?data.recent.filter(o=>!o.kind):[];
  select.replaceChildren(node('option',eligible.length?'Choose a rival':!data?.account?'Profile unavailable':!data.enabled?'Honors disabled':'No recent rivals'));
  select.firstChild.value='';
  for(const o of eligible){const opt=node('option',o.name);opt.value=o.handle;select.append(opt);}
  if(eligible.some(o=>o.handle===prior))select.value=prior;
  else if(eligible.length===1)select.value=eligible[0].handle;
  select.disabled=busy||!eligible.length;
  gg.disabled=more.disabled=busy||!select.value;
  profile.disabled=!data?.account||busy;
  select.title=!data?.account?'Your online profile is unavailable.':!data.enabled?'Enable commendations in Options.':'Recent eligible opponents';
  prefs.hidden=!data?.account;
  enabled.checked=!!data?.enabled;publicHighlights.checked=!!data?.publicHighlights;
  enabled.disabled=busy||!data?.account;publicHighlights.disabled=busy||!data?.enabled;
  rows.replaceChildren();
  if(data?.account)for(const [kind,label] of Object.entries(HONORS)){
   const row=node('div','');row.className='recognition-honor';row.append(node('span',label),node('strong',String(data.honors[kind]||0)));rows.append(row);
  }
 }
 async function refresh(force=false){
  if(loading||busy||!force&&Date.now()<refreshAt)return;
  const token=revision;loading=true;
  try{
   const results=await Promise.allSettled([api('/feed'),prepare().then(()=>api(''))]);
   if(token!==revision)return;
   if(results[0].status==='fulfilled'){feed=(results[0].value?.highlights||[]).filter(highlightText);index%=Math.max(feed.length,1);drawBanner();}
   data=results[1].status==='fulfilled'?results[1].value:null;paint();
   refreshAt=Date.now()+60000;
  }finally{if(token===revision)loading=false;}
 }
 async function award(kind){
  if(busy||!select.value||!data?.enabled)return;
  const token=revision,handle=select.value;busy=true;paint();status.textContent='Sending commendation…';
  try{
   const result=await api('/award',{handle,kind});
   if(token!==revision)return;
   if(!result)throw Error('Reconnect to your profile');
   data=result;status.textContent=HONORS[kind]+' sent.';
   if(dialog.open)dialog.close();
  }catch(e){if(token===revision)status.textContent=e.message;}
  finally{if(token===revision){busy=false;paint();}}
 }
 async function save(){
  if(busy||!data?.account)return;
  const token=revision,value={enabled:enabled.checked,publicHighlights:enabled.checked&&publicHighlights.checked};
  busy=true;paint();privacyStatus.textContent='Saving…';
  try{
   const result=await api('',value);
   if(token!==revision)return;
   if(!result)throw Error('Sign in again');
   data=result;refreshAt=0;privacyStatus.textContent=value.enabled?'Recognition preferences saved.':'Recognition disabled and saved honors removed.';
   feed=[];drawBanner();
  }catch(e){if(token===revision)privacyStatus.textContent=e.message;}
  finally{if(token===revision){busy=false;paint();}}
 }
 next.onclick=()=>{index=(index+1)%Math.max(feed.length,1);drawBanner();};
 select.onchange=()=>{gg.disabled=more.disabled=busy||!select.value;};
 gg.onclick=()=>award('well-played');
 more.onclick=()=>{choices.hidden=false;rows.hidden=true;$('recognitionDialogTitle').textContent='Commend '+select.selectedOptions[0].textContent;dialog.showModal();};
 profile.onclick=()=>{choices.hidden=true;rows.hidden=false;$('recognitionDialogTitle').textContent='Your honors';dialog.showModal();};
 for(const [kind,label] of Object.entries(HONORS)){const b=node('button',label);b.type='button';b.className='secondary';b.onclick=()=>award(kind);choices.append(b);}
 enabled.onchange=save;publicHighlights.onchange=save;
 drawBanner();paint();
 function sync(view){
  if(view===phase)return;phase=view;root.hidden=view!=='mode';
  if(view==='mode'||view==='options')refresh(true);
 }
 function identityChanged(){revision++;busy=loading=false;data=null;refreshAt=0;status.textContent='';privacyStatus.textContent='';if(dialog.open)dialog.close();paint();if(phase==='mode'||phase==='options')refresh(true);}
 globalThis.setInterval?.(()=>{
  if(doc.hidden||phase!=='mode')return;
  if(feed.length>1){index=(index+1)%feed.length;drawBanner();}
  refresh();
 },10000);
 doc.addEventListener?.('visibilitychange',()=>{if(!doc.hidden&&phase==='mode')refresh();});
 return {sync,identityChanged};
}
