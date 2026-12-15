export function updateChampionStandings({data,watch,lane,selector,table,fullTable,standingsPanel,fullStatus,choicesKey,el,onFollow}){
  const matches=data.liveMatches||[],signature=JSON.stringify([matches,data.standings.map(r=>[r.seat,r.name]),data.own]);
  if(signature!==choicesKey){
   choicesKey=signature;selector.replaceChildren();
   const opt=(parent,value,label)=>{const option=el('option',label);option.value=value;parent.append(option);};
   opt(selector,'auto','Auto · Live arenas');
   if(data.own!==null)opt(selector,'team:'+data.own,'Follow my team');
   const liveGroup=el('optgroup','');liveGroup.label='Current arenas';
   for(const m of matches)opt(liveGroup,'lane:'+m.lane,'Arena '+(m.lane+1)+' · '+m.names.join(' vs ')+(m.finished?' · Finished':''));
   selector.append(liveGroup);
   const teamGroup=el('optgroup','');teamGroup.label='Follow a champion';
   for(const [i,r] of data.standings.entries())if(r.seat!==data.own)opt(teamGroup,'team:'+r.seat,'#'+(i+1)+' '+r.name+(matches.some(m=>!m.finished&&m.seats.includes(r.seat))?' · Live':''));
   selector.append(teamGroup);
  }
  selector.value=watch!==null?'team:'+watch:lane!==null?'lane:'+lane:'auto';
  if(!selector.value)selector.value='auto';
  const standings=data.standings,ownIndex=standings.findIndex(r=>r.seat===data.own);
  const rowFor=(r,i,full=false)=>{
   const row=el('button','','secondary champion-watch-row');row.type='button';
   row.dataset.own=String(r.seat===data.own);row.setAttribute('aria-pressed',String(watch===r.seat));row.setAttribute('aria-label','Follow '+r.name+', rank '+(i+1)+', '+r.wins+' wins, '+(r.played-r.wins)+' losses');
   row.append(el('span',String(i+1),'champion-leader-rank'),el('span',r.name+(r.seat===data.own?' · You':''),'champion-leader-name'),el('span',r.wins+'–'+(r.played-r.wins),'champion-leader-record'));
   row.onclick=()=>onFollow(r.seat);return row;
  };
  const tableKey=JSON.stringify([standings.map(r=>[r.seat,r.name,r.played,r.wins]),data.own,watch]);
  if(table.dataset.key!==tableKey){
   table.dataset.key=tableKey;
   const scroll=table.scrollTop;
   table.replaceChildren(el('div','#  Team  ·  Series W–L','champions-column-label'),...standings.map((r,i)=>rowFor(r,i)));
   table.scrollTop=scroll;
  }
  if(fullTable&&standingsPanel&&!standingsPanel.hidden&&fullTable.dataset.key!==tableKey){
   const scroll=fullTable.scrollTop;fullTable.dataset.key=tableKey;fullTable.replaceChildren(...standings.map((r,i)=>rowFor(r,i,true)));fullTable.scrollTop=scroll;
  }
  if(fullStatus)fullStatus.textContent=standings.length+' teams · '+(standings[0]?.played||0)+'/'+Math.max(0,standings.length-1)+' series'+(ownIndex>=0?' · You #'+(ownIndex+1):'');
 return choicesKey;
}
