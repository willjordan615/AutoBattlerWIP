// The diagnostic is local only; copying never sends telemetry to the server.
export function formatPhaseReport(report,context,backend){
 const {phase,counts}=report,fmt=x=>x.toFixed(3);
 const row=(key,v)=>key+': '+[v.mean,v.p50,v.p95,v.max].map(fmt).join(' / ');
 const lines=[
  'Dungeon Lab phase profiler v1 — '+(report.detailed?'detailed (instrumented)':'timing-only baseline'),
  'Seed '+context.seed+' | '+context.scenario+' | '+context.population+' | '+context.workload,
  'Utilities '+context.utilities+' | requested '+context.requested+' | backend '+backend,
  'Samples '+report.ticks+'/'+report.capacity+' | tick range '+(report.ticks?(report.firstTick+1)+'–'+report.lastTick:'pending'),
  'Alive start/min/end '+[report.firstLiving,report.minLiving,report.lastLiving].join(' / ')+' | last roster '+report.actors,
  'Engine tick (ms): mean / p50 / p95 / max',
  row('tick',phase.tick),'Uncapped engine TPS: '+(phase.tick.mean>0?(1000/phase.tick.mean).toFixed(2):'pending')
 ];
 if(report.detailed){
  lines.push('Exclusive tick phases (ms):',...['setup','intent','actions','collision','impacts','cleanup'].map(k=>row(k,phase[k])),
   'Nested scopes (ms; overlap phases and each other; do not sum):',...['target','movement','workloadMovement','otherMovement','stats'].map(k=>row(k,phase[k])),
   'Calls per tick: mean / p50 / p95 / max',...Object.entries(counts).map(([k,v])=>row(k,v)));
 }
 lines.push('Engine only; not planner, worker snapshots, draw, or observed TPS. Detailed hooks add overhead.');
 return lines.join('\n');
}
export function createDungeonPhasePanel(details,mode){
 const panel=document.createElement('div'),heading=document.createElement('p'),area=document.createElement('textarea'),copy=document.createElement('button');
 heading.textContent='Local phase profiler';area.readOnly=true;area.rows=12;area.style.cssText='width:100%;box-sizing:border-box;font:inherit;resize:vertical';area.setAttribute('aria-label','Copyable tick profile');
 copy.type='button';copy.textContent='Copy phase report';
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(area.value);copy.textContent='Copied';}catch{area.focus();area.select();copy.textContent='Text selected — copy manually';}};
 panel.append(heading,area,copy);details.append(panel);details.open=true;
 let context=null;
 return {
  reset(next){context=next;area.value=next?'Gathering '+mode+' sample…':'Choose a concentrated or distributed FFA and restart.';copy.textContent='Copy phase report';},
  update(report,backend){if(context){area.value=formatPhaseReport(report,context,backend);copy.textContent='Copy phase report';}}
 };
}
