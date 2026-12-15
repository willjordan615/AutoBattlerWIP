// Read-only replay statistics and observed module results; never advance the simulation.
export function createChampionsReplayTelemetry({canvas,colors}){
 const statTotals=[{healing:0,casts:0},{healing:0,casts:0}],observedTeams=new Map();let observedEvent=null,lastStatsAt=-Infinity,statsKey='',buildKey='';
 const el=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
 function resetStats(){for(const t of statTotals){t.healing=0;t.casts=0;}lastStatsAt=-Infinity;statsKey='';buildKey='';}
 function recordStats(battle){for(const e of battle.visualEvents||[]){const t=statTotals[e.owner];if(!t)continue;if(e.kind==='heal'&&Number.isFinite(e.value)&&e.value>0)t.healing+=e.value;if(e.kind==='moduleCue'&&e.cue==='castUtility'&&e.phase==='release')t.casts++;}}
 function modulesOf(team){return (team.squad||[]).flatMap(c=>(c.modules||[]).map(m=>m.name||m.key).filter(Boolean));}
 function rememberBuilds(value){if(observedEvent!==value.eventId){observedTeams.clear();observedEvent=value.eventId;}for(const t of value.playback?.teams||[])observedTeams.set(t.seat,t);}
 function updateTelemetry(data,battle,catching,force=false){
  if(!canvas.ownerDocument)return;const dock=document.getElementById('championsTelemetryPanel');if(!dock||dock.hidden)return;
  const now=performance.now();if(!force&&now-lastStatsAt<250)return;lastStatsAt=now;
  const combat=document.getElementById('championsCombatStats'),build=document.getElementById('championsBuildStats'),p=data?.playback;
  if(!p||!battle){combat.textContent='Awaiting next bout';build.textContent='No active squads';return;}
  const row=(label,a,b)=>{const r=el('div','','champions-stat-row');r.append(el('span',String(a),'champions-stat-left'),el('span',label,'champions-stat-label'),el('span',String(b),'champions-stat-right'));return r;};
  const sum=(owner,field)=>battle.units.filter(u=>u.owner===owner).reduce((n,u)=>n+(u.combatStats?.[field]||0),0),num=n=>Math.round(n).toLocaleString();
  const values=[['Damage dealt',...([0,1].map(i=>num(battle.damageDealt[i]||0)))],['Damage taken',...([0,1].map(i=>num(sum(i,'damageTaken'))))],['Healing',...statTotals.map(t=>num(t.healing))],['Attack projectiles',...([0,1].map(i=>num(sum(i,'shots'))))],['Utility releases',...statTotals.map(t=>num(t.casts))]];
  const sig=JSON.stringify([p.round.number,p.teams.map(t=>t.name),Math.floor(battle.time),values,catching]);
  if(sig!==statsKey){statsKey=sig;const names=row('Round '+p.round.number,p.teams[0].name,p.teams[1].name);names.classList.add('champions-stat-names');combat.replaceChildren(names,...values.map(v=>row(...v)),el('div',catching?'Synchronizing round stats…':Math.floor(battle.time)+'s · Current round totals','champions-stat-note'));}
  const records=new Map((data.standings||[]).map(r=>[r.seat,r]));
  const bs=JSON.stringify([p.teams,[...observedTeams.keys()].map(k=>[k,records.get(k)?.played,records.get(k)?.wins])]);
  if(bs!==buildKey){buildKey=bs;const parts=[];for(const [i,t] of p.teams.entries()){const team=el('div','','champions-build-team');const title=el('strong',t.name);title.style.color=colors[i];team.append(title);for(const [slot,c] of (t.squad||[]).entries()){const list=(c.modules||[]).map(m=>m.name||m.key).filter(Boolean);team.append(el('p',(slot+1)+'. '+c.type+' · '+(list.join(', ')||'Starting fighter')));}parts.push(team);}
   const counts=new Map();for(const t of observedTeams.values()){const r=records.get(t.seat);for(const m of new Set(modulesOf(t))){const c=counts.get(m)||{squads:0,wins:0,played:0};c.squads++;c.wins+=Number(r?.wins)||0;c.played+=Number(r?.played)||0;counts.set(m,c);}}
   const meta=el('div','','champions-build-team');meta.append(el('strong','Observed module success · '+observedTeams.size+' squads'));const heading=el('div','','champions-meta-row');heading.append(el('span','Module'),el('span','Squads'),el('span','W–L'),el('span','Win %'));meta.append(heading);
   for(const [name,c] of [...counts].sort((a,b)=>b[1].squads-a[1].squads||b[1].played-a[1].played||a[0].localeCompare(b[0]))){const line=el('div','','champions-meta-row');line.append(el('span',name),el('span',String(c.squads)),el('span',c.wins+'–'+Math.max(0,c.played-c.wins)),el('span',c.played?Math.round(100*c.wins/c.played)+'%':'—'));meta.append(line);}
   meta.append(el('small','Observed squads only. Completed series records for squads carrying each module; association, not isolated module impact.'));build.replaceChildren(...parts,meta);}
 }
 return {resetStats,recordStats,rememberBuilds,updateTelemetry};
}
