// Private Champions Arena stable and tournament reward drafting.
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
  body.replaceChildren();status.textContent=data.entries.length+' / '+data.limit+' eligible squads'+(data.candidate?' · Latest victory waiting for a slot.':'');
  if(data.lastEvent){
   const e=data.lastEvent,row=el('div','','round-stat');row.append(el('strong','Last Champions Day · '+e.id));
   if(e.placement!==null)row.append(el('span','Finished #'+e.placement+' / '+e.standings.length+(e.rewarded?' · Bonus placement':' · Squad returned intact')));
   const details=el('details','');details.append(el('summary','Final standings'));const list=el('div','','champions-live-standings');
   for(const [i,r] of e.standings.entries())list.append(el('div',(i+1)+'. '+r.name+' · '+r.wins+'/'+r.played+' wins'+(i<e.advanceCount?' · Top finish':'')));
   details.append(list);row.append(details);body.append(row);
  }
  if(!data.entries.length&&!data.candidate)body.append(el('p','Win a completed Quick Play match to earn your first eligible squad.','muted'));
  const describe=(entry,label)=>{
   const row=el('div','','round-stat champion-team');row.append(el('strong',label+' · '+entry.squad.map(c=>c.type[0].toUpperCase()+c.type.slice(1)).join(' · ')),el('span',entry.rounds+' rounds · '+new Date(entry.earnedAt).toLocaleDateString()));
   for(const [i,c] of entry.squad.entries()){
    const modules=(c.modules||[]).map(m=>m.name).filter(Boolean);
    row.append(el('small',(i+1)+'. '+c.type+': '+(modules.join(' · ')||'Starting fighter'),'muted'));
   }
   return row;
  };
  const action=(row,label,payload,confirmation=null)=>{
   const button=el('button',label,'secondary');button.type='button';
   if(Object.hasOwn(payload,'nominate')){button.classList.toggle('secondary',payload.nominate===null);button.classList.add('champion-nominate');}
   button.onclick=async()=>{
    if(busy||seq!==revision||(confirmation&&!globalThis.confirm(confirmation)))return;
    busy=true;button.disabled=true;
    try{show(await request(payload),seq);}catch(e){if(seq===revision)status.textContent=e.message;}finally{busy=false;button.disabled=false;}
   };
   row.append(button);
  };
  if(data.candidate){
   const row=describe(data.candidate,'Latest victory · not entered');
   row.append(el('p','This squad is held outside your three slots until you save it or win another match.','muted'));
   if(data.entries.length<data.limit)action(row,'Save to empty slot',{candidate:data.candidate.id,replace:null});
   body.append(row);
  }
  for(const [i,entry] of data.entries.entries()){
   const row=describe(entry,'Team '+(i+1));row.dataset.nominated=String(data.nomination===entry.id);
   if(entry.state==='entered'){row.append(el('small','Entered in Champions Day · slot reserved','muted'));body.append(row);continue;}
   const reward=(data.rewards||[]).find(r=>r.entryId===entry.id);
   if(reward){
    const panel=el('details','','champion-reward');panel.append(el('summary','Tournament bonus · Choose one module'));
    panel.append(el('p','Choose a module and fighter. This bonus stays with this squad; claim it before entering another tournament.','muted'));
    for(const offer of reward.offers){
     const option=el('div','','round-stat');option.append(el('strong',offer.name));
     for(const target of offer.targets)action(option,'Fighter '+(target.slot+1)+' · '+entry.squad[target.slot].type+(target.replaces?' · replace '+target.replaces:''),{entryId:entry.id,eventId:reward.eventId,module:offer.key,slot:target.slot,passiveSlot:target.passiveSlot},target.replaces?'Replace '+target.replaces+' with '+offer.name+'?':null);
     panel.append(option);
    }
    row.append(panel);
   }
   if(data.candidate)action(row,'Replace with latest winner',{candidate:data.candidate.id,replace:entry.id},'Replace this saved squad with your latest winner? The old squad will be permanently retired.');
   action(row,data.nomination===entry.id?'Withdraw nomination':'Nominate for Arena Day',{nominate:data.nomination===entry.id?null:entry.id},null);
   action(row,'Retire squad',{retire:entry.id},'Permanently retire this eligible squad?');
   body.append(row);
  }
  for(let i=data.entries.length;i<data.limit;i++)body.append(el('div','Team '+(i+1)+' · Empty','round-stat muted'));
 }
 async function open({victory=false}={}){
  dialog.dataset.victory=String(victory);
  const seq=++revision;body.replaceChildren();status.textContent='Loading eligible squads…';if(!dialog.open)dialog.showModal();
  try{await prepare();show(await request(),seq);}catch(e){if(seq===revision)status.textContent=e.message||'Champions stable unavailable';}
 }
 dialog.addEventListener('close',()=>{revision++;body.replaceChildren();status.textContent='';});
 return {open};
}
