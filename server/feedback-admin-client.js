// Authentication is handled by the server/browser. Never interpret report fields as markup.
const el=id=>document.getElementById(id);
const reports=el('reports'),status=el('status'),more=el('more'),source=el('source'),category=el('category');
let cursor=null,generation=0,controller=null;
function clearReports(){
 generation++;controller?.abort();controller=null;cursor=null;reports.replaceChildren();more.hidden=true;status.textContent='';
}
function appendReport(row){
 const article=document.createElement('article'),heading=document.createElement('h2'),meta=document.createElement('small'),body=document.createElement('p');
 heading.textContent='#'+row.id+' · '+row.source+(row.source==='agent'&&row.agent_name?' · '+row.agent_name:'')+' · '+row.category;
 meta.textContent=new Date(row.submitted_at).toLocaleString()+(row.build?' · '+row.build:'');
 body.textContent=row.message;article.append(heading,meta,body);reports.append(article);
}
async function load(append=false){
 const revision=++generation;controller?.abort();controller=new AbortController();
 const requestController=controller,timer=setTimeout(()=>requestController.abort(),10000);
 more.disabled=true;status.textContent='Loading…';
 try{
  const params=new URLSearchParams({limit:'50'});
  if(source.value)params.set('source',source.value);
  if(category.value)params.set('category',category.value);
  if(append&&cursor!==null)params.set('before',String(cursor));
  const response=await fetch('./reports?'+params,{headers:{Accept:'application/json'},credentials:'same-origin',cache:'no-store',signal:requestController.signal,redirect:'error'});
  if(revision!==generation)return;
  if(response.status===401||response.status===404){clearReports();status.textContent='Developer access unavailable. Reopen this page to authenticate.';return;}
  if(!response.ok)throw Error(response.status===429?'Too many requests. Try again shortly.':'Feedback temporarily unavailable.');
  const data=await response.json();if(revision!==generation)return;
  if(!Array.isArray(data.rows))throw Error('Invalid response.');
  if(!append)reports.replaceChildren();
  for(const row of data.rows)appendReport(row);
  cursor=data.nextBefore??null;more.hidden=cursor===null;status.textContent=reports.childElementCount?reports.childElementCount+' reports shown.':'No reports found.';
 }catch(error){if(revision===generation)status.textContent=error.name==='AbortError'?'Request cancelled or timed out.':error.message;}
 finally{clearTimeout(timer);if(revision===generation){more.disabled=false;controller=null;}}
}
el('refresh').addEventListener('click',()=>load());
source.addEventListener('change',()=>load());category.addEventListener('change',()=>load());
more.addEventListener('click',()=>{if(cursor!==null)load(true);});
window.addEventListener('pagehide',clearReports);
window.addEventListener('pageshow',event=>{if(event.persisted)load();});
load();

const agentState=el('agent-state'),agentMsg=el('agent-message'),agentName=el('agent-name'),agentList=el('agent-accounts'),issue=el('agent-invite'),suspend=el('agent-suspend'),inviteCode=el('invite-code');
let agentBusy=false,agentData=null,inviteTimer=null,agentGeneration=0,inviteName='',agentController=null;
function clearInvite(){clearTimeout(inviteTimer);inviteTimer=null;inviteName='';inviteCode.value='';el('invite-expiry').textContent='';el('invite-result').hidden=true;}
function agentButtons(){issue.disabled=agentBusy||!agentData?.enabled||agentData.suspended;suspend.disabled=agentBusy||!agentData;el('agent-refresh').disabled=agentBusy;suspend.textContent=agentData?.suspended?'Resume agents':'Suspend agents';for(const b of agentList.querySelectorAll('button'))b.disabled=agentBusy;}
async function agentRequest(data){
 const response=await fetch('./agents',{method:data===undefined?'GET':'POST',headers:{Accept:'application/json',...(data===undefined?{}:{'Content-Type':'application/json','X-RR-Admin':'1'})},credentials:'same-origin',cache:'no-store',redirect:'error',signal:agentController.signal,body:data===undefined?undefined:JSON.stringify(data)});
 if(!response.ok){const error=await response.json().catch(()=>({}));throw Error(error.error||'Agent request failed ('+response.status+').');}
 return response.json();
}
function renderAgents(data){
 agentData=data;agentState.textContent=(data.enabled?(data.suspended?'Suspended':'Enabled'):'Disabled')+' · '+data.activeSeats+' active seats · '+data.agents.filter(a=>!a.revoked).length+' accounts';
 agentList.replaceChildren();
 for(const a of data.agents){const row=document.createElement('p'),name=document.createElement('span');name.textContent=a.name+(a.revoked?' (revoked)':' ');row.append(name);
  if(!a.revoked){const b=document.createElement('button');b.type='button';b.textContent='Revoke';b.addEventListener('click',()=>{if(window.confirm('Revoke '+a.name+'?'))runAgent({revoke:a.id});});row.append(b);}
  agentList.append(row);}
}
async function runAgent(data){
 if(agentBusy)return;agentBusy=true;const generation=++agentGeneration;agentController=new AbortController();const requestController=agentController,timer=setTimeout(()=>requestController.abort(),10000);agentButtons();agentMsg.textContent='';
 try{
  if(data?.invite!==undefined){clearInvite();const v=await agentRequest(data);if(generation!==agentGeneration)return;
   inviteName=v.name;inviteCode.value=v.code;el('invite-result').hidden=false;el('invite-expiry').textContent='For '+v.name+' · expires '+new Date(v.expiresAt).toLocaleTimeString();inviteTimer=setTimeout(clearInvite,Math.max(0,Math.min(300000,v.expiresAt-Date.now())));agentMsg.textContent='Copy the one-time code to the intended agent.';}
  else{if(data!==undefined){clearInvite();await agentRequest(data);if(generation!==agentGeneration)return;agentMsg.textContent='Updated.';}const v=await agentRequest();if(generation!==agentGeneration)return;renderAgents(v);}
 }catch(e){if(generation===agentGeneration){agentMsg.textContent=e.name==='AbortError'?'Request timed out.':e.message;if(data===undefined){agentData=null;agentList.replaceChildren();agentState.textContent='Unavailable';}}}
 finally{clearTimeout(timer);if(generation===agentGeneration){agentBusy=false;agentController=null;agentButtons();}}
}
issue.addEventListener('click',()=>{const name=agentName.value.trim();if(!/^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(name)){agentMsg.textContent='Use a 3–16 character agent name.';return;}runAgent({invite:name});});
el('agent-refresh').addEventListener('click',()=>runAgent());
suspend.addEventListener('click',()=>{if(agentData&&window.confirm(agentData.suspended?'Resume external agent play?':'Suspend external agents and release their seats?'))runAgent({suspended:!agentData.suspended});});
el('invite-copy').addEventListener('click',async()=>{if(!inviteCode.value)return;try{await navigator.clipboard.writeText(inviteCode.value);agentMsg.textContent='Invitation copied for '+inviteName+'.';}catch{inviteCode.focus();inviteCode.select();agentMsg.textContent='Copy the selected code manually.';}});
window.addEventListener('pagehide',()=>{agentGeneration++;agentController?.abort();agentBusy=false;clearInvite();agentData=null;agentList.replaceChildren();agentButtons();});
window.addEventListener('pageshow',event=>{if(event.persisted)runAgent();});
runAgent();
