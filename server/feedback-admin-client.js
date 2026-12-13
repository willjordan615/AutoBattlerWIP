// Authentication is handled by the server/browser. Never interpret report fields as markup.
const el=id=>document.getElementById(id);
const reports=el('reports'),status=el('status'),more=el('more'),source=el('source'),category=el('category');
let cursor=null,generation=0,controller=null;
function clearReports(){
 generation++;controller?.abort();controller=null;cursor=null;reports.replaceChildren();more.hidden=true;status.textContent='';
}
function appendReport(row){
 const article=document.createElement('article'),heading=document.createElement('h2'),meta=document.createElement('small'),body=document.createElement('p');
 heading.textContent='#'+row.id+' · '+row.source+' · '+row.category;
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
