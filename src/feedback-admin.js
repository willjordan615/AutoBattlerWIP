// Never use HTML rendering or persist credentials. Report fields are untrusted text.
const el=id=>document.getElementById(id);
const form=el('unlock'),key=el('key'),viewer=el('viewer'),reports=el('reports'),status=el('status'),more=el('more'),open=el('open'),source=el('source'),category=el('category');
let token='',cursor=null,generation=0,controller=null;
function lock(message='Locked.'){
 generation++;controller?.abort();controller=null;token='';cursor=null;key.value='';reports.replaceChildren();viewer.hidden=true;form.hidden=false;open.disabled=false;more.hidden=true;status.textContent=message;
}
function appendReport(row){
 const article=document.createElement('article'),heading=document.createElement('h2'),meta=document.createElement('small'),body=document.createElement('p');
 heading.textContent='#'+row.id+' · '+row.source+' · '+row.category;
 meta.textContent=new Date(row.submitted_at).toLocaleString()+(row.build?' · '+row.build:'');
 body.textContent=row.message;article.append(heading,meta,body);reports.append(article);
}
async function load(append=false){
 if(!token)return;const revision=++generation;controller?.abort();controller=new AbortController();const requestController=controller,timer=setTimeout(()=>requestController.abort(),10000);
 open.disabled=true;more.disabled=true;status.textContent='Loading…';
 try{
  const params=new URLSearchParams({limit:'50'});
  if(source.value)params.set('source',source.value);
  if(category.value)params.set('category',category.value);
  if(append&&cursor!==null)params.set('before',String(cursor));
  const response=await fetch('./api/admin/feedback?'+params,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},credentials:'omit',cache:'no-store',signal:requestController.signal,redirect:'error'});
  if(revision!==generation)return;
  if(response.status===401){lock('Access key rejected or developer access is not configured.');return;}
  if(!response.ok)throw Error(response.status===429?'Too many requests. Try again shortly.':'Feedback temporarily unavailable.');
  const data=await response.json();if(revision!==generation)return;
  if(!Array.isArray(data.rows))throw Error('Invalid response.');
  if(!append)reports.replaceChildren();
  for(const row of data.rows)appendReport(row);
  cursor=data.nextBefore??null;more.hidden=cursor===null;viewer.hidden=false;form.hidden=true;status.textContent=reports.childElementCount?reports.childElementCount+' reports shown.':'No reports found.';
 }catch(error){if(revision===generation){status.textContent=error.name==='AbortError'?'Request cancelled or timed out.':error.message;if(viewer.hidden)token='';}}
 finally{clearTimeout(timer);if(revision===generation){open.disabled=false;more.disabled=false;controller=null;}}
}
form.addEventListener('submit',event=>{event.preventDefault();token=key.value;key.value='';load();});
el('lock').addEventListener('click',()=>lock());
el('refresh').addEventListener('click',()=>load());
source.addEventListener('change',()=>load());category.addEventListener('change',()=>load());
more.addEventListener('click',()=>{if(cursor!==null)load(true);});
window.addEventListener('pagehide',()=>lock());
