import {presentPublicNames} from './public-player-names.js?v=public-alias-1';
import {championMedal} from './champion-medal.js?v=champion-medal-1';
const HONORS={'well-played':'Well Played','clever-build':'Clever Build','worthy-rival':'Worthy Rival','looking-sharp':'Looking Sharp'};
export function highlightText(h){
 if(typeof h?.kind!=='string')return '';
 if(h.kind.startsWith('props-')){
  const label=HONORS[h.kind.slice(6)];
  if(!label||!Number.isInteger(h.value)||h.value<1)return '';
  const award=label==='Well Played'?(h.value===1?'GG':'GGs'):label+(h.value===1?' commendation':' commendations');
  const senders=Array.isArray(h.senders)?h.senders.filter(s=>typeof s?.name==='string').slice(0,h.value):[];
  const unknown=h.value-senders.length;
  if(!senders.length)return h.name+' received '+h.value+' '+award+'.';
  const names=senders.map(s=>s.name);
  if(unknown)names.push(unknown===1?'a private player':unknown+' private players');
  return h.name+' received '+(h.value===1?(label==='Well Played'?'a GG':'a '+award):h.value+' '+award)+' from '+names.join(', ')+'.';
 }
 switch(h.kind){
  case 'victory':return h.name+' won a match in '+h.value+' rounds.';
  case 'close-victory':return h.name+' won with just 1 player HP remaining.';
  case 'round-streak':return h.name+' won '+h.value+' consecutive rounds.';
  case 'solo-victory':return h.name+' won with only one fighter.';
  case 'mono-victory':return h.name+' won with three '+(['Bruisers','Rogues','Ranged fighters'][h.value-1]||'matching fighters')+'.';
  case 'mixed-victory':return h.name+' won with one fighter of each chassis.';
  case 'flawless-victory':return h.name+' won without losing any player HP.';
  case 'comeback':return h.name+' rallied from last place to victory.';
  case 'quick-exit':return h.name+' went out in just '+h.value+' rounds. On to the next match!';
  case 'off-meta':return h.name+' won with a rarely used squad composition.';
  case 'long-victory':return h.name+' prevailed after '+h.value+' rounds.';
  case 'courtyard':return 'Your company defeated '+h.value+' Withered in the courtyard.';
  default:return '';
 }
}
// A highlight passes once per page visit, not on a perpetual loop.
export function createAchievementQueue({limit=256}={}){
 const seen=new Set();
 let pending=[],local=[];
 function replace(highlights){
  pending=highlights.filter(h=>highlightText(h)).map(h=>highlightText(h)).filter((text,i,all)=>!seen.has(text)&&all.indexOf(text)===i);
 }
 function take(){
  const text=local.shift()||pending.shift();
  if(!text)return null;
  seen.add(text);
  if(seen.size>limit)seen.delete(seen.values().next().value);
  return text;
 }
 function add(h){const message=highlightText(h);if(message&&!seen.has(message)&&!local.includes(message))local.push(message);}
 function clear(){pending=[];local=[];}
 return {replace,take,add,clear};
}
export function createQuietTicker({now=Date.now,gap=8000,ttl=90000}={}){
 let population=null,tips=[],updated=-Infinity,next=now()+gap,index=0,turn=0;
 function update(feed){
  population=Number.isSafeInteger(feed?.population)&&feed.population>=0?feed.population:null;
  tips=Array.isArray(feed?.tips)?feed.tips.filter(t=>typeof t==='string'&&t.length<=280).slice(0,20):[];
  updated=now();
 }
 function take(){
  const t=now();if(t<next||t-updated>=ttl)return null;
  const pop=population===null?null:population===1?'1 player is currently connected.':population+' players are currently connected.';
  const tip=tips.length?tips[index%tips.length]:null;
  const result=(turn%2===0?pop||tip:tip||pop);
  if(!result)return null;
  if(result===tip)index++;
  turn++;next=t+gap;return result;
 }
 function defer(){next=now()+gap;}
 return {update,take,defer};
}
// Live matchmaking notices are short-lived and independent of historical highlights.
export function createQueueNotice(){
 let count=0,pending=false;
 function update(value){
  const next=Number.isSafeInteger(value)&&value>0?value:0;
  if(next>count)pending=true;
  else if(next<count)pending=false;
  count=next;
 }
 function current(){return count;}
 function take(){
  if(!pending||!count)return null;
  pending=false;
  return count===1?'There is 1 player waiting in the Quick Play lobby.':'There are '+count+' players waiting in the Quick Play lobby.';
 }
 function clear(){count=0;pending=false;}
 return {update,current,take,clear};
}
// Keep a consistent reading speed across short announcements and long research tips.
export function marqueeDuration(viewportWidth,textWidth){return Math.max(6000,Math.ceil((Math.max(0,viewportWidth)+Math.max(0,textWidth))/60*1000));}
// A completed match can only show its own server-confirmed eligible opponents.
export function eligibleRivals(data,matchId=null){
 if(!data?.enabled||!Array.isArray(data.recent)||(matchId!==null&&data.recentMatchId!==matchId))return [];
 return data.recent.filter(o=>!o.kind);
}
export function createRecognitionUI({doc=document,request=globalThis.fetch,prepare=async()=>{},reducedMotion=()=>false,openQueueStream=url=>new EventSource(url)}={}){
 const $=id=>doc.getElementById(id),root=$('recognitionMenu');
 if(!root)return null;
 const ticker=$('achievementTicker'),banner=$('recognitionBanner'),select=$('recognitionOpponent'),more=$('recognitionMore'),profile=$('guestName'),dialog=$('recognitionDialog'),rows=$('recognitionHonors'),choices=$('recognitionChoices'),status=$('recognitionStatus'),enabled=$('recognitionEnabled'),publicHighlights=$('recognitionPublic'),prefs=$('recognitionPreferences'),privacyStatus=$('recognitionPrivacyStatus');
 const self=$('recognitionSelf'),privateCheck=$('recognitionPrivate'),selfStatus=$('recognitionSelfStatus'),stats=$('recognitionStats');
 const aftermath=$('recognitionAftermath'),bar=select.parentElement;
 let completedMatchId=null,profileMode=null,profileRequest=0,feedEntries=new Map();
 let phase=null,data=null,revision=0,busy=false,loading=false,refreshAt=0,tickerTimer=null;
 const queue=createAchievementQueue(),quiet=createQuietTicker(),waiting=createQueueNotice();
 let queueStream=null,activeNotice=false;
 const tickerPhase=()=>phase==='mode'||phase==='queue';
 let activeFallback=false;
 let courtyardMilestone=0;
 const node=(tag,text)=>{const n=doc.createElement(tag);n.textContent=text;return n;};
 async function api(path,body){
  const res=await request('/api/recognition'+path,body===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(res.status===401)return null;
  if(!res.ok){const e=await res.json().catch(()=>({}));throw Error(e.error||'Recognition unavailable');}
  return presentPublicNames(await res.json());
 }
 function renderHonors(honors,champions){
  rows.replaceChildren();
  if(champions?.latest?.placement){
   const group=node('div','');group.className='recognition-champion-honors';group.append(node('strong','Champions Arena honors'));
   const medals=node('div','');medals.className='recognition-medal-collection';
   if(Array.isArray(champions.records)){for(const record of champions.records){medals.append(championMedal(doc,record.placement,{wins:record.wins,played:record.played,eventId:record.eventId,className:'champion-lifetime-medal'}));}}
   else{for(const [tier,placement] of [['gold',1],['silver',2],['bronze',3],['participant',4]]){const count=champions.totals?.[tier]||0;if(!count)continue;const item=node('span','');item.className='recognition-medal-item';item.append(championMedal(doc,placement,{className:'champion-lifetime-medal'}),node('span','×'+count));medals.append(item);}}
   group.append(medals);rows.append(group);
  }
  for(const [kind,label] of Object.entries(HONORS)){
   const row=node('div','');row.className='recognition-honor';row.append(node('span',label),node('strong',String(honors?.[kind]||0)));rows.append(row);
  }
 }
 function openDialog(mode,title){
  profileMode=mode;choices.hidden=mode!=='award';rows.hidden=mode==='award';self.hidden=mode!=='self';
  $('recognitionDialogTitle').textContent=title;
  if(!dialog.open)dialog.showModal();
 }
 async function openPublic(handle){
  const token=++profileRequest;
  openDialog('public','Player profile');rows.textContent='Loading profile…';
  try{
   const value=await api('/profile?handle='+encodeURIComponent(handle));
   if(token!==profileRequest||profileMode!=='public'||!dialog.open)return;
   if(!value)throw Error('Profile unavailable');
   $('recognitionDialogTitle').textContent=value.name;renderHonors(value.honors,value.championHonors);
  }catch{if(token===profileRequest&&profileMode==='public'&&dialog.open)rows.textContent='Profile private or unavailable.';}
 }
 function renderTicker(text){
  banner.replaceChildren();
  const entry=feedEntries.get(text);
  const people=entry?[entry,...(entry.senders||[])]:[];
  let offset=0;
  for(const person of people){
   const i=text.indexOf(person.name,offset);
   if(i<0)continue;
   banner.append(doc.createTextNode(text.slice(offset,i)));
   if(person.profile){
    const b=node('button',person.name);b.type='button';b.className='ticker-profile-link';b.onclick=()=>openPublic(person.profile);banner.append(b);
   }else banner.append(doc.createTextNode(person.name));
   if(Number.isInteger(person.championPlacement)&&person.championPlacement>0)banner.append(championMedal(doc,person.championPlacement,{className:'champion-ticker-medal'}));
   offset=i+person.name.length;
  }
  banner.append(doc.createTextNode(text.slice(offset)));
 }
 function hideTicker(){
  if(tickerTimer!==null)clearTimeout(tickerTimer);
  tickerTimer=null;ticker.dataset.active='false';banner.textContent='';activeFallback=false;activeNotice=false;
 }
 function playTicker(){
  if(!tickerPhase()||doc.hidden||tickerTimer!==null)return;
  const notice=phase==='mode'?waiting.take():null,event=notice||queue.take(),text=event||quiet.take();
  if(!text){hideTicker();return;}
  activeFallback=!event;activeNotice=!!notice;
  const still=reducedMotion();
  ticker.dataset.static=String(still);renderTicker(text);
  const width=ticker.clientWidth,duration=still?Math.max(5000,Math.min(12000,text.length*55)):marqueeDuration(width,banner.scrollWidth);
  banner.style.setProperty('--ticker-duration',duration+'ms');
  banner.style.setProperty('--ticker-travel',width+'px');
  // Measure while inactive, then start a fresh animation on this message only.
  ticker.dataset.active='true';
  tickerTimer=setTimeout(()=>{
   hideTicker();quiet.defer();
   tickerTimer=setTimeout(()=>{tickerTimer=null;playTicker();},1000);
  },duration+150);
 }
 function paint(){
  const prior=select.value;
  const eligible=eligibleRivals(data,completedMatchId);
  select.replaceChildren(node('option',eligible.length?'Choose a rival':!data?.account?'Profile unavailable':!data.enabled?'Honors disabled':'No recent rivals'));
  select.firstChild.value='';
  for(const o of eligible){const opt=node('option',o.name);opt.value=o.handle;select.append(opt);}
  if(eligible.some(o=>o.handle===prior))select.value=prior;
  else if(eligible.length===1)select.value=eligible[0].handle;
  select.disabled=busy||!eligible.length;
  more.disabled=busy||!select.value;
  for(const b of choices.querySelectorAll('button'))b.disabled=busy||!select.value;
  if(completedMatchId!==null)aftermath.hidden=!data?.enabled||data.recentMatchId!==completedMatchId||(!eligible.length&&!status.textContent);
  privateCheck.checked=data?.private!==false;privateCheck.disabled=busy||!data?.account||!data.enabled;
  select.title=!data?.account?'Your online profile is unavailable.':!data.enabled?'Enable commendations in Options.':'Recent eligible opponents';
  prefs.hidden=!data?.account;
  enabled.checked=!!data?.enabled;publicHighlights.checked=!!data?.publicHighlights;
  enabled.disabled=busy||!data?.account;publicHighlights.disabled=busy||!data?.enabled;
  if(profileMode==='self'){
   if(data?.account)renderHonors(data.honors,data.championHonors);else rows.textContent='Online profile unavailable.';
  }
 }
 async function refresh(force=false){
  if(loading||busy||!force&&Date.now()<refreshAt)return;
  const token=revision;loading=true;
  try{
   const results=await Promise.allSettled([api('/feed'),prepare().then(()=>api(''))]);
   if(token!==revision)return;
   if(results[0].status==='fulfilled'){const feed=results[0].value,entries=feed?.highlights||[];quiet.update(feed);feedEntries=new Map(entries.map(h=>[highlightText(h),h]));queue.replace(entries);if(!activeFallback&&!activeNotice&&ticker.dataset.active==='true'&&!banner.textContent.startsWith('Your company defeated ')&&!entries.some(h=>highlightText(h)===banner.textContent))hideTicker();playTicker();}
   data=results[1].status==='fulfilled'?results[1].value:null;paint();
   refreshAt=Date.now()+(completedMatchId!==null&&data?.recentMatchId!==completedMatchId?5000:60000);
  }finally{if(token===revision)loading=false;}
 }
 function connectQueueNotice(){
  if(phase!=='mode'||doc.hidden||queueStream)return;
  let stream;
  try{stream=openQueueStream('/api/recognition/queue');}catch{return;}
  queueStream=stream;
  stream.onmessage=event=>{
   if(stream!==queueStream||phase!=='mode'||doc.hidden)return;
   let value;try{value=JSON.parse(event.data).queued;}catch{return;}
   const before=waiting.current();waiting.update(value);
   if(activeNotice&&waiting.current()!==before)hideTicker();
   playTicker();
  };
  stream.onerror=()=>{
   if(stream!==queueStream)return;
   waiting.clear();if(activeNotice)hideTicker();
   // EventSource reconnects automatically after transport interruption.
   if(stream.readyState===2){stream.close();queueStream=null;}
  };
 }
 function clearQueueNotice(){
  queueStream?.close();queueStream=null;waiting.clear();
  if(activeNotice)hideTicker();
 }
 async function award(kind){
  if(busy||!eligibleRivals(data,completedMatchId).some(o=>o.handle===select.value))return;
  const token=revision,handle=select.value;busy=true;paint();status.textContent='Sending commendation…';
  try{
   const result=await api('/award',{handle,kind});
   if(token!==revision)return;
   if(!result)throw Error('Reconnect to your profile');
   data=result;refreshAt=0;status.textContent=HONORS[kind]+' sent.';
   if(dialog.open)dialog.close();
  }catch(e){if(token===revision)status.textContent=e.message;}
  finally{if(token===revision){busy=false;paint();refresh(true);}}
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
   queue.clear();hideTicker();
  }catch(e){if(token===revision)privacyStatus.textContent=e.message;}
  finally{if(token===revision){busy=false;paint();}}
 }
 select.onchange=()=>{more.disabled=busy||!select.value;};
 more.onclick=()=>openDialog('award','Give props to '+select.selectedOptions[0].textContent);
 profile.onclick=async()=>{
  const token=++profileRequest;
  openDialog('self',profile.textContent+' · Your profile');stats.textContent='Loading your Quick Play stats…';selfStatus.textContent='';paint();
  await refresh(true);
  if(token!==profileRequest||profileMode!=='self'||!dialog.open)return;
  paint();
  try{
   const response=await request('/api/history',{cache:'no-store'});
   if(!response.ok)throw Error();
   const history=presentPublicNames(await response.json());
   if(token===profileRequest&&profileMode==='self'&&dialog.open)stats.textContent=history.enabled?history.totals.matches+' matches · '+history.totals.wins+' wins · '+history.totals.rounds+' rounds':'Quick Play history off (enable in Options).';
  }catch{if(token===profileRequest&&profileMode==='self'&&dialog.open)stats.textContent='Match statistics unavailable.';}
 };
 privateCheck.onchange=async()=>{
  if(busy||!data?.account)return;
  const token=revision,value=privateCheck.checked;
  busy=true;paint();selfStatus.textContent='Saving…';
  try{
   const result=await api('/privacy',{private:value});
   if(token!==revision)return;
   if(!result)throw Error('Profile unavailable');
   data=result;selfStatus.textContent=value?'Profile private.':'Profile public. New props may show your name.';
   queue.clear();feedEntries.clear();hideTicker();refreshAt=0;
  }catch(e){if(token===revision)selfStatus.textContent=e.message;}
  finally{if(token===revision){busy=false;paint();refresh(true);}}
 };
 dialog.addEventListener('close',()=>{profileMode=null;profileRequest++;});
 for(const [kind,label] of Object.entries(HONORS)){const b=node('button',label);b.type='button';b.className='secondary';b.onclick=()=>award(kind);choices.append(b);}
 enabled.onchange=save;publicHighlights.onchange=save;
 hideTicker();paint();
 function sync(view,matchId=null){
  const nextMatch=view==='over'&&typeof matchId==='string'&&matchId?matchId:null;
  if(view===phase&&nextMatch===completedMatchId)return;
  const wasTicker=tickerPhase();phase=view;completedMatchId=nextMatch;root.hidden=!tickerPhase();
  if(nextMatch!==null){
   aftermath.append(bar,status);aftermath.hidden=true;status.textContent='';select.value='';paint();
  }else{
   root.append(bar,status);aftermath.hidden=true;status.textContent='';paint();
  }
  if(view!=='mode')clearQueueNotice();else connectQueueNotice();
  if(!tickerPhase()){hideTicker();queue.clear();courtyardMilestone=0;}
  else if(!wasTicker)quiet.defer();
  if(tickerPhase()||view==='options'||nextMatch!==null){refreshAt=0;refresh(true);playTicker();}
 }
 function identityChanged(){clearQueueNotice();revision++;busy=loading=false;data=null;refreshAt=0;hideTicker();queue.clear();status.textContent='';privacyStatus.textContent='';if(dialog.open)dialog.close();profileMode=null;profileRequest++;feedEntries.clear();paint();if(tickerPhase()||phase==='options'){connectQueueNotice();refresh(true);}}
 globalThis.setInterval?.(()=>{
  if(doc.hidden)return;
  if(completedMatchId!==null){refresh();return;}
  if(!tickerPhase())return;
  if(activeNotice&&!waiting.current())hideTicker();
  refresh();playTicker();
 },1000);
 doc.addEventListener?.('visibilitychange',()=>{if(doc.hidden){clearQueueNotice();hideTicker();queue.clear();quiet.defer();}else if(tickerPhase()){connectQueueNotice();refresh(true);}else if(completedMatchId!==null)refresh(true);});
 function courtyard(kills){
  if(!data?.enabled||phase!=='mode')return;
  const threshold=Math.floor(kills/60)*60;
  if(threshold<60||threshold<=courtyardMilestone)return;
  courtyardMilestone=threshold;queue.add({kind:'courtyard',value:threshold});playTicker();
 }
 return {sync,identityChanged,courtyard,openPublic};
}
