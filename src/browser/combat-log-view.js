import {completedCombatLog} from '../engine/combat-log.js?v=combat-log-1';
const TTL=3600000,MAX_LOCAL=32;
export const LOG_LEVELS=['essential','detailed','verbose'];
const essential=new Set(['defeat','death','teamOut','effect','cast','ability']);
const verboseOnly=new Set(['attack','castStart','fizzle','immune']);
const label=k=>k?String(k).replace(/-/g,' ').replace(/^./,x=>x.toUpperCase()):'Basic attack';
export function formatCombatLog(log,level='detailed'){
 const fighters=new Map(log.fighters.map(u=>[u.id,u]));
 const name=id=>{const u=fighters.get(id);return u?(u.seat<0?'Neutral':'Team '+(u.seat+1))+' '+(u.summonedBy!=null?'Withered ':'')+label(u.type)+(u.summonedBy==null?' #'+(u.id%100+1):' #'+u.id):'Environment';};
 const n=x=>Math.round((x||0)*10)/10;
 return log.events.filter(e=>level==='essential'?essential.has(e.kind):level==='detailed'?!verboseOnly.has(e.kind):true).map(e=>{
  const a=name(e.sourceId),b=name(e.targetId),ab=label(e.ability);let s;
  switch(e.kind){
   case 'hit':s=a+' hits '+b+' for '+n(e.value)+' damage'+(e.ability?' · '+ab:'');if(level==='verbose'&&e.bonus&&Object.keys(e.bonus).length)s+=' · '+Object.entries(e.bonus).map(([k,v])=>label(k)+' '+n(v)).join(', ');if(level==='verbose'&&e.delivery?.length)s+=' · '+e.delivery.map(label).join(', ');break;
   case 'dot':s=a+' deals '+n(e.value)+' '+ab+' damage to '+b;break;
   case 'evade':s=b+' evades '+a+'’s '+ab;break;
   case 'immune':s=b+' ignores '+a+'’s attack · Stasis';break;
   case 'attack':s=a+' releases an attack'+(e.targetId!=null?' toward '+b:'');break;
   case 'miss':s=a+' misses'+(e.targetId!=null?' ('+b+' aimed at)':'');break;
   case 'heal':s=b+' restores '+n(e.value)+' HP · '+ab;break;
   case 'shield':s=b+' absorbs '+n(e.value)+' damage · Aegis';break;
   case 'castStart':s=a+' begins '+ab+(e.targetId!==e.sourceId?' toward '+b:'');break;
   case 'cast':s=a+' releases '+ab+(e.targetId!==e.sourceId?' toward '+b:'');break;
   case 'fizzle':s=a+' fails to release '+ab;break;
   case 'effect':s=a+' · '+ab+' '+e.phase+(e.targetId!==e.sourceId?' · '+b:'');break;
   case 'ability':s=a+' uses '+ab+(e.targetId!=null&&e.targetId!==e.sourceId?' · '+b:'');break;
   case 'defeat':s=a+' defeats '+b;break;
   case 'death':s=b+' defeated';break;
   case 'teamOut':s='Team '+(e.seat+1)+' eliminated';break;
   default:s=e.kind;
  }
  return e.t.toFixed(1)+'s · '+s+(e.count>1?' ('+e.count+' ticks)':'');
 });
}
export function createCombatLogView({$,renderEvents,request}){
 let level='detailed',local=[],generation=0,page=0,selected=null,active=null;
 const dialog=$('combatLogDialog'),picker=$('combatLogRound'),status=$('combatLogStatus'),feed=$('combatLogReviewFeed'),more=$('combatLogMore');
 function prune(){local=local.filter(r=>r.expiresAt>Date.now());if(active?.expiresAt<=Date.now()){active=null;feed.replaceChildren();status.textContent='This round log has expired.';more.hidden=true;}}
 function remember(battle){const data=completedCombatLog(battle);if(!data)return;prune();local.push({...data,matchId:'local-'+Date.now(),expiresAt:Date.now()+TTL});if(local.length>MAX_LOCAL)local.shift();}
 function setLevel(v){if(LOG_LEVELS.includes(v))level=v;for(const id of ['combatLogLevel','combatLogReviewLevel'])$(id).value=level;if(dialog.open)paint();}
 function live(battle,essentialEvents){if(level==='essential')return essentialEvents;const raw=battle?.combatLog;if(!raw)return essentialEvents;const data={fighters:battle.units.map(u=>({id:u.id,seat:u.owner,type:u.type,summonedBy:u.summonedBy??null})),events:raw.rows.slice(-80)};return formatCombatLog(data,level).slice(-24).reverse();}
 function paint(){prune();if(!active)return;const rows=formatCombatLog(active,level),start=Math.max(0,rows.length-100*(page+1));renderEvents(feed,rows.slice(start,rows.length-100*page).reverse());status.textContent='Round '+active.round+' · '+rows.length+' events · '+(active.dropped?active.dropped+' entries omitted by cap · ':'')+'Expires in '+Math.max(0,Math.ceil((active.expiresAt-Date.now())/60000))+' min';more.hidden=start===0;}
 async function load(){const g=++generation;active=null;page=0;feed.replaceChildren();status.textContent='Loading combat log…';more.hidden=true;const key=picker.value;selected=key;try{const entry=JSON.parse(key);const data=entry.local?local.find(r=>r.matchId===entry.matchId&&r.round===entry.round):await request('combat-log?'+new URLSearchParams({matchId:entry.matchId,round:String(entry.round)}));if(g!==generation||!dialog.open)return;if(!data||data.expiresAt<=Date.now())throw Error('Round log expired');active=data;paint();}catch{if(g===generation&&dialog.open)status.textContent='Round log unavailable or expired.';}}
 async function open(){prune();const g=++generation;if(!dialog.open)dialog.showModal();status.textContent='Loading recent rounds…';picker.replaceChildren();feed.replaceChildren();active=null;more.hidden=true;let remote=[];try{remote=(await request('combat-logs')).rounds||[];}catch{}if(g!==generation||!dialog.open)return;for(const r of [...remote,...local.slice().reverse().map(r=>({...r,local:true}))]){const opt=document.createElement('option');opt.value=JSON.stringify({matchId:r.matchId,round:r.round,local:!!r.local});opt.textContent=(r.local?'Solo':'Quick Play')+' · Round '+r.round+' · '+Math.max(0,Math.ceil((r.expiresAt-Date.now())/60000))+' min left';picker.append(opt);}if(!picker.options.length){status.textContent='No completed round logs are available.';return;}if([...picker.options].some(o=>o.value===selected))picker.value=selected;await load();}
 $('combatLogLevel').onchange=e=>{setLevel(e.target.value);};$('combatLogReviewLevel').onchange=e=>{page=0;setLevel(e.target.value);};picker.onchange=load;more.onclick=()=>{page++;paint();};$('combatLogClose').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{generation++;active=null;feed.replaceChildren();});
 setInterval(prune,15000);return {remember,live,open,setLevel,get level(){return level;},prune};
}
