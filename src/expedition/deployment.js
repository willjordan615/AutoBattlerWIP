// The account stream owns the roster. A watch-post tap only previews the run.
export function deploymentPicker(deploy,say){
 const byId=id=>document.getElementById(id);
 const select=byId('squads'),places=byId('places'),dialog=byId('confirmRun');
 const exhausted='Win Quick Play or wait for the next map.';
 let choices=[],signature,pending;
 const selected=()=>choices.find(s=>s.id===select.value&&!s.used);
 function describe(){
  const squad=selected();
  if(!squad)return say(exhausted);
  const types=[...new Set(squad.types)].map(t=>{
   const n=squad.types.filter(type=>type===t).length;
   return t[0].toUpperCase()+t.slice(1)+(n>1?' ×'+n:'');
  }).join(' / ');
  const detail=types+' · '+squad.modules+' upgrade'+(squad.modules===1?'':'s');
  byId('lineup').textContent=detail;
  say(choices.filter(s=>!s.used).length+' ready · '+detail);
 }
 select.onchange=describe;
 dialog.onclose=()=>{pending=null;};
 byId('deployNow').onclick=()=>{
  if(pending&&selected()?.id===pending.squadId)deploy(pending);
  dialog.close();
 };
 function refresh({active,epoch,squads=[]}){
  if(active){
   if(dialog.open)dialog.close();
   signature=null;
   return;
  }
  const next=JSON.stringify([epoch,squads]);
  if(next===signature)return;
  if(dialog.open)dialog.close();
  signature=next;choices=squads;
  const ready=selected()??choices.find(s=>!s.used);
  select.replaceChildren();
  if(!ready)select.add(new Option(choices.length?'All squads used':'Win Quick Play',''));
  for(const squad of choices){
   const option=new Option(squad.label+(squad.used?' · Used':''),squad.id);
   option.disabled=squad.used;select.add(option);
  }
  select.disabled=places.disabled=!ready;
  select.value=ready?.id??'';
  describe();
 }
 function confirm(data){
  const squad=selected();
  if(!squad)return say(exhausted);
  const post=Array.from(places.options).find(o=>o.value===String(data.goal));
  if(!post||dialog.open)return;
  pending={...data,squadId:squad.id};
  byId('deployTitle').textContent=squad.label+' · '+post.text;
  dialog.showModal();
 }
 return {refresh,confirm};
}
