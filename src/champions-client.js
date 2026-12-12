// Private Champions Arena stable. Event entry is intentionally not available yet.
export function createChampionsUI({prepare}){
 const dialog=document.getElementById('championsDialog'),body=document.getElementById('championsEntries'),status=document.getElementById('championsStatus');
 let revision=0,busy=false;
 const el=(tag,label,cls)=>{const n=document.createElement(tag);n.textContent=label;if(cls)n.className=cls;return n;};
 async function request(data){
  const res=await fetch('./api/champions',{method:data?'POST':'GET',...(data?{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{}),credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000)});
  const value=await res.json();if(!res.ok)throw Error(value.error||'Champions stable unavailable');return value;
 }
 function show(data,seq){
  if(seq!==revision||!dialog.open)return;
  body.replaceChildren();status.textContent=data.entries.length+' / '+data.limit+' eligible squads'+(data.entries.length>=data.limit?' · Stable full. Retire an entry before your next victory.':'');
  if(!data.entries.length)body.append(el('p','Win a completed Quick Play match to earn your first eligible squad.','muted'));
  for(const entry of data.entries){
   const row=el('div','','round-stat');row.append(el('strong',entry.squad.map(c=>c.type[0].toUpperCase()+c.type.slice(1)).join(' · ')),el('span',entry.rounds+' rounds · '+new Date(entry.earnedAt).toLocaleDateString()));
   for(const [i,c] of entry.squad.entries()){
    const modules=(c.modules||[]).map(m=>m.name).filter(Boolean);
    row.append(el('small',(i+1)+'. '+c.type+': '+(modules.join(' · ')||'Starting fighter'),'muted'));
   }
   const retire=el('button','Retire squad','secondary');retire.type='button';
   retire.onclick=async()=>{
    if(busy||seq!==revision||!globalThis.confirm('Permanently retire this eligible squad?'))return;
    busy=true;retire.disabled=true;
    try{show(await request({retire:entry.id}),seq);}catch(e){if(seq===revision)status.textContent=e.message;}finally{busy=false;retire.disabled=false;}
   };
   row.append(retire);body.append(row);
  }
 }
 async function open(){
  const seq=++revision;body.replaceChildren();status.textContent='Loading eligible squads…';if(!dialog.open)dialog.showModal();
  try{await prepare();show(await request(),seq);}catch(e){if(seq===revision)status.textContent=e.message||'Champions stable unavailable';}
 }
 dialog.addEventListener('close',()=>{revision++;body.replaceChildren();status.textContent='';});
 return {open};
}
